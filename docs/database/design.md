# Qaryati database design

Status: the initial seven entities are implemented in `src/prisma/contract.prisma`. The baseline migration was applied to local PostgreSQL and full schema verification passed on 2026-10-14. Supporting entities remain proposed. See `setup.md` for commands and remaining application rules.

## Approach

Use PostgreSQL with Prisma for persistence. Keep village information in related records rather than one large description. Implement the first slice with Governorate, Village, VillageName, User, Source, PopulationRecord and AuditLog; add the supporting entities afterwards.

The diagram shows relationships. The tables below define the initial fields. All primary keys are integer identities. Domain records include createdAt and updatedAt timestamps in UTC.

```mermaid
erDiagram
    Governorate ||--o{ Village : contains
    Village ||--o{ VillageName : has
    Village ||--o{ PopulationRecord : has
    Source ||--o{ PopulationRecord : supports
    Village ||--o{ HistoricalEvent : has
    Source ||--o{ HistoricalEvent : supports
    Village ||--o{ Landmark : has
    Source o|--o{ Landmark : supports
    Village ||--o{ HeritageItem : has
    Source o|--o{ HeritageItem : supports
    Village ||--o{ EconomicActivity : has
    Village ||--o{ Facility : has
    Village ||--o{ VillageRelation : origin
    Village ||--o{ VillageRelation : destination
    User ||--o{ AuditLog : performs
    User o|--o{ PopulationRecord : verifies
    User o|--o{ HistoricalEvent : verifies
    Source o|--o{ Village : supports_overview
```

## Initial entities

| Entity | Fields and purpose |
| --- | --- |
| Governorate | id, nameAr (unique), nameEn (optional). Administrative reference data. |
| Village | id, governorateId, nameAr, nameEn?, namingOrigin?, localAuthority?, latitude?, longitude?, locationDescription?, elevationMeters?, landAreaKm2?, historicalOverview?, overviewSourceId?, version, deletedAt?. |
| VillageName | id, villageId, name, language?, kind (alternative, transliteration, former, historical). |
| User | id, email (unique, normalized), passwordHash, displayName, role (ADMIN, EDITOR, REVIEWER), isActive. |
| Source | id, title, publisher?, url?, publicationYear?, accessedAt?, referenceText?. Store bibliographic information even when no URL exists. |
| PopulationRecord | id, villageId, sourceId, population, referenceYear, notes?, status (DRAFT, VERIFIED), verifiedById?, verifiedAt?, version, deletedAt?. |
| AuditLog | id, actorId, action, entityType, entityId, before?, after?, requestId?, createdAt. Append-only history; entityType/entityId identify records across tables and are not a generic foreign key. |

Question marks mean nullable fields. AuditLog has no updatedAt because existing entries must not be edited.

## Supporting entities

| Entity | Fields and purpose |
| --- | --- |
| HistoricalEvent | id, villageId, sourceId, title, description, year?, datePrecision (UNKNOWN, YEAR), status, verifiedById?, verifiedAt?, version, deletedAt?. Avoid invented exact dates for approximate historical events. |
| Landmark | id, villageId, sourceId?, name, type, description?, latitude?, longitude?. |
| HeritageItem | id, villageId, sourceId?, name, category (craft, food, tradition, agricultural practice, other), description. |
| EconomicActivity | id, villageId, name, category (crop, craft, industry, other), description?. |
| Facility | id, villageId, name, type (school, clinic, library, community center, park, sports, other), description?, latitude?, longitude?. |
| VillageRelation | id, villageId, relatedVillageId, relationType (nearby). Store a nearby-village pair once with villageId < relatedVillageId. Nearby cities not modeled as villages can be described in locationDescription initially. |

## Validation and consistency

- A village requires an Arabic name and governorate. Names alone are not globally unique; villages in different locations can share a name.
- Coordinates must be supplied together; latitude is between -90 and 90 and longitude between -180 and 180. Land area, if supplied, must be positive.
- Population is a nonnegative integer. referenceYear is a positive integer no later than the current year for the historical-record scope. Every population record requires a source.
- Active population records are unique by village, referenceYear and source. Different sources may report different values for the same year: keep both, identify the source and show their verification state. Reject duplicate records from the same source with a conflict response.
- Historical events require a source. A historical overview requires overviewSourceId when populated. If naming-origin information lacks a reliable source, leave it absent until a citation model for that information is added.
- HistoricalEvent.year is required when datePrecision is YEAR and absent when it is UNKNOWN. A year can be negative for BCE, but zero is invalid.
- Village names must be unique by village, name and kind. Nearby relationships cannot reference the same village twice.
- PopulationRecord and HistoricalEvent verification requires verifiedById and verifiedAt together. Editing content or its source resets verification to DRAFT and clears those fields.
- Updates to versioned records require the client's expected version; stale writes return a conflict instead of overwriting another person's changes.
- Save each important create, update, verify or removal operation and its audit entry in one database transaction. Audit snapshots exclude password hashes, credentials and tokens.
- Use soft deletion for villages, population records and historical events. Default queries exclude removed records. Reject writes to children of a removed village. Retain referenced sources and deactivate users instead of deleting identities needed by audit records.
- Enforce foreign keys, suitable CHECK constraints and unique constraints in database migrations as well as request validation. Use partial unique indexes for active population records and active village names if name deletion is later introduced.

## Proposed permissions

These roles are a team design choice, not roles prescribed by the assignment.

| Action | Public | EDITOR | REVIEWER | ADMIN |
| --- | --- | --- | --- | --- |
| Read village information and source metadata | Yes | Yes | Yes | Yes |
| Create or edit village information | No | Yes | Yes | Yes |
| Verify population or historical records | No | No | Yes | Yes |
| Remove domain records | No | No | No | Yes |
| Manage users and roles; read audit history | No | No | No | Yes |

An authenticated editor may see draft records for review; public endpoints expose verified population and historical records only. Verification does not prove a source is factually correct: it records an accountable review. Historical overviews remain sourced narrative; verification initially applies to events and population records.

## Indexes and query plan

- Index Village(governorateId, nameAr, id) for filtered lists with stable ordering. Review other sort indexes against actual query plans.
- Index VillageName(villageId) and other child villageId foreign keys for detail queries.
- Index PopulationRecord(villageId, referenceYear, id) for population history; add a partial unique index on (villageId, referenceYear, sourceId) WHERE deletedAt IS NULL.
- Index HistoricalEvent(villageId, year, id) for timelines.
- Index AuditLog(entityType, entityId, createdAt) for change history.
- Use parameterized raw SQL for a selected population-history summary, alongside ORM CRUD. Define the summary as statistics across source records; do not add conflicting counts into a purported village total.
- Measure search/list queries before deciding whether substring-search indexes or caching are necessary. Record a read scenario and an authenticated write scenario with k6, then document an evidence-based optimization.

## Next implementation milestone

1. Implement the initial schema and migrations, including constraints.
2. Add a managed database provider to the NestJS module and verify database connectivity.
3. Implement authentication and the proposed permissions.
4. Deliver village CRUD and list/search at /api/v1/villages with validation, pagination and consistent errors.
5. Add sourced population history, verification, transactional audit logging and tests for conflicts and permissions.

External geocoding, the remaining supporting entities, Docker application packaging and full API documentation follow this first milestone.
