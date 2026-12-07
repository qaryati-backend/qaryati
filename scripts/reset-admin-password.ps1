$ErrorActionPreference = 'Stop'
$taskResetEmail = Read-Host 'Administrator email'
$taskResetPassword = Read-Host 'New password (12-128 characters)' -AsSecureString
$taskResetConfirmation = Read-Host 'Confirm new password' -AsSecureString
$taskResetPointer = [IntPtr]::Zero
$taskConfirmPointer = [IntPtr]::Zero
$taskResetExitCode = 1
try {
    $taskResetPointer = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($taskResetPassword)
    $taskConfirmPointer = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($taskResetConfirmation)
    $taskResetPlain = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($taskResetPointer)
    if ($taskResetPlain -cne [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($taskConfirmPointer)) {
        Write-Host 'Passwords do not match. Nothing was changed.'
    } else {
        $env:RESET_ACCOUNT_EMAIL = $taskResetEmail
        $env:RESET_ACCOUNT_PASSWORD = $taskResetPlain
        & node node_modules/tsx/dist/cli.mjs scripts/reset-admin-password.mts
        $taskResetExitCode = $LASTEXITCODE
    }
} finally {
    if ($taskResetPointer -ne [IntPtr]::Zero) { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($taskResetPointer) }
    if ($taskConfirmPointer -ne [IntPtr]::Zero) { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($taskConfirmPointer) }
    Remove-Item Env:RESET_ACCOUNT_EMAIL -ErrorAction SilentlyContinue
    Remove-Item Env:RESET_ACCOUNT_PASSWORD -ErrorAction SilentlyContinue
    Remove-Variable taskResetPlain -ErrorAction SilentlyContinue
    $taskResetPassword.Dispose()
    $taskResetConfirmation.Dispose()
}
exit $taskResetExitCode
