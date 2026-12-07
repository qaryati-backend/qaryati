# Qaryati

A Palestinian villages knowledge platform for the Advanced Software Engineering course project. The backend uses NestJS, TypeScript, PostgreSQL and the existing Prisma 8 release-candidate contract setup. An optional English HTML/CSS/JavaScript workspace is served by the same application.

## Implemented

- JWT sign-in, current database-backed roles, administrator account creation and local recovery; password resets invalidate old tokens.
- Sourced PCBS governorate reference import, public search/sort/pagination and administrator-only creation.
- Village identity/location, governorate affiliation, typed alternative names, public directory/details, editor/reviewer/admin writes, version-conflict protection and administrator-only logical removal.
- Geographic proximity and source-attributed terrain elevation from a replaceable external provider. See [geographic lookups](docs/api/villages.md#geographic-lookups).
- Bibliographic source creation/listing and sourced population history: drafts, reviewer/admin approval, reviewed-only public reads, version conflicts and retained removals. See [population API](docs/api/population.md).
- Sourced history, landmarks and heritage with constrained categories/dates/coordinates, review, versioned writes, audit and English village panels. See [knowledge API](docs/api/knowledge.md).
- Agriculture/economy and facilities with source-backed drafts/review, typed categories, optional facility coordinates and English village panels. See [economy/facilities API](docs/api/economy-facilities.md).
- Transactional audit snapshots for important writes, input validation and consistent errors.
- Real frontend workflows and isolated PostgreSQL integration tests.

See the [requirements audit](docs/project-status.md) for remaining factual curation, API documentation acceptance and Git workflow.

## Local development

For combined API and PostgreSQL startup, use [Local Docker deployment](docs/deployment.md). The separate database-only workflow below supports running the API directly on your workstation.

Use Node.js 24 (the version tested locally), npm, and Docker Desktop with its engine running. PostgreSQL is published at `127.0.0.1:15432` to avoid the Windows PostgreSQL service on 5432.

From the outer directory containing `docker-compose.yml`:

```powershell
docker compose up -d postgres
cd qaryati
npm ci
```

Create `.env` from `.env.example` only if it does not already exist. Set DATABASE_URL to match the local Compose credentials/database and port 15432; configure a random JWT_SECRET of at least 32 bytes. Never commit real secrets. Existing configured workspaces should keep their `.env`.

```powershell
npm run contract:emit
npm run migration:check
npm run db:migrate
npm run db:verify
# First administrator only; prompts for hidden password input.
npm run auth:bootstrap
# Preview, then explicitly import the missing reference names.
npm run db:seed:governorates
npm run db:seed:governorates -- --apply
# Preview/apply the separate code-matched rural-locality dataset (not raw PDF guesses).
npm run db:import:localities
npm run db:import:localities -- --apply
npm run start:dev
```

Open `http://localhost:3000/`. Sign in to create/edit villages. Public directory: `http://localhost:3000/#villages`. Keep the development-server terminal open. Password recovery is `npm run auth:reset-password` from another terminal; do not rerun bootstrap to change an existing password.

The baseline migration targets an empty database. Reconcile existing schema/history before migrating an unrelated database; do not reset volumes to resolve a mismatch. See [database setup](docs/database/setup.md).

## Validation

```powershell
npm run build
npm run lint
npm test -- --runInBand
```

For integration tests, create a separate test database, apply the same migrations using its connection configuration, then set TEST_DATABASE_URL and run `npm run test:e2e`. Its database name must differ from DATABASE_URL. The suite uses temporary synthetic accounts/records, validates auth/governorates/reference imports/recovery/villages and removes its own test data. Do not run it against the application database.

`npm run start:prod` runs compiled `dist/main.js` with tsx because the existing TypeScript setup emits extensionless ESM imports. Keep `public/` beside the compiled application and run from the project directory.

## Engineering documentation

- [Architecture and boundaries](docs/architecture/overview.md)
- [Database design and ERD](docs/database/design.md)
- [Authentication API and recovery](docs/api/auth.md)
- [Governorates API](docs/api/governorates.md) and [reference provenance](docs/database/governorate-reference.md)
- [Villages API, validation and version conflicts](docs/api/villages.md)
- [OpenAPI 3.0 contract for import into Apidog](docs/api/openapi.yaml)
- [Official locality import, sources and held records](docs/database/locality-import.md)
- [k6 performance report and reproduction](docs/performance.md)
- ADRs: [authentication](docs/adr/001-authentication.md), [village consistency](docs/adr/002-village-consistency.md), [modular monolith](docs/adr/003-modular-monolith.md)
- [Frontend behavior](docs/frontend.md) and [course requirement checklist](docs/project-status.md)

Use feature branches, focused commits and reviewable pull requests. Passing local checks does not substitute for traceable contributions, reviews or the remaining engineering requirements.
