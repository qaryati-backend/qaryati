# Governorates API

Base path: `/api/v1/governorates`.

| Method and path | Access | Behavior |
| --- | --- | --- |
| GET `/` | Public | Search, sort and paginate governorates. |
| GET `/:id` | Public | Retrieve one governorate or return 404. Invalid/out-of-range IDs return 400. |
| POST `/` | ADMIN | Create a governorate and its audit entry in one transaction. Returns 201. |

## Create

```json
{ "nameAr": "نابلس", "nameEn": "Nablus" }
```

The Arabic name is required, must contain Arabic characters, and is limited to 100 characters. The English name is optional, also limited to 100 characters. Names are normalized to Unicode NFC, trimmed, and repeated whitespace is collapsed. An omitted/empty English name is stored as null. Unknown fields and incorrect value types return 400.

Normalized Arabic names are unique. Duplicate requests, including concurrent requests, return 409. Different English transliterations are not used as the identity key. Normalization does not strip Arabic diacritics or merge different Arabic letters.

Creation records the authenticated actor and the saved names in AuditLog. If the audit write fails, the governorate creation rolls back. The API does not currently support renaming or deletion; village relationships will use the stable governorate ID.

## List

Example: `GET /api/v1/governorates?q=Nab&page=1&limit=20&sort=nameEn&order=asc`.

| Parameter | Default | Validation |
| --- | --- | --- |
| q | absent | Literal substring search across Arabic and English names, case-insensitive; max 100 characters. `%` and `_` are searched literally. |
| page | 1 | Integer, 1-10000. |
| limit | 20 | Integer, 1-100. |
| sort | nameEn | nameEn or nameAr. |
| order | asc | asc or desc. |

```json
{
  "data": [{ "id": 1, "nameAr": "نابلس", "nameEn": "Nablus", "createdAt": "...", "updatedAt": "..." }],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

Names sort using the database collation, with null English names last and ID as the stable tie-breaker. Counts and rows are separate reads and can briefly differ if another administrator inserts between them. Empty results return `data: []`, total 0 and totalPages 0.

The existing structured error model and global request limits apply. No additional schema migration is needed: Governorate already exists in the initial migration. Administrators can add records manually; operators can also import the versioned PCBS names-only snapshot using the [reference import](../database/governorate-reference.md). Import provenance is stored in audit snapshots.

## Frontend

Open `http://localhost:3000/#governorates`. Anyone can browse/search; administrators see **Add governorate**. Arabic-name inputs use right-to-left direction within the English interface. Save failures stay in the dialog; successful saves refresh the directory. Governorate data is fetched from PostgreSQL through the API, not stored as browser-only examples.
