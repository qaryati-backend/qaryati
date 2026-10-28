# History, landmarks and heritage

Implemented 2026-10-28. Base route `/api/v1/villages/:villageId/knowledge/:kind`; kinds are `history`, `landmarks`, `heritage`, `economy` and `facilities`. These are relational, sourced KnowledgeRecord rows with constrained collection-specific fields. This page describes the original three; see [economy/facilities](economy-facilities.md) for the extension and current constraints. No real factual records were automatically seeded.

| Method / suffix | Access | Behavior |
| --- | --- | --- |
| GET `/` | Public | Only active VERIFIED records for an active village; ascending ID, paginated. |
| GET `/manage` | EDITOR, REVIEWER, ADMIN | Includes active drafts and reviewed records. |
| POST `/` | EDITOR, REVIEWER, ADMIN | Creates sourced DRAFT and audit entry; 201. |
| PUT `/:id` | EDITOR, REVIEWER, ADMIN | Replaces editable content; requires current version; resets to DRAFT and clears reviewer/time; 200. |
| POST `/:id/verify` | REVIEWER, ADMIN | `{ "version": 1 }`; records reviewer/time and VERIFY audit, increments version; 201. |
| DELETE `/:id` | ADMIN | `{ "version": 1 }`; logical removal, version increment and REMOVE audit; 200. |

IDs must be positive int32 values. Record identity is scoped to both village and collection, so mismatched paths return 404. Source must exist. Every operation uses existing JWT/current-role checks, DTO validation and error envelopes. Only reviewed records are public; reviewer IDs are omitted from population/knowledge responses. Independent-person approval is not enforced.

Lists accept only `page` (1–10000, default 1) and `limit` (1–100, default 20), returning `{data,meta:{page,limit,total,totalPages}}`. Each item includes source metadata. Invalid collection/input is 400; absent login 401; disallowed role 403; missing/removed records or villages 404; stale version or repeated current-version approval 409. A `status=DRAFT` query does not expose drafts and is rejected as unknown.

## Bodies

Every create/PUT requires trimmed `title` (1–250), trimmed `description` (1–12000), and integer `sourceId`. PUT also requires `version` (1–2147483646). Dates, categories and coordinates depend on collection. Examples below are synthetic schema demonstrations, not actual claims.

History:

```json
{
  "title": "A sourced historical event",
  "description": "An account supported by the cited publication.",
  "sourceId": 1,
  "datePrecision": "YEAR",
  "year": 1900
}
```

Use YEAR with a nonzero int32 historical year no later than the current UTC year. Negative years denote BCE. Use UNKNOWN with no year when the source does not establish one; omission of datePrecision defaults to UNKNOWN. Year zero, future years and guessed precision are rejected. History cannot carry category or coordinates.

Landmark:

```json
{
  "title": "A sourced landmark",
  "description": "Description supported by the cited reference.",
  "sourceId": 1,
  "category": "ARCHAEOLOGICAL",
  "latitude": 32.2,
  "longitude": 35.3
}
```

Allowed landmark categories: RELIGIOUS, ARCHAEOLOGICAL, HISTORIC_BUILDING, NATURAL, OTHER. Coordinates are optional but must be supplied as a pair with finite latitude [-90,90] and longitude [-180,180]. No year/datePrecision is accepted for landmarks.

Heritage:

```json
{
  "title": "A sourced tradition",
  "description": "A source-backed account of a local practice.",
  "sourceId": 1,
  "category": "TRADITION"
}
```

Heritage categories: CRAFT, FOOD, TRADITION, AGRICULTURAL_PRACTICE, OTHER. Coordinates, year and datePrecision are not applicable. Null optional fields mean absent, not known facts. Client-assigned review status/actor/time and other unknown fields are rejected.

## Persistence, audit and conflicts

Migration `20261028T1554_village_knowledge` has eight additive operations: one KnowledgeRecord table, indexes and foreign keys. CHECK constraints enforce kind, nonempty text, applicable fields, paired valid coordinates and consistent review/version state, including rejecting null history datePrecision. Source and village foreign keys restrict deletion.

All mutations lock the parent village with parameterized SQL before reading record identity/version, and commit data and AuditLog together. Removed village writes are rejected. Simultaneous edits with one version yield one success and one 409. Logical deletion retains source/content/history. Titles are not unique identities; separate source-backed accounts can coexist and are not automatically merged. Review is a human workflow, not proof of source truth. A summary/naming-origin API and automatically reconciled factual content are outside this milestone.

## English UI and verification

Every village detail shows Historical events, Landmarks and Heritage & traditions. Contributors create/edit drafts with existing sources or create a citation through the shared source form. Review confirmation shows full content, source and year/category/coordinates. Admin removal has a confirmation. Each collection has reload and pagination; visitors see approved content only. Session changes discard stale private responses. Text is escaped, preserving lines, and citation links allow HTTP/HTTPS with safe new-tab attributes.

Verified: 106 new HTTP cases on separate PostgreSQL, all three create/review/edit/remove workflows, invalid dates/categories/coordinates, wrong village/kind, current-version conflicts/concurrency, DB null-precision rejection, and deliberately failing audit creation for CREATE/UPDATE/VERIFY/REMOVE with full rollback. Existing auth/governorate/village/population/import scenarios still pass. Headless Edge with synthetic fixtures checks guest visibility, all three review cycles, BCE display, coordinate-pair feedback, escaped content, removal cancellation/confirmation/retention, mobile form and logout draft hiding. Temporary apps/browsers and fixtures are cleaned up.
