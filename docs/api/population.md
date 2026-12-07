# Sources and population history

Implemented 2026-10-28 using the existing Source and PopulationRecord tables. No migration, reset, fabricated population values or production population import is part of this milestone.

All routes use `/api/v1`, the existing error envelope and strict DTO validation. Pagination uses `page=1&limit=20` by default; limit is 1–100 and page 1–10000. Lists return `{data, meta:{page,limit,total,totalPages}}`.

| Method and route | Access | Behavior |
| --- | --- | --- |
| GET `/sources` | Public | Sources ordered by descending ID. |
| POST `/sources` | EDITOR, REVIEWER, ADMIN | Creates an immutable bibliographic source and audit entry atomically; 201. |
| GET `/villages/:villageId/population` | Public | Only active VERIFIED records of an active village, newest reference year first, then ID. Includes source metadata; omits reviewer user ID. |
| GET `/villages/:villageId/population/manage` | EDITOR, REVIEWER, ADMIN | Active DRAFT and VERIFIED records, same pagination. |
| POST `/villages/:villageId/population` | EDITOR, REVIEWER, ADMIN | Creates a DRAFT and audit entry; 201. |
| PUT `/villages/:villageId/population/:id` | EDITOR, REVIEWER, ADMIN | Replaces editable fields with expected version; always resets to DRAFT and clears reviewer/time; 200. |
| POST `/villages/:villageId/population/:id/verify` | REVIEWER, ADMIN | Requires `{ "version": 1 }`; marks VERIFIED with reviewer/time, increments version and audits VERIFY; 201. |
| DELETE `/villages/:villageId/population/:id` | ADMIN | Requires `{ "version": 1 }`; marks removed, increments version and audits REMOVE; 200. The row and history remain stored. |

## Source body

```json
{
  "title": "Title of a checked publication",
  "publisher": "Publishing organization",
  "url": "https://example.org/publication",
  "publicationYear": 2020,
  "referenceText": "Table and page reference"
}
```

Only title is universally required, but at least one of URL or a nonblank bibliographic reference is required. Title is trimmed, 1–300 characters; publisher 1–200, referenceText 1–3000, URL at most 2000 and explicitly HTTP/HTTPS. Optional publicationYear is a positive integer no later than the current UTC year. A URL is stored as a citation and never fetched by this API. Creating a source does not authenticate its claims. Sources cannot be edited/deleted through these endpoints: a replacement source gets a new identity so previously reviewed claims keep their evidence.

## Population create/replace body

```json
{
  "sourceId": 1,
  "population": 1234,
  "referenceYear": 2017,
  "notes": "Optional explanation or table/page reference"
}
```

This example is synthetic, not a factual population claim. PUT also requires `version`. Population is an integer 0–2147483647; year is positive and cannot be in the future. Source must exist. Notes are optional/null or 1–2000 characters. The client cannot set status, reviewer identity, verification time or removal fields. IDs are positive int32; version 1–2147483646. Missing versions/invalid data return 400; absent/removed villages or records and mismatched village/record paths return 404; missing login 401, inadequate role 403.

## Conflicts, visibility and consistency

- The same active village/year/source combination returns 409. Different sources for the same year coexist, even when their counts differ: no winner is automatically chosen and no average is invented.
- Public reads hide drafts and logically removed records. The management route requires current database-backed roles. Reviewer IDs are excluded from population responses; the audit retains accountability.
- Source and population changes have transactional audit snapshots. Parameterized SQL locks the parent village row for every population mutation, serializing duplicate creation and version checks with other population changes and village removal. The database partial unique index remains a second safeguard.
- A stale expected version returns 409. Verification of an already verified current version returns 409. Editing reviewed content/source always withdraws public visibility until reapproved.
- A reviewer may approve their own record; independent-person review is not enforced. Roles distinguish editor and reviewer permissions. Database-level append-only audit privileges and a general audit-reading API remain separate pending work.

## English UI

Open any village and use Population history. Signed-in contributors can add/edit a draft and create a source from the source chooser. Reviewers/admins get an explicit approval confirmation with source link and year/count; admins can confirm removal. Visitors see reviewed records and source links only. Login/logout refreshes the population scope; pending responses from an old session are discarded. Changing records after approval clears review. No production population figures were seeded by the UI tests.

## Verification

The separate PostgreSQL integration suite covers required sources, input/unknown-field rejection, draft visibility, roles, duplicate identity, conflicting sources, stale/concurrent writes, audit rollback and retained removals. Headless Edge with synthetic test records covers source creation, draft save, approval, independent guest visibility, editing resets review, escaped notes, mobile layout and clearing drafts on logout. Test fixtures and temporary servers are cleaned up.
## PCBS 2017 census import

After loading the PCBS locality references, run
`npx tsx scripts/import-population-2017.mts` to preview. Set
`SEED_ADMIN_EMAIL` to an active administrator and append `--apply` to import.
The [PCBS census point layer](https://services8.arcgis.com/x3OYmfTujNHGdoex/ArcGIS/rest/services/Localities_Point_Pop2017/FeatureServer/0)
is matched by locality code and normalized Arabic name. Each draft carries
the census year and source, and the audit retains source evidence. Existing
claims from that source are preserved, including removed claims. Differences
are reported for review. Records appear publicly after approval.

After reviewing the import report and source, an administrator can run
`npx tsx scripts/verify-population-2017.mts` with `SEED_ADMIN_EMAIL` set.
The command uses the regular approval service and selects unchanged drafts
identified by their census import audit evidence. Re-running it skips records
that are already approved.
