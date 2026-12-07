# Local Docker deployment

Run these commands from the repository directory containing `compose.yaml`.
Docker Compose starts PostgreSQL, waits for readiness, applies the checked-in
migrations and starts the API and web UI only after migration succeeds.

```powershell
$env:JWT_SECRET = node -p "require('node:crypto').randomBytes(32).toString('hex')"
docker compose up --build -d
docker compose ps -a
docker compose exec app npm run db:verify
Invoke-RestMethod http://127.0.0.1:3000/api/v1/villages
```

Keep the same JWT secret when restarting the same local environment. The API
is bound to localhost and PostgreSQL is accessible to services on the Compose
network. Set `QARYATI_HTTP_PORT` if port 3000 is occupied. The Compose database
credentials are for this local deployment. Supply managed database credentials
and a durable JWT secret through your deployment's secret manager for a hosted
deployment.

For a fresh database, provision an administrator and then apply the sourced
reference data. Set the two bootstrap variables in the current shell first.

```powershell
docker compose exec -e BOOTSTRAP_ADMIN_EMAIL -e BOOTSTRAP_ADMIN_PASSWORD app node --experimental-strip-types scripts/bootstrap-admin.ts
Remove-Item Env:BOOTSTRAP_ADMIN_PASSWORD
docker compose exec -T app node_modules/.bin/tsx scripts/seed-governorates.mts --apply
docker compose exec -T app node_modules/.bin/tsx scripts/import-localities.mts --apply
```

## Load the demo collections

After the PCBS village import, set `SEED_ADMIN_EMAIL` to the active administrator
you just provisioned. Run the batches in this order so curated geographic
values take precedence and descriptions can use the imported coordinates.
GeoMOLG and PCBS batches need outbound HTTPS access.

```powershell
$env:SEED_ADMIN_EMAIL = '<administrator email>'
$batches = @(
  'enrich-asira-al-qibliya.mts',
  'enrich-locality-coordinates.mts',
  'enrich-village-elevations.mts',
  'enrich-village-geography.mts',
  'enrich-village-narratives.mts',
  'enrich-locality-land-areas.mts',
  'enrich-local-authorities.mts',
  'import-village-aliases.mts',
  'import-population-2017.mts',
  'import-landmarks.mts',
  'import-village-knowledge.mts',
  'import-geomolg-landmarks.mts'
)
foreach ($batch in $batches) {
  $entry = "scripts/$batch"
  $arguments = if ($batch -in @('enrich-asira-al-qibliya.mts', 'import-landmarks.mts')) {
    @()
  } else {
    @('--apply')
  }
  docker compose exec -T -e SEED_ADMIN_EMAIL app node_modules/.bin/tsx $entry @arguments
  if ($LASTEXITCODE -ne 0) { throw "Import stopped at $batch" }
}
```

Apply the CEC directory to fill any remaining authority values. Review the
population import output and its PCBS source before publishing the drafts,
then verify the village and collection endpoints:

```powershell
docker compose exec -T -e SEED_ADMIN_EMAIL app node_modules/.bin/tsx scripts/enrich-local-authorities.mts --cec --apply
if ($LASTEXITCODE -ne 0) { throw 'CEC local authority import failed' }
docker compose exec -T -e SEED_ADMIN_EMAIL app node_modules/.bin/tsx scripts/verify-population-2017.mts
if ($LASTEXITCODE -ne 0) { throw 'Population approval failed' }
$port = if ($env:QARYATI_HTTP_PORT) { $env:QARYATI_HTTP_PORT } else { '3000' }
$api = "http://127.0.0.1:$port/api/v1"
(Invoke-RestMethod "$api/villages?limit=1").meta.total
(Invoke-RestMethod "$api/knowledge/landmarks?limit=1").meta.total
```

`docker compose down` stops the deployment and preserves its database volume.
Use a distinct Compose project name for a disposable test database.
