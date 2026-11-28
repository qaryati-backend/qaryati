# Official locality import

## Scope and actual result

On 2026-10-28, 360 new source-matched rural-locality records were imported into the application database. The live public API/browser verified 360 active records and their source metadata. A repeat preview planned zero new records and recognized all 360 existing source identities. Existing application records were not overwritten or removed.

This is a **2017 rural-locality reference dataset**, not a claim that these are all Palestinian villages or their current administrative classifications. Of the earlier 589 extraction candidates, 360 matched all required sources, 64 rural candidates remain held for missing/uncertain name evidence, and 165 urban/camp rows are excluded. Review reasons and exclusions remain in `data/pcbs-rural-localities-2017.matched.json`. No population projections, coordinates, history, naming origins or heritage claims were imported.

## Verified sources and joins

1. [PCBS PHC 2017: Main Indicators by Locality Type, publication 2498](https://www.pcbs.gov.ps/Downloads/book2498.pdf): locality code and RURAL classification, with reference year 2017, document hash and PDF page.
2. [PCBS Palestinian Localities Guide 2017](https://pcbs.gov.ps/Portals/_PCBS/Class/English/Geography/localities-2017-class.pdf): full English name from a structured table cell, joined by the same code, with document hash/page.
3. Official PCBS Arabic locality tables (for example [Nablus](https://microdata.pcbs.gov.ps/statisticsIndicatorsTables.aspx?lang=ar&table_id=698)): Arabic name and code, joined by source code. The manifest retains each source URL/hash and the original Arabic string. It does not import the population figures shown in those tables.

Table IDs are explicit, not inferred from a sequence: Qalqilya=700, Salfit=699, Jerusalem=707 and Rafah=711 are examples of why sequence assumptions are unsafe. Every parsed code must have the expected governorate prefix for its table. Names use NFC, removal of Arabic vowel marks/tatweel and whitespace normalization; letters such as hamza are retained. Original Arabic evidence remains stored. English table headers are matched case-insensitively and both five/six-column layouts are supported, so no names are taken from the earlier truncated PDF cells.

`scripts/reconcile_pcbs_localities.py` reproduces the code join using cached source files; `--fetch` downloads the official Arabic name tables with TLS verification enabled and a maximum of two concurrent requests. This is an operator preparation utility, not the required runtime external-provider API feature. The original PDF preview remains unreviewed and cannot be applied directly.

## Durable identity and provenance

Migration `20261028T1316_village_reference_provenance` adds VillageReference only; its nine operations are additive. It was applied/verified on the test and application databases without resetting existing tables.

VillageReference stores provider, six-digit external code, local village ID, source ID, RURAL source type, reference year, import actor, timestamp and evidence. Unique constraints on `(provider, externalCode)` and `(provider, villageId)` prevent repeated links. Foreign keys retain the village/source/actor identities. Source records and village-create audits are saved in the same transaction as the village/reference mapping. Each audit retains dataset digest, source hashes, URLs, code, original names and reference year.

Manual matches are **held**, not automatically merged. A previously linked record is preserved even when its names have been edited or it has been logically removed; import does not overwrite or resurrect it. Missing/ambiguous governorate mappings are held for review. No implicit link is made using name alone.

## Commands

```powershell
# Preview: no source/village/reference/audit writes.
npm run db:import:localities
# Apply matched records; requires database access and an active admin actor.
npm run db:import:localities -- --apply
```

Use SEED_ADMIN_EMAIL when multiple active administrators exist. Otherwise the sole active administrator is the audit actor. This is an operator command, not an unauthenticated HTTP import endpoint. A PostgreSQL advisory transaction lock serializes import runs; all newly accepted records and their source/audit entries commit together. A database failure rolls back the run. Full per-record results are written to `.tmp/localities/import-report.json` for the latest invocation.

## UI/API

Open `/#villages` to browse/search/filter the real records. The overview uses the actual total and latest records. Village detail GET now includes `references`, with provider/code, dated source type/year, primary source, and name-evidence URLs. Import actor IDs are not exposed by this metadata response. The details page displays **Record sources**, source code, **RURAL · 2017**, and links to the classification/Arabic-name/English-name sources. Only HTTPS links on the official PCBS domains are rendered as links.

## Validation evidence

- Build, lint, migration integrity and schema verification passed.
- Existing 42 village and 39 auth/governorate/recovery HTTP checks passed.
- Real test-DB import scenarios passed: duplicate/urban/missing-evidence rejection, active-admin requirement, read-only dry-run, database uniqueness, concurrent idempotency, manual-name preservation and no resurrection of removed records.
- An isolated test-only AuditLog constraint deliberately rejected village-create audits; the source/village/reference import rolled back fully. The constraint was removed immediately in a finally block.
- Live application API and a read-only browser verified 360 records, search, source metadata/links and mobile layout. No real user credentials were used in browser QA.
- Python extraction/reconciliation regression tests cover leading zeros, unknown types, duplicate codes, explicit table mapping, multiple layouts and Arabic normalization.

Remaining: review held records, add more curated datasets where appropriate, implement the robust runtime geolocation provider, sourced population/history APIs, application Docker packaging and mandatory performance analysis. A successful bulk import does not complete those course requirements.
# Curated locality fields

The audited enrichment for Asira al Qibliya uses PCBS locality code `151095`.
It fills missing values and preserves populated fields.

- Village council classification. [Central Elections Commission, Nablus](https://www.elections.ps/Portals/0/nablus2025.pdf)
- Locality point at 32.17842° N, 35.21569° E and approximate SRTM3 elevation of 579 m at that point. [GeoNames locality 284594](https://www.geonames.org/284594/asirah-al-qibliyah.html)
- Approximate total village land of 6,440 dunums (6.44 km²) and location west of Madama. [Land Research Center report](https://lrcj.org/en/article/1510/israeli-settlers-torch-100-olive-trees-in-asira-al-qibliya-nablus-governorate)

After the PCBS import, set `SEED_ADMIN_EMAIL` to an active administrator and run
`npx tsx scripts/enrich-asira-al-qibliya.mts`. In a rebuilt Compose image use
`docker compose exec -e SEED_ADMIN_EMAIL app node_modules/.bin/tsx scripts/enrich-asira-al-qibliya.mts`.
# Batch enrichment from the PCBS point API

The [PCBS Localities Point Population 2017 layer](https://services8.arcgis.com/x3OYmfTujNHGdoex/ArcGIS/rest/services/Localities_Point_Pop2017/FeatureServer/0)
returns locality points in EPSG:4326. The operator command joins the rural snapshot
by six-digit PCBS code and checks the Arabic name after removing diacritics and
punctuation. Missing, ambiguous or out-of-range matches are held. Each update
adds a public point source reference and an audit entry with the response hash
and retrieval time. Existing coordinates take precedence. These are points for
localities. Land area requires a boundary dataset with a compatible definition.

Run after the rural locality import. The default command previews without
writes. Set `SEED_ADMIN_EMAIL` to an active administrator to apply.

```powershell
npx tsx scripts/enrich-locality-coordinates.mts
npx tsx scripts/enrich-locality-coordinates.mts --apply
```

In Docker, rebuild the image to include the script, then run
`docker compose exec -e SEED_ADMIN_EMAIL app node_modules/.bin/tsx scripts/enrich-locality-coordinates.mts --apply`.
The elevation API can estimate terrain height on demand using these coordinates.

## Location descriptions and total land area

Run `npx tsx scripts/enrich-village-geography.mts` to preview, then add
`--apply` with `SEED_ADMIN_EMAIL` set to an active administrator. Run it after
the point enrichment and any curated edits. The command derives missing
descriptions from the recorded governorate and locality point, plus bearings
and straight-line distances to up to three of the closest villages in the
directory. The descriptions describe mapped proximity, rather than road
distance or administrative boundaries.

Area entries come from identified total-locality-land tables in ARIJ profiles
and a conservation study citing ARIJ. They retain their source and reference
year. The PCBS census polygon and agricultural holdings layers use different
definitions and were excluded from this field. Reports that give conflicting
figures may reflect different years or boundaries. Where no suitable figure
was verified in this pass, the API returns null and the UI shows `Not recorded`.
See the [per-village verification report](village-geography-review.md).

The second area pass uses the [GeoMOLG community land boundaries](https://orthophotos.geomolg.ps/adaptor/rest/services/CommunitiesLandBoundary_04/MapServer/0).
It matches the PCBS code to a ministry community code, checks the Arabic name
and governorate, and converts the projected polygon area from square metres
to square kilometres, rounded to three decimal places. Each figure describes
the mapped community boundary. The source's survey date is unspecified, so
the attached year records retrieval. Published values already stored take
precedence. Preview with `npx tsx scripts/enrich-locality-land-areas.mts` and
apply by setting `SEED_ADMIN_EMAIL` and adding `--apply`.
