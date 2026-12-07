# Locality data: review before import

Update 2026-10-28: this original extraction preview remains unreviewed. A separate official-code reconciliation has since produced and imported 360 source-matched records; 64 rural candidates remain held. See [completed import](locality-import.md). Do not apply the raw candidate names below.

## What was actually prepared

- Downloaded the official [PCBS PHC 2017: Main Indicators by Locality Type](https://www.pcbs.gov.ps/Downloads/book2498.pdf), publication 2498, dated 2019-12-30.
- Examined its locality tables on PDF pages 34-64. Source definitions are Urban=1, Rural=2, Camp=3; see [PCBS type metadata](https://microdata.pcbs.gov.ps/PCBS-Metadata-en-v5.2/index.php/catalog/663/variable/V3).
- Generated a **review-only** candidate snapshot at `data/pcbs-localities-2017.preview.json`. The manifest records the source URL, file SHA-256, reference year, PDF page per row and explicit review reasons. It preserves source codes as six-digit strings (including leading zeros), not local database IDs.
- Extracted 589 candidate rows across all 16 governorate codes: 424 rural, 136 urban and 29 camp rows. These are **extraction results**, not an assertion of exhaustive national coverage or current village counts. Completeness still requires reconciliation with the report and a reliable bilingual locality list.
- Every row is UNREVIEWED and ineligible for import. No application data, account or schema was changed.

## Why the preview is not an automatic village import

Rural is a dated statistical/administrative category, not a universal definition of a village. Do not automatically claim every rural locality is a current village, or that places classified urban have no village heritage. Keep the 2017 classification and its source distinct from today's administrative status.

Arabic PDF text uses visual glyph order and diacritics. Candidate reconstruction can introduce incorrect internal spacing, truncate names or lose characters. English table-cell extraction can also require visual review. Candidate names are clearly marked rather than silently treated as verified names. The preview is not imported by the existing governorate seed or the public village API.

The [PCBS locality list on Palestine Open Data Portal](https://www.opendata.ps/dataset/standards/resource/a9fa1ace-29d7-4c27-8a29-93544180e001) advertises bilingual names, governorates and locality codes. Its published dictionary does not include a dedicated locality-type column. Direct retrieval failed certificate verification in this session. TLS checks were not disabled. A verified copy of that list, or another reliable bilingual source, can supply names joined to this preview by source code; do not guess Arabic names from English transliterations or infer locality type from names.

## View the preparation

```powershell
cd C:\Users\User\Desktop\Qaryati\qaryati
npm run data:preview:localities
```

This command is offline and read-only. It checks uniqueness, classifications, review flags and summary consistency before displaying counts. It does not load `.env`, connect to PostgreSQL or have an apply mode.

To reproduce extraction, use Python with pdfplumber and a securely downloaded copy of the exact report:

```text
python scripts/preview_pcbs_localities.py --pdf <local-report.pdf> --output <preview.json>
python -m unittest discover -s test -p test_locality_preview.py -v
```

The downloaded source used locally is `.tmp/localities/pcbs-locality-types-2017.pdf` and is ignored by Git. Do not mistake a later PDF revision for the same source; compare its SHA-256 and revalidate layout first. The adapter is specific to this publication's table layout, not a generic PDF parser.

## Next steps before a database import

1. Verify names against reliable bilingual source data and visually review discrepancies. Reconcile extraction coverage; keep urban/camp/ambiguous records in an explicit exclusion/review report.
2. Join localities to the existing governorates by verified source codes and explicit mappings, not guessed row IDs.
3. Add durable source-code-to-village identity/mapping with uniqueness and a migration, so repeated runs cannot duplicate imported records. Do not use village name alone as the identity key.
4. Implement a dry-run/import command requiring an active administrator/operator, with transactional source-bearing audit entries. Preserve manual records and report ambiguous matches; do not overwrite or resurrect soft-deleted villages.
5. Test idempotency, concurrent runs, conflicts, invalid source data, provenance and rollback on an isolated database before importing reviewed records.

Coordinates and historical/population figures are not extracted or invented in this step. The required robust external API integration remains a separate runtime feature, with a replaceable provider, timeouts/failure handling, justified retries, limits and useful caching.
