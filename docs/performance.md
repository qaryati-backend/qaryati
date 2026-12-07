# Performance report

Measured on 28 November 2026 with k6 1.0.0, Docker Desktop, Node.js 24 and
PostgreSQL 17. The runner and API used the same Docker network. The dedicated
database began with 16 sourced governorates and 360 PCBS rural localities.
Write runs added temporary synthetic villages to this database. Each run used
four virtual users and 80 iterations. The write metrics include one setup login
and 80 authenticated creates. The tests check the response status and fail the
run on any HTTP error. This short workload fits the existing per-route throttle.

| Scenario and version | Average latency (ms) | p95 (ms) | HTTP requests/s | Error rate |
| --- | ---: | ---: | ---: | ---: |
| Village search, baseline | 24.95 | 52.52 | 156.62 | 0% |
| Village create, baseline round 1 | 30.90 | 44.18 | 115.96 | 0% |
| Village create, optimized round 1 | 24.23 | 75.54 | 147.89 | 0% |
| Village create, baseline round 2 | 38.05 | 85.45 | 97.23 | 0% |
| Village create, optimized round 2 | 20.36 | 53.15 | 172.05 | 0% |
| Village create, baseline round 3 | 27.98 | 43.10 | 129.18 | 0% |
| Village create, optimized round 3 | 18.68 | 28.12 | 185.32 | 0% |

## Bottleneck and change

Village creation rebuilt the response and audit snapshot through four sequential
reads inside the write transaction. The village insert already returned the
record, the governorate validation already fetched the governorate and the alias
inserts returned the newly created aliases. A newly created village has no import
references. Building the snapshot from those results removes the four reads and
shortens the work done before committing. The audit insert still shares the
transaction with the domain writes.

Median run-average write latency decreased from 30.90 ms to 20.36 ms (34%).
Median throughput increased from 115.96 to 172.05 requests/s (48%). Tail latency
was mixed. Median run p95 increased from 44.18 ms to 53.15 ms, and individual p95
values varied widely. These short runs on one desktop support the observed
mean and throughput improvement under this workload. Sustained capacity and
tail latency require longer, separately instrumented runs.

An earlier read experiment ran the four queries in two concurrent pairs. Its
single trial averaged 29.20 ms with a p95 of 72.49 ms and 133.83 requests/s,
versus 24.95 ms, 52.52 ms and 156.62 requests/s in the baseline. The list query
sequence was retained. The write workload exercised the standard create body
without optional aliases or narratives.

## Reproduce

Use an isolated Compose project such as `qaryati-load` and follow
[deployment](deployment.md) to migrate, provision a test administrator and
import the reference dataset. Set `LOAD_EMAIL` and `LOAD_PASSWORD` in the shell
for that test account. Use an existing test governorate ID for the write run.
Execute from the repository directory.

```powershell
$source = (Resolve-Path k6/villages.js).Path
docker run --rm --network qaryati-load_default --mount "type=bind,source=$source,target=/test.js,readonly" -e BASE_URL=http://app:3000 -e SCENARIO=read grafana/k6:1.0.0 run --quiet /test.js
docker run --rm --network qaryati-load_default --mount "type=bind,source=$source,target=/test.js,readonly" -e BASE_URL=http://app:3000 -e SCENARIO=write -e GOVERNORATE_ID=1 -e LOAD_EMAIL -e LOAD_PASSWORD -e RUN_ID=run1 grafana/k6:1.0.0 run --quiet /test.js
```

Mount the script directly to preserve Arabic fixture names. When comparing
versions, use the same network, runner, database and scenario. Restart the app
between successive runs or wait out its throttle window, then check that it
responds before running k6. Use a fresh run identifier for each write run and
keep write runs in the disposable database.
