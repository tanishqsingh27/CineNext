package com.cinenext.config;

import com.cinenext.CineNextApplication;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.UUID;
import org.bson.Document;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.data.mongodb.core.MongoTemplate;
import static org.junit.jupiter.api.Assertions.*;

/** Exercises the actual hosting profile without touching the development database. */
@Tag("mongo") @TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ProductionProfileMongoTest {
    private final String database="cinenext_test_prod_"+UUID.randomUUID().toString().replace("-","");
    private final String origin="https://cinenext.example";
    private final HttpClient http=HttpClient.newHttpClient();
    private ConfigurableApplicationContext context;
    private MongoTemplate mongo;
    private int port;

    @BeforeAll void startProductionProfile() {
        String secret=Base64.getEncoder().encodeToString((UUID.randomUUID().toString()+UUID.randomUUID()).getBytes(StandardCharsets.UTF_8));
        context=new SpringApplicationBuilder(CineNextApplication.class).profiles("prod").run(
                "--PORT=0","--SERVER_PORT=65534","--SERVER_ADDRESS=127.0.0.1",
                "--MONGODB_URI=mongodb://127.0.0.1:27018/"+database+"?replicaSet=cinenext-rs&serverSelectionTimeoutMS=5000",
                "--JWT_SECRET="+secret,"--CORS_ALLOWED_ORIGINS="+origin);
        mongo=context.getBean(MongoTemplate.class);
        assertEquals(database,mongo.getDb().getName());
        port=Integer.parseInt(context.getEnvironment().getRequiredProperty("local.server.port"));
    }

    @AfterAll void stopAndRemoveOnlyTestDatabase() {
        try {
            if(mongo!=null) {
                assertTrue(database.startsWith("cinenext_test_"));
                assertEquals(database,mongo.getDb().getName());
                mongo.getDb().drop();
            }
        } finally { if(context!=null)context.close(); }
    }

    private HttpResponse<String> get(String path) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path))
                .timeout(Duration.ofSeconds(15)).GET().build(),HttpResponse.BodyHandlers.ofString());
    }
    private HttpResponse<String> preflight(String requestedOrigin) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api/v1/showtimes/example/holds"))
                .timeout(Duration.ofSeconds(15)).header("Origin",requestedOrigin)
                .header("Access-Control-Request-Method","POST")
                .header("Access-Control-Request-Headers","authorization,content-type,idempotency-key")
                .method("OPTIONS",HttpRequest.BodyPublishers.noBody()).build(),HttpResponse.BodyHandlers.ofString());
    }

    @Test void providerPortOverridesFallbackAndDatabaseHealthIsUp() throws Exception {
        assertEquals("0",context.getEnvironment().getRequiredProperty("server.port"));
        assertTrue(port>0);assertNotEquals(65534,port);assertNotEquals(8080,port);
        var response=get("/actuator/health");
        assertEquals(200,response.statusCode());
        assertEquals("UP",Document.parse(response.body()).getString("status"));
        assertFalse(response.body().contains("components"),"Public health must not expose database details");
    }

    @Test void freshProductionCatalogueHasNoSampleContent() throws Exception {
        var movies=get("/api/v1/movies");
        assertEquals(200,movies.statusCode());
        assertEquals(0,Document.parse(movies.body()).getInteger("totalElements"));
        assertEquals("[]",get("/api/v1/theatres").body());
        assertEquals("[]",get("/api/v1/showtimes").body());
    }

    @Test void onlyConfiguredFrontendOriginCanPreflightBookingRequests() throws Exception {
        var allowed=preflight(origin);
        assertEquals(200,allowed.statusCode());
        assertEquals(origin,allowed.headers().firstValue("Access-Control-Allow-Origin").orElseThrow());
        assertTrue(allowed.headers().firstValue("Access-Control-Allow-Headers").orElseThrow().toLowerCase().contains("idempotency-key"));
        var denied=preflight("https://unlisted.example");
        assertEquals(403,denied.statusCode());
        assertTrue(denied.headers().firstValue("Access-Control-Allow-Origin").isEmpty());
    }

    @Test void apiDocumentationIsDisabledByDefault() throws Exception {
        assertEquals("false",context.getEnvironment().getRequiredProperty("springdoc.api-docs.enabled"));
        assertEquals("false",context.getEnvironment().getRequiredProperty("springdoc.swagger-ui.enabled"));
        assertEquals(404,get("/v3/api-docs").statusCode());
        assertEquals(404,get("/swagger-ui.html").statusCode());
        assertEquals(404,get("/swagger-ui/index.html").statusCode());
    }
}
