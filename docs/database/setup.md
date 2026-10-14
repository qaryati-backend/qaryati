# Initial database setup

## Implemented

The Prisma 8 contract now contains User, Governorate, Source, Village, VillageName, PopulationRecord and AuditLog. It replaces the starter User/Post example. The generated contract JSON and TypeScript declarations must be committed with the source and the migration directory.

The baseline migration in `migrations/app/20261014T1630_initial_village_domain` is planned from an empty database. It creates seven tables, foreign keys, indexes and CHECK constraints. No existing database has been reset or modified by this change.

Database constraints enforce normalized unique emails, nonempty required names/titles, paired valid coordinates, positive land area and versions, nonnegative population, positive reference years, sourced historical overviews and consistent verification fields. A partial unique index prevents duplicate active population records for the same village, year and source while allowing conflicting figures from different sources and replacement of soft-deleted records.

Timestamps use PostgreSQL timestamptz with Prisma's string codec, matching the existing project. `updatedAt` is filled by Prisma on ORM writes; raw SQL writes must supply/update it explicitly. Direct SQL inserts must also supply it.

## Run locally

Start Docker Desktop and wait until its engine is ready. From the outer `Qaryati` directory containing `docker-compose.yml`:

```powershell
docker compose up -d postgres
docker compose exec postgres pg_isready -U qaryati -d qaryati_db
cd qaryati
```

Configure the ignored `.env` using `.env.example` and set DATABASE_URL to your local PostgreSQL connection. Do not commit credentials. Then:

Docker publishes PostgreSQL at `127.0.0.1:15432`; inside the container it still listens on `5432`. This avoids an existing Windows PostgreSQL service on host port 5432. Use port 15432 in DATABASE_URL for commands run from Windows.

```powershell
npm run contract:emit
npm run migration:check
npm run migration:status
npm run db:migrate
npm run db:verify
npm run build
```

Inspect migration status before applying. If the existing database already contains the old User/Post tables or a different contract marker, stop and reconcile its schema/history first. This baseline is intended for an empty database; it does not migrate existing starter users or delete their data. Do not use a reset or destructive schema update to work around that mismatch.

For later changes, edit the contract, emit it, then use `node node_modules/prisma/dist/prisma.js migration plan --name <change-name>` from this directory. Review the generated migration before applying it. Do not edit generated contract JSON, declaration files or migration JSON by hand.

## Remaining application rules

Authentication now implements password hashing, administrator-only account creation, role enforcement, account deactivation checks, and transactional account audit entries. See `../api/auth.md`. The remaining domain services must:

- Reject future population reference years using the current year at request time.
- Normalize email and names before storage; validate email syntax and other request fields.
- Exclude soft-deleted records and reject writes to children of a deleted village.
- Check the expected version and increment it atomically on updates.
- Reset verification to DRAFT when population data or its source changes; only authorized reviewers/admins may verify.
- Write audited changes and their audit entry in one transaction, excluding secrets from snapshots. Enforce append-only audit access in the service/database privilege design; the table alone does not prevent updates.
- Restrict public population reads to VERIFIED records.
- Keep namingOrigin absent until reliable provenance can be represented for it.

History events, heritage, agriculture, facilities and village relationships will be introduced in later migrations.

## Validation of this change

Contract emission, migration integrity checks and the NestJS build passed. On 2026-10-14, the baseline migration was applied successfully to the empty local Docker database: one migration, 29 operations. Full `db verify` passed and confirmed the live schema and marker match the contract. Application behavior and individual constraint rejection cases still require integration tests when the services are implemented.
