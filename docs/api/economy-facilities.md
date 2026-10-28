# Agriculture, economy and facilities

Implemented 2026-10-28 as two additional constrained KnowledgeRecord kinds. Sources are mandatory; drafts, review, role checks, versions, transaction/audit rules, pagination, soft removal and public visibility follow the [knowledge API](knowledge.md).

Base routes:

- `/api/v1/villages/:villageId/knowledge/economy`
- `/api/v1/villages/:villageId/knowledge/facilities`

For either route: GET lists reviewed active records publicly; GET `/manage` requires EDITOR/REVIEWER/ADMIN and includes drafts. POST creates a DRAFT (201); PUT `/:id` replaces editable content with expected version (200); POST `/:id/verify` requires REVIEWER/ADMIN and a version (201); DELETE `/:id` requires ADMIN and version (200). Both mutation and audit commit together. Editing withdraws approval. The same title may describe distinct source-backed accounts; no automatic merging or factual trust inference occurs.

## Economy body

```json
{
  "title": "An agricultural activity described in a reference",
  "description": "Source-backed account of a crop or local activity.",
  "sourceId": 1,
  "category": "CROP"
}
```

This is a synthetic schema example. Categories: CROP, LIVESTOCK, CRAFT, INDUSTRY, TRADE, SERVICE, OTHER. Heritage CRAFT describes a cultural practice; economy CRAFT describes its economic activity. These are separate collection identities. Economy rejects coordinates and historical year/datePrecision fields. Do not infer present-day crops, output or employment figures from these categories.

## Facility body

```json
{
  "title": "A facility named in a checked reference",
  "description": "Source-backed description of the facility.",
  "sourceId": 1,
  "category": "SCHOOL",
  "latitude": 32.2,
  "longitude": 35.3
}
```

Categories: SCHOOL, CLINIC, LIBRARY, COMMUNITY_CENTER, PARK, SPORTS, OTHER. Coordinates can both be absent/null or both supplied, finite and in geographic range. Facilities reject year/datePrecision. Records document a cited claim; a reviewed row does not assert current opening hours, availability or operating status.

Both bodies require trimmed title (1–250), trimmed description (1–12000), and an existing source ID. PUT additionally requires `version`. IDs, pagination, unknown fields and errors follow the knowledge API. Category mismatches return 400, cross-village/collection IDs 404, stale versions 409; drafts remain absent from public GETs. No factual economy/facility records were seeded by this operation.

## Schema and preservation

Migration `20261028T1609_agriculture_economy_facilities` replaces only two CHECK constraints with wider valid-kind/category expressions. The migration planner labels the two DROP CONSTRAINT steps destructive; reviewed SQL drops no tables/columns/rows and retains all previous kind rules, coordinate checks, review checks, indexes and foreign keys. It then adds the replacement constraints. The ORM contract/declarations were regenerated. Application migration checks compare all pre-existing KnowledgeRecord contents and village/source counts before and after.

## UI and checks

Village detail adds Agriculture & economy and Facilities panels. Both support draft creation, source selection/creation, editing, review and removal confirmation, pagination and reload. Facility forms provide optional paired coordinates; economy forms omit coordinates. Saving/reloading one collection fetches that collection only; initial page loads and session changes refresh all collections without increasing the existing rate limits. Browser responses remain scoped to village/session, and logout clears draft content.

The integration suite covers five collections with 173 HTTP checks (67 more than the earlier three-collection suite), plus concurrent writes and deliberately failing audit writes for all mutation types. Existing auth/governorate/village/population/import scenarios remain passing. Headless Edge with synthetic test data covers all five create/review/edit cycles, independent guest visibility, coordinate-pair feedback, escaped text, retained removal, mobile form and logout privacy. Real factual data, external provider, nearby relations, application Docker image, k6 measurements and final delivery work remain separate requirements.
