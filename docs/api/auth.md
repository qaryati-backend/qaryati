# Authentication API

Base URL for local development: `http://localhost:3000/api/v1`.

## Run and create the first administrator

The application requires DATABASE_URL and JWT_SECRET in the ignored `.env`. JWT_SECRET must be a randomly generated secret of at least 32 bytes. A local random value was configured during implementation; it is not committed.

From the inner `qaryati` directory, with Docker PostgreSQL running and migrations applied:

```powershell
npm run auth:bootstrap
npm run start:dev
```

The Windows bootstrap command prompts for an email and a hidden password (12-128 characters). It creates the first administrator with a hashed password and audit entry. It refuses if an administrator already exists or the email is already used, and does not promote or overwrite existing users. Bootstrap credentials are cleared from its process environment afterwards. There is no default password and no administrator account was created in the application database during development.

For other environments, run `node --experimental-strip-types scripts/bootstrap-admin.ts` with BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD supplied through a secure environment. Do not commit them or include passwords in command arguments. A PostgreSQL advisory transaction lock serializes concurrent bootstrap attempts.

## Local administrator password recovery

Run `npm run auth:reset-password` from the inner project directory with Docker PostgreSQL running. Enter the existing administrator email, then a new password (12-128 characters) twice. Password input is hidden. The command does not require the old password because it is a local operator recovery command with database access, not a public reset API.

It resets only an existing active administrator, preserves the account ID, email, role and domain records, and commits the salted password hash and a secret-free audit entry together. It creates no new account and does not reactivate disabled accounts or promote users. The audit explicitly identifies operator-local-recovery mode. Missing accounts, non-admin targets, mismatched confirmation or invalid password length fail without changes.

The password is not saved to a plaintext file or logs. The PowerShell helper clears its temporary environment values after the command. Save the new password in your own password manager. The actual account password changes only when the operator completes this command; preparing or testing the tool does not reset a real user's password.

Access tokens are bound to a one-way fingerprint of the current salted password hash. Every protected request checks it against the database. Resetting the password invalidates previously issued tokens. Tokens issued before this fingerprint check was introduced also require a fresh sign-in.

## HTTP endpoints

| Method and path | Access | Request | Successful response |
| --- | --- | --- | --- |
| POST `/auth/login` | Public, 5 requests per minute per IP | `{ "email": "person@example.com", "password": "your-password" }` | 200: `{ "accessToken": "...", "tokenType": "Bearer", "expiresIn": 900 }` |
| GET `/auth/me` | Any active authenticated user | Authorization header | 200: `{ "id": 1, "email": "person@example.com", "displayName": "Person", "role": "ADMIN" }` |
| POST `/auth/users` | ADMIN | `{ "email": "editor@example.com", "password": "at-least-12-characters", "displayName": "Editor", "role": "EDITOR" }` | 201: public user fields, excluding passwordHash |

Send `Authorization: Bearer <accessToken>` on protected requests. New accounts are provisioned by an administrator; there is no public registration endpoint. Valid roles are ADMIN, EDITOR and REVIEWER. Emails are normalized to lowercase and trimmed. Unknown request properties are rejected. Login passwords are limited to 128 characters; new passwords must contain 12-128 characters.

## Errors

All HTTP errors use the same shape:

```json
{ "error": { "statusCode": 401, "message": "Invalid email or password" } }
```

Validation errors use an array of messages. Status codes include 400 for invalid input, 401 for invalid credentials/tokens or inactive accounts, 403 for insufficient permissions, 409 for duplicate email, and 429 for too many requests. Unexpected errors return a generic 500 without database details.

## Security and lifecycle

- Passwords are salted and hashed with Node's scrypt; passwords and hashes are never returned by the API or written to audit snapshots.
- JWT tokens use HS256, a 15-minute expiry, a fixed issuer/audience and a user-id subject. Expiry is mandatory. There is no refresh token or server-side per-token logout yet; clients discard tokens and log in again after expiry.
- Every protected request reloads the user's role and active state. Disabling an account or changing its role takes effect for already issued tokens.
- Routes are protected by default; only explicitly public handlers bypass authentication. Role requirements are explicit metadata. Login remains subject to throttling.
- Account creation and its audit record share one database transaction. The database client is managed by NestJS, checked at startup and closed on shutdown.
- Throttling uses process-local memory: 100 requests per minute per IP by default and 5 on login. A multi-instance deployment needs shared storage. Trusted-proxy configuration must be deliberate before deploying behind a proxy.
- CORS is not enabled by default. Use HTTPS for deployment; configure origins for a future browser client. Bootstrap is an operator command, not a public HTTP API.

## Validation

```powershell
npm test -- --runInBand
# Set TEST_DATABASE_URL to a separate database with the same migrations applied.
npm run test:e2e
```

The integration suite rejects a missing TEST_DATABASE_URL or one identical to DATABASE_URL. It starts the compiled app on an ephemeral loopback port, uses synthetic accounts, tests bootstrap/duplicate-bootstrap, login, input validation, token expiry/signatures, role enforcement, role changes, account deactivation, rate limits and audit persistence, then cleans up only its own users and audit rows. Use an isolated test database without existing administrators. Local development tests used `qaryati_auth_test`.

`tsx` runs the compiled server because the existing project emits ESM with extensionless relative imports. Nest's TypeScript compilation preserves dependency-injection metadata before execution.
