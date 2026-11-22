param([string]$JavaHome, [string]$EnvironmentFile)
. (Join-Path $PSScriptRoot 'Common.ps1')
Use-ProjectJava -JavaHome $JavaHome
$previousEnvironment = @{}
$passwordPointer = [IntPtr]::Zero
try {
    if ($EnvironmentFile) {
        $EnvironmentFile = (Resolve-Path -LiteralPath $EnvironmentFile -ErrorAction Stop).Path
        $lines = @(Get-Content -LiteralPath $EnvironmentFile)
        foreach ($required in @('MONGODB_URI','JWT_SECRET')) {
            if (-not ($lines | Where-Object { $_ -match ('^' + $required + '=\S.+$') })) { throw "The selected file must explicitly define $required. Local settings will not be used." }
        }
        foreach ($line in $lines) {
            if ($line -match '^([A-Z][A-Z0-9_]*)=') {
                $name = $Matches[1]
                $previousEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
            }
        }
        Import-ProjectEnvironment -EnvironmentFile $EnvironmentFile
        Write-Host 'Creating the administrator in the database specified by the selected environment file.'
    } else {
        Initialize-LocalEnvironment
        Import-ProjectEnvironment
    }
    $adminEmail = Read-Host 'New administrator email (must not already be registered)'
    $securePassword = Read-Host 'New password (10+ characters, maximum 72 UTF-8 bytes; not printed)' -AsSecureString
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $env:BOOTSTRAP_ADMIN_EMAIL = $adminEmail
    $env:BOOTSTRAP_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    Push-Location (Join-Path $ProjectRoot 'backend')
    try {
        & mvn.cmd spring-boot:run '-Dspring-boot.run.arguments=--server.port=0 --server.address=127.0.0.1 --cinenext.bootstrap-admin=true'
        if ($LASTEXITCODE -ne 0) { throw 'Administrator creation failed. An existing email is never promoted or overwritten.' }
    } finally { Pop-Location }
} finally {
    if ($passwordPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer) }
    Remove-Item Env:BOOTSTRAP_ADMIN_EMAIL -ErrorAction SilentlyContinue
    Remove-Item Env:BOOTSTRAP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    foreach ($name in $previousEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previousEnvironment[$name], 'Process')
    }
}
