# Deploy CineNext without a Dockerfile

Use **Vercel Hobby** for React, **Northflank Sandbox** for Spring Boot, and the existing **MongoDB Atlas Free** cluster for the database. This is a portfolio/demo deployment with simulated payments. The repository needs no Dockerfile, Compose file, or local Docker installation. The host manages its buildpack infrastructure.

Checked 22 November 2026: [Northflank Sandbox](https://northflank.com/pricing) lists free services, and [Northflank buildpacks](https://northflank.com/docs/v1/application/build/build-with-buildpacks) support Java/Maven. Select only free plan/resources and do not upgrade if onboarding offers paid capacity. Render's [native runtimes](https://render.com/docs/native-runtimes) do not include Java; its documented Java route uses Docker, so it is not selected for this project.

Repository: https://github.com/tanishqsingh27/CineNext — branch `main`. The Git repository root already contains `frontend/` and `backend/`; do not enter the Windows workspace's `outputs/cinenext` prefix in cloud settings.

## 1. Prepare Atlas and the application secrets

- Use an Atlas Free replica-set cluster. Create a dedicated database user with `readWrite` access to `cinenext_prod`; startup creates collections and indexes in that database.
- Use the Atlas driver connection string with `/cinenext_prod` before the query string. Percent-encode special characters in the database password. Keep TLS enabled; remove local `replicaSet=cinenext-rs` or localhost parameters if copying older configuration.
- Configure Atlas Network Access for the backend's outbound addresses and your temporary local bootstrap IP. Do not assume the public API hostname is its outbound IP. Northflank's default egress uses shared addresses that may change; [dedicated egress IPs](https://northflank.com/docs/v1/application/network/configure-egress-ips) are a separate feature and must not be provisioned if they incur a charge. If stable allowlisting is unavailable on the free plan, review the network-access choice explicitly before continuing. An allow-from-anywhere Atlas rule exposes the database authentication endpoint to all IPs and must not be applied silently, especially to a cluster containing unrelated data. TLS and database credentials are still required. The local admin command needs your local IP temporarily permitted as well.
- Generate a new application JWT secret with at least 32 random bytes, base64 encoded. Store it as a backend runtime secret and keep it stable across restarts. Example generation in a private PowerShell terminal:

```powershell
$bytes = New-Object byte[] 48
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes); [Convert]::ToBase64String($bytes) } finally { $rng.Dispose() }
```

The MongoDB URI, database password and JWT secret must never be frontend variables, committed files, screenshots, or chat messages. `VITE_*` variables are public browser-build values.

A fresh cloud database is intentionally empty. Local accounts, movies, cinemas, bookings and payments are not uploaded automatically. Create the hosted administrator and publish the intended catalogue after the services are connected.

## 2. Configure the Northflank backend

Create a **combined build and deploy service** from the CineNext GitHub repository on the free Sandbox plan:

- Branch: `main`.
- Build context: `/backend`.
- Build type: **Buildpack**, not Dockerfile.
- Advanced buildpack stack: `paketobuildpacks/builder-jammy-base:latest`.
- Build arguments: `BP_JVM_VERSION=21` and `BP_MAVEN_BUILD_ARGUMENTS=-B --no-transfer-progress clean verify` (also recorded in `deployment/northflank-build.env`). The ordinary Maven build runs unit tests; Mongo integration tests are opt-in and do not connect to the production database during builds.
- Let the Java buildpack detect the executable Spring Boot application and launch it; leave command/entrypoint overrides empty.
- Use one instance of free Sandbox compute. Expose HTTP container port **8080** publicly through the host's HTTPS endpoint.
- HTTP health check: **`/actuator/health`** on port 8080. The API root `/` is intentionally not a health endpoint. Allow time for JVM startup and the first Atlas connection.

Set these **runtime** variables privately (see `deployment/backend.env.example`):

```text
SPRING_PROFILES_ACTIVE=prod
PORT=8080
SERVER_ADDRESS=0.0.0.0
MONGODB_URI=<your Atlas URI with cinenext_prod database>
JWT_SECRET=<your newly generated base64 secret>
CORS_ALLOWED_ORIGINS=https://<your stable Vercel production domain>
API_DOCS_ENABLED=false
```

The prod profile requires the database URI and CORS origins, binds externally, and respects `PORT` before `SERVER_PORT`. The JWT service rejects missing/invalid secrets. Swagger/OpenAPI are disabled by default in this profile. Multiple explicitly allowed frontend origins may be comma-separated, without trailing slashes.

If Vercel has not assigned its production domain yet, deploy the frontend first to obtain that domain, then update this variable and restart the backend. A frontend created before the backend URL is known will need a rebuild after the next step. Do not enable wildcard CORS to avoid this setup step.

Record the resulting backend HTTPS origin. Verify `/actuator/health` returns `{"status":"UP"}` and `/api/v1/movies` returns valid JSON. An empty `items` array is expected before admin publication.

Buildpack configuration reference: [Paketo Java](https://paketo.io/docs/howto/java/). Actual cloud build, network access and runtime memory must be verified on the selected Sandbox instance; local checks alone do not establish that the hosted service is healthy.

## 3. Configure the Vercel frontend

Import the same repository on **Hobby** (personal/non-commercial use):

- Root Directory: **`frontend`**.
- Framework: **Vite**.
- Node version: **22.x**, matching the repository's engine and `.nvmrc`.
- Install command: `npm ci`.
- Build command: `npm run build`.
- Output directory: `dist`.
- Production environment variable: **`VITE_API_BASE_URL=https://<your backend host>`**.

The variable is the backend origin, with no `/api/v1` suffix. Vite embeds it at build time, so redeploy the frontend when changing it. Do not use localhost in a hosted frontend.

`frontend/vercel.json` provides the SPA rewrite needed to refresh direct links such as `/admin`, `/movies/example` and `/bookings/example`. Static assets remain served from the build. See [Vercel's Vite SPA guidance](https://vercel.com/docs/frameworks/frontend/vite).

After Vercel provides the stable production domain, enter that exact origin in the backend's `CORS_ALLOWED_ORIGINS` and restart the backend. Use the production domain for the final check; preview domains are different origins and are not automatically authorized.

## 4. Create the hosted administrator from your computer

The web service must NOT run with `cinenext.bootstrap-admin=true`: the bootstrap command intentionally exits after creating one administrator.

Privately copy `deployment/backend.env.example` to **`.env.production`** in the project root and replace its placeholders with the actual backend runtime values. That filename is ignored by Git. With your local IP allowed in Atlas, run from the project root:

```powershell
./scripts/Create-Admin.ps1 -EnvironmentFile ./.env.production
# If needed, also pass -JavaHome 'C:\path\to\jdk-21'.
```

The explicit file must contain its own `MONGODB_URI` and `JWT_SECRET`. This mode does not import or overwrite the local development `.env`. The temporary bootstrap listener binds to loopback on a random port, asks for a new admin email/password, creates the account in the selected database, and exits. Existing accounts are never promoted or overwritten by this command. Imported environment values are restored afterward.

Use the supplied credentials at the hosted `/login?admin=1` page. Save a movie, add a cinema, then publish a future showtime. Customers can book only administrator-published shows. Remove the temporary local IP access rule when the bootstrap is finished if it is no longer needed.

## 5. Verify the actual deployment

1. Confirm both provider dashboards show healthy successful deployments and HTTPS URLs.
2. Open the frontend production URL and refresh a direct `/login` or `/admin` URL. Confirm assets load and catalogue requests reach the backend.
3. Confirm allowed-origin requests succeed, unrelated origins fail CORS, and anonymous admin writes are denied.
4. Create the admin as above, publish a future show, register a disposable test customer, select two seats, complete simulated payment, retrieve the ticket, and cancel it.
5. Restart the backend and confirm data remains in Atlas and no demo catalogue is created.
6. Confirm `/v3/api-docs` and `/swagger-ui.html` stay unavailable with production defaults.

Status at preparation: production-profile integration tests and local builds are available; **no public deployment or cloud transaction test is claimed until provider sign-in and the live steps succeed**. No local user/payment data should be copied to Atlas as part of a routine deploy.
