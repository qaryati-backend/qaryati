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
docker compose exec app npm run db:seed:governorates -- --apply
docker compose exec app npm run db:import:localities -- --apply
```

`docker compose down` stops the deployment and preserves its database volume.
Use a distinct Compose project name for a disposable test database.
