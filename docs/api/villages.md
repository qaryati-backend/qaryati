# Villages API

Base path: `/api/v1/villages`. The existing tables are used; no migration or reset is required for this milestone.

The later source-import milestone adds an additive VillageReference table. GET details now also returns `references`: provider, externalCode, sourceType, referenceYear, sourceId, evidence and public source metadata (id/title/url/publisher/publicationYear). Import actor IDs are omitted from this response. See [locality import](../database/locality-import.md) for the 2017 scope and source joins. Ordinary manual records return an empty references array. Source references are not editable through the village PUT body and remain attached after editing/removal.

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| GET | `/` | Public | Paginated active villages, including governorate and aliases. |
| GET | `/:id` | Public | One active village with its governorate and aliases; 404 if absent/removed. |
| POST | `/` | EDITOR, REVIEWER, ADMIN | Create a village, its aliases and audit record atomically; 201. |
| PUT | `/:id` | EDITOR, REVIEWER, ADMIN | Replace the editable identity/location/alias fields, requiring the current version; 200. |
| DELETE | `/:id` | ADMIN | Soft-remove the record, requiring a JSON body `{ "version": 1 }`; 200 `{ "id": 1, "deleted": true }`. |

Bearer authentication is required for writes. Parameter IDs must be positive int32 values. All errors use the existing `{ "error": { "statusCode": 400, "message": "..." } }` envelope; validation may return an array of messages.

## Create and replace schema

```json
{
  "nameAr": "اسم القرية",
  "nameEn": "Village name",
  "governorateId": 1,
  "localAuthority": null,
  "locationDescription": null,
  "latitude": null,
  "longitude": null,
  "elevationMeters": null,
  "landAreaKm2": null,
  "aliases": [
    { "name": "Other spelling", "kind": "TRANSLITERATION", "language": "en" }
  ]
}
```

The example is a schema illustration, not sourced village data. Replace governorateId with an ID from the governorate API.

| Field | Validation |
| --- | --- |
| nameAr | Required string, 1-150 characters after NFC/whitespace normalization; contains Arabic characters. |
| nameEn | Optional/null, max 150 characters; normalized; empty becomes null. |
| governorateId | Required positive int32 **number**, referring to an existing governorate. |
| localAuthority | Optional/null string, max 200 characters. |
| locationDescription | Optional/null string, max 2000 characters. |
| latitude / longitude | Optional/null finite numbers, supplied together or both absent/null; ranges -90..90 / -180..180. |
| elevationMeters | Optional/null finite number; negative values permitted. |
| landAreaKm2 | Optional/null finite number, at least 0.000000001 km². |
| aliases | Optional array (default []), maximum 30 nested validated records. No duplicate normalized (name, kind) pairs. |
| aliases[].name | Required normalized string, 1-150 characters. |
| aliases[].kind | ALTERNATIVE, TRANSLITERATION, FORMER or HISTORICAL. |
| aliases[].language | Optional/null string, 1-35 characters. |
| version | Required on PUT/DELETE; positive integer up to 2147483646. Not accepted on POST. |

Unknown fields, malformed nested aliases, invalid governorates and incomplete coordinate pairs return 400. The server assigns timestamps, deletion state and audit actors. The sourced narrative fields follow the rules below.

PUT replaces this milestone's editable fields: omitted nullable fields become null and omitted aliases become []. It preserves unrelated domain fields and existing children outside aliases. Existing alias rows are replaced in the same transaction and captured in before/after audit snapshots. IDs must not be treated as durable identifiers for individual alias rows through replacement.

Village names are not globally unique, including within a governorate. A name alone cannot prove two locations are the same entity. The administrator/editor must review potentially duplicate real-world records; automatic geographic entity resolution is outside this milestone.

## Listing

`GET /api/v1/villages?q=example&governorateId=1&page=1&limit=20&sort=nameEn&order=asc`

- q: optional literal, case-insensitive substring search on the current Arabic and English names and recorded alternative names, max 100 characters. `%`, `_` and backslash are escaped. Each village appears at most once.
- governorateId: optional positive int32, filters villages by their governorate.
- page: 1-10000, default 1; limit: 1-100, default 20.
- sort: nameAr, nameEn (default), or updatedAt; order: asc (default) or desc. Null names last; ID is the stable tie-breaker.
- Returns `{ "data": [...], "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }`.
- Each item includes the village fields, a governorate object and aliases array. Related records are fetched in batches to avoid per-village lookup queries.
- Count and list are separate reads; concurrent inserts can make them briefly differ. Reads never expose soft-deleted villages.

## Transactions, conflicts and removals

Create/update/remove commits with its audit entry. Invalid audit writes roll back the complete operation, including aliases. Audit snapshots include the actor, entity ID, before/after data and timestamp. No credentials are involved in village data.

Updates and removals run a parameterized native PostgreSQL `SELECT ... FOR UPDATE` on the specific village row, then recheck the client's version inside that transaction. Conflicting stale versions return **409** with instructions to reload, rather than overwriting another writer's change. Successful updates/removals increment the version once. Concurrent requests with the same version produce one success and one conflict.

DELETE sets deletedAt and increments the version; it does not delete the stored row, aliases or other domain children. Public listing/details then hide it, subsequent writes return 404 and an audit REMOVE entry retains context. There is no restore endpoint or permanent deletion UI yet.

## UI and checks

Open `/#villages`. Guests can browse; authenticated editors/reviewers/admins can add/edit. Choose a real governorate from the dropdown, add optional aliases and location fields, and save. Administrators can remove a record only after an explicit confirmation dialog. Stale edit errors retain the form and offer a deliberate close/reload action.

The overview shows the real village count and most recently updated villages. Unimplemented population/source/heritage totals remain unavailable.

Automated validation: 42 real PostgreSQL HTTP checks for villages, concurrent writes, audit rollback and retained soft-deleted children; existing auth/governorate/recovery checks also run. A separate real-browser/test-database pass covers creation, alias persistence, coordinate validation, stale-edit recovery, editing, filters, removal confirmation, mobile layout and sign-out. Synthetic test records are cleaned up; application data is not populated with test villages.

## Geographic lookups

Both lookups are public and use the active village’s stored coordinates. Unknown
or removed villages return `404`. Villages awaiting coordinates return `409`.

| Route | Query | Success response |
| --- | --- | --- |
| `GET /api/v1/villages/{id}/nearby` | `radiusKm` (1–100, default 25), `limit` (1–50, default 10) | `{ villageId, radiusKm, items: [{ id, nameAr, nameEn, distanceKm }] }` |
| `GET /api/v1/villages/{id}/elevation` | None | `{ villageId, latitude, longitude, elevationMeters, source, sourceUrl }` |

Nearby results use great-circle distance in kilometers. They exclude the target,
removed villages and entries without coordinates. Distance, then village ID,
determines order. The calculation reads a projection of active villages in one
query, which suits the current catalog size.

The village detail page uses the nearby route when a visitor selects
**Show nearby villages**. It lists up to ten villages within 25 km and links
to their records. The panel explains when the current village has no recorded
coordinates or when the radius contains no results.

Elevation is an on-demand estimate from [Open-Meteo’s Copernicus DEM GLO-90 endpoint](https://open-meteo.com/en/docs/elevation-api).
The on-demand estimate includes its source and requires no database write.
The village detail page offers **Estimate elevation** when the village has
coordinates and its elevation field is empty. Imported terrain estimates are
stored with a `COPERNICUS_DEM_ELEVATION` reference and labeled as estimated.
The provider adapter has a 2.5-second deadline, a 24-hour cache bounded to 500 entries, shared
in-flight calls for identical points, and one outbound call per ten seconds.
That budget leaves headroom under the provider's published limits for a single
instance. [Open-Meteo terms](https://open-meteo.com/en/terms)

A provider `429` pauses outbound calls for at least one minute and honors a
longer `Retry-After`. Failure or a full
budget returns a structured `503`. A later request can try again after the
cooldown. Automatic retries would extend latency and consume the same quota.
The cache and budget are per process. A multi-replica deployment would need a
shared budget and cache. Village details and browsing remain independent of the
provider.

## Sourced overview and naming origin

POST and PUT accept `historicalOverview` (1–12,000 trimmed characters),
`namingOrigin` (1–2,000 trimmed characters), and `overviewSourceId` (positive
existing source ID) as a single optional group. Supply all three when writing
the group. Use null for either absent text and use three nulls to clear it.
When both texts are present, the citation must support both. Omitting all three
fields during a location or identity edit preserves the stored narrative.
Existing contributor roles, optimistic version checks and transactional audit
apply. These fields are published with village metadata. For separately
reviewed historical claims, use the [history collection](knowledge.md).
Village detail responses include the public `overviewSource` citation.
The village form lets contributors select an existing source and the detail
page displays it next to the overview and naming origin.

### Documented name variants

After importing PCBS locality references, run
`npx tsx scripts/import-village-aliases.mts` to preview. Set
`SEED_ADMIN_EMAIL` to an active administrator and append `--apply` to save
accepted variants. GeoMOLG spellings require a matching locality code and
Arabic name. A different Latin spelling is a transliteration; the documented
former name for Abud is classified separately. The operation preserves
existing names, increments the village version, and records source links and
audit evidence.

See the [name and history coverage report](../database/name-history-coverage.md).
