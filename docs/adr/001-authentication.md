# ADR 001: Short-lived JWT authentication with database-backed permissions

Status: accepted for the initial backend implementation.

## Context

Qaryati requires authenticated write operations and distinct editing, verification and administrative permissions. Account deactivation and role changes should affect current sessions promptly. An open registration endpoint must not grant editing or administrative privileges to untrusted callers.

## Decision

Use signed HS256 JWT access tokens with a 15-minute lifetime, issuer and audience validation. Tokens identify a user and carry a one-way fingerprint of the salted password hash; each protected request checks the fingerprint and loads current active status and role from PostgreSQL. This invalidates old tokens after password recovery without adding a plaintext secret or session table. NestJS global guards protect routes by default and enforce explicit role metadata. Administrators create accounts. Separate operator commands create the first administrator and recover an active administrator's password with transactional auditing.

Hash passwords with salted Node scrypt. Keep signing secrets in environment configuration, reject weak/missing signing configuration at startup, validate request bodies and rate-limit login requests. Do not introduce refresh tokens until their storage, rotation and revocation requirements are designed.

## Alternatives and trade-offs

Server sessions provide straightforward per-session revocation but require session storage and client/session lifecycle decisions. Embedding permissions only in JWTs avoids a database lookup but permits stale privileges until token expiry. Database-backed authorization adds one lookup per protected request, which is acceptable for the initial scope and keeps role changes immediate. A shared HS256 secret is simple for a single backend; asymmetric signing becomes appropriate if token verification is delegated to additional services.

The current in-memory rate limiter supports a single process; distributed deployment requires shared state. JWT logout is currently client-side token disposal, so an individual token remains usable until expiry unless the account is disabled or its password is reset. These limits must be revisited before expanding the deployment architecture.
