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
