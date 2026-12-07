$ErrorActionPreference = 'Stop'
$taskAdminEmail = Read-Host 'Administrator email'
$taskAdminPassword = Read-Host 'Administrator password (12-128 characters)' -AsSecureString
$taskPasswordPointer = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($taskAdminPassword)
try {
    $env:BOOTSTRAP_ADMIN_EMAIL = $taskAdminEmail
    $env:BOOTSTRAP_ADMIN_PASSWORD = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($taskPasswordPointer)
    node --experimental-strip-types scripts/bootstrap-admin.ts
    $taskBootstrapExitCode = $LASTEXITCODE
} finally {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($taskPasswordPointer)
    Remove-Item Env:BOOTSTRAP_ADMIN_EMAIL -ErrorAction SilentlyContinue
    Remove-Item Env:BOOTSTRAP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    $taskAdminPassword.Dispose()
}
exit $taskBootstrapExitCode
