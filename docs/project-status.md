# Project requirements audit

Review date: 2026-12-08. Basis: the supplied course specification, `Qaryati  - 2026 Fall.pdf`. Dated entries document the state recorded at each milestone.

## Submission verification (2026-12-08)

- Build, lint, five Jest tests, eight Python locality tests and 321 PostgreSQL
  HTTP checks passed. The OpenAPI 3.0 contract passes specification validation.
- The administrator-only `GET /api/v1/audit` endpoint and Change history page
  show paginated audit metadata. PostgreSQL tests cover authentication, role
  enforcement, invalid pagination and response fields. Edge verified the page
  after a real village change on an isolated database.
- The directory includes 360 villages with coordinates, location descriptions,
  authorities, elevations and reviewed 2017 population records. Of the elevation
  values, 359 are labeled terrain estimates. Land area is documented for 160
  villages and sourced narratives and naming origins for eleven. The remaining
  factual gaps are marked in the coverage reports.
- A separate Docker Compose project applied all migrations and seed batches.
  After the follow-up imports, public endpoints returned 336 landmarks, eight
  historical events, seven heritage records, 334 economy records and 482 facilities.
- Team review, GitHub publication and Apidog import are external delivery steps.
  See [deployment](deployment.md), the [authority coverage report](database/local-authority-coverage.md)
  and the [OpenAPI contract](api/openapi.yaml).

## Delivery preparation (2026-11-28)

- Compose builds and starts the NestJS API and PostgreSQL with a gated migration
  job. Verified fresh migrations, schema compatibility, baseline administrator
  provisioning, and import of 16 governorates and 360 PCBS rural localities.
  See [deployment](deployment.md).
- Public proximity uses stored coordinates and stable great-circle distance.
  The separate Open-Meteo elevation endpoint has a replaceable adapter and
  reports its source. A live lookup returned HTTP 200. The provider tests
  exercise deduplication, cached zero, invalid responses and failure cooldown.
- Sourced village overviews and name origins use the existing source relation,
  version checks and audit transaction. Editors can add a cited narrative and
  normal identity/location edits preserve it. See [villages API](api/villages.md).
- k6 measured search and authenticated create. Reusing inserted rows in the
  create transaction improved run-average latency and throughput, while p95
  varied. See the [measurement report](performance.md).
- The [OpenAPI contract](api/openapi.yaml) covers the versioned REST operations
  and can be imported into Apidog. User-facing API guides document domain
  constraints and examples.
- PostgreSQL integration passed 304 HTTP checks and the locality-import and
  concurrency/rollback scenarios. Build, lint and five unit tests passed.

Remaining for submission: team review and PR workflow, confirmation of the
accepted API documentation tool, factual curation beyond the current PCBS
snapshot, and alternative-name search. Integration evidence covers villages
with coordinates; the imported PCBS names-only records still need vetted
coordinates to use the geographic lookups.

## Fresh deployment verification (2026-12-07)

A clean Docker Compose project started with an empty PostgreSQL volume.
The documented bootstrap, migration and data import sequence reproduced
360 villages with coordinates and location descriptions and one approved
2017 census record for each village. Public catalog smoke checks returned
329 landmarks, 8 historical events, 5 heritage records, 334 economy records
and 482 school records. The UI entry point responded and the account endpoint
required authentication. See [deployment](deployment.md).

Latest local build, lint and all five unit tests passed. The OpenAPI document
parsed with 29 operations and all component references resolved. Import into
Apidog remains to be checked with the account used for delivery. The submission
branch is `develop`; moving changes to `main` requires the team's PR decision.

The coverage reports record the current gaps by village: [geography](database/village-geography-review.md),
[landmarks](database/landmark-coverage.md), [heritage, economy and schools](database/knowledge-collection-coverage.md),
and [names and historical events](database/name-history-coverage.md).

Village search now matches documented spelling variants and historical names.
The original k6 search results describe the earlier current-name-only query.

The dependency lock now resolves `cross-spawn` to 7.1.2, `body-parser` to
2.4.0 and `qs` to 6.17.1. The post-update `npm audit --omit=dev` reports
zero critical findings, 17 high and five moderate. Remaining findings
include Prisma CLI dependencies and Multer, which the current application
does not use for upload routes. The audit's Prisma remediation proposes a
major downgrade. The project uses Prisma 8 contracts and migrations, so
that change needs its own compatibility verification.

## This operation: sourced governorate reference data

| Check | Evidence / acceptance condition |
| --- | --- |
| Relational DB and ORM | Existing Governorate/AuditLog tables, Prisma reads/writes; no schema reset or migration needed. |
| Reliable origin | Names-only PCBS snapshot with source URLs, category codes and check date; see database/governorate-reference.md. |
| Defined permissions | Operator-controlled DB command requires an active ADMIN actor. HTTP creation remains ADMIN-only. |
| Auditable changes | Every inserted governorate has an actor/timestamp and source-bearing AuditLog entry in the same transaction. |
| Conflicting/incomplete information | Preserve existing spellings and missing translations, report their IDs; do not overwrite or merge. |
| Consistency | Advisory lock, unique constraint, all-or-nothing transaction, repeat-run idempotency. |
| Required external API | Still pending. Importing a checked static snapshot is not robust runtime API integration. |

## Whole-project coverage

### Agriculture, economy and facilities milestone (2026-10-28)

Added economy and facilities collections to the existing relational KnowledgeRecord model and review workflow. Economy supports crops/livestock/crafts/industry/trade/services; facilities support schools/clinics/libraries/community centers/parks/sports. Each record requires a source. Facilities allow optional paired coordinates; economy forbids coordinates, and both forbid historical year/precision fields. Versioned contributor writes, reviewer/admin approval, admin soft removal, reviewed-only public reads and transactional audits are implemented in the English village panels.

Migration `20261028T1609_agriculture_economy_facilities` widens two CHECK constraints without changing rows/tables/columns; previous kind rules and all foreign keys/indexes remain. Test/application migration integrity and schema verification are checked, with a before/after comparison of application knowledge contents and village/source counts. No factual records are seeded.

Evidence: knowledge integration now has 173 HTTP checks (67 additional) plus concurrency and all-action audit rollback, for 292 HTTP cases across domains. Synthetic isolated Edge QA passes all five create/review/edit cycles, source-backed guest visibility, coordinate validation, escaped text, mobile form and logout draft privacy. Collection mutations/reload fetch only the affected collection. See [API and limits](api/economy-facilities.md). Content curation, nearby relations, external API integration, combined Docker startup, mandatory performance report and delivery/process work remain pending.

### History, landmarks and heritage milestone (2026-10-28)

Implemented all three collections as constrained relational KnowledgeRecord rows with required sources, explicit historical date precision/BCE support, typed landmark/heritage categories and optional paired landmark coordinates. Versioned contributor writes, reviewer/admin approval, admin logical removal and same-transaction audits follow population review rules. Public reads hide drafts/removals; cross-village/collection IDs return 404. Edits withdraw approval. No historical content or coordinates were fabricated/imported.

Reviewed and applied the eight-operation additive migration `20261028T1554_village_knowledge` to the test and application databases; schema verification passed. Existing village and source data remain intact. The English village UI includes all three create/edit/review/remove workflows, citations, pagination/reload and session-scoped data.

Evidence: 106 additional HTTP checks plus concurrent stale-write protection and injected audit-failure rollback for all four actions, in addition to the prior 119 HTTP cases and import scenarios. Real isolated Edge QA passed all three workflows, independent guest visibility, BCE dates, coordinate feedback, escaped text, removal confirmation/retention, mobile form and logout draft hiding. See [API](api/knowledge.md) and [ADR 005](adr/005-sourced-knowledge-collections.md). Real source-backed content still needs curation; naming-origin/overview, economy/facility domains, external integration and delivery/performance requirements remain pending.

### Sources and population review milestone (2026-10-28)

Implemented public paginated source listing, contributor source creation, and population create/replace/verify/soft-remove APIs using the existing schema. Every figure requires an existing source and reference year; no future years, negative/fractional counts or client-assigned review status are accepted. New/edited claims are DRAFT; only REVIEWER/ADMIN approve and only VERIFIED active records are public. Different sources for the same year coexist; active duplicates from one source return 409. Reviewer identity remains in audit but is omitted from population HTTP results.

Source/claim mutations and audit writes share transactions. Parent village locking serializes mutation with village removal, duplicate insertion and version checks. Existing database constraints remain in place. No migration or production population seed was performed. Source records are immutable through the API to avoid silently changing reviewed evidence. Independent-person approval and automated source trust decisions are not implemented.

The English village detail page now supports source creation, population drafts, approval and removal confirmations, links to citations, public-only reviewed records and session-aware refresh. Synthetic real-browser QA covers the full draft/approve/edit cycle with a separate guest, escaped notes, mobile form and logout draft clearing. Population integration adds 38 HTTP checks plus concurrent duplicate/update checks and deliberate audit-failure rollback, in addition to the prior 81 HTTP checks and import scenarios. See [API/validation/limits](api/population.md) and [ADR 004](adr/004-population-review-and-sources.md).

### Source-matched rural-locality import

Completed a code-based join of official Arabic HTML names, full English names from the PCBS 2017 locality guide, and the 2017 locality-type report. Imported 360 source-matched rural-locality records; 64 rural candidates are still held and 165 urban/camp candidates excluded. This is a dated, non-exhaustive reference scope, not a current national village inventory. No guessed names, coordinates or population figures were inserted.

Added/verified an additive VillageReference migration on test and application databases, with unique provider/code identity, source reference, classification year, actor/timestamp and evidence. Dry-run planned zero records after the successful import and recognized 360 linked identities. Existing manual matches are held; edits and logical removals of linked records are preserved. Source creation, village/reference creation and audit changes are atomic. Public village details and the frontend now show source codes, year/type and official source links.

Checks passed: existing 81 HTTP checks, isolated import validation/concurrency/uniqueness/preservation tests, deliberate database audit-failure rollback, live read-only API/browser coverage and source-link/mobile checks. The live API reported 360 active records. Build/lint, migration integrity and schema verification passed. See `database/locality-import.md` for sources/reproduction/limits. The runtime external API integration remains **pending**; this offline curated-data import does not replace it.

### Locality-source preparation (review only)

Prepared a source-hashed candidate preview from official PCBS publication 2498, reference year 2017. The extraction yields 589 candidate rows across 16 governorate codes: 424 rural, 136 urban, 29 camp. These are provisional extraction counts, not verified current village totals or exhaustive coverage. All rows remain unreviewed/ineligible for import because PDF-derived bilingual names and coverage need reconciliation. The offline preview command has no DB connection or apply mode; no village records or schema were changed.

Data-quality/provenance checks: source URL/hash/year/page retained; no guessed current status, translations, coordinates or population counts; unknown types and duplicate codes fail; rural candidates are not automatically approved. Four focused parser tests passed, and the Node preview validates the generated snapshot's codes/type/review/summary consistency. See `database/locality-import-preview.md` for observed source-access limitations and the identity/mapping/audit tests required before an actual import. This does not satisfy the runtime external API requirement.

### Village milestone

Implemented public village listing/details, Arabic/English current-name search, governorate filters, stable sorting/pagination, identity/location and typed alternative-name storage, role-protected creation/replacement, and administrator-only logical removal. PUT/DELETE require the current version and lock the row transactionally; stale writes return 409. Audited changes and alias replacements roll back together on failure. There is no automatic globally unique name rule, fabricated village dataset or unsourced narrative write path.

Evidence: build/lint and both unit suites passed; 42 village HTTP checks plus 39 auth/governorate/recovery HTTP checks passed on isolated PostgreSQL. Concurrent same-version writes yielded one success/one conflict; audit failures rolled back create/update/remove; deleted records and their aliases remained stored while public reads hid them. A real browser/test-database pass covered end-to-end UI creation, conflict recovery, edit, search/filter, removal confirmation, mobile layout and sign-out. Three ADRs and an architecture diagram now document implemented decisions. No schema reset or migration was needed for this milestone.

Remaining: alternative-name search, sourced naming origin/historical narratives, population/source APIs, remaining supporting collections, external provider, application Docker image, mandatory load-test/optimization report, agreed API documentation tool and completion of the Git/PR workflow. No claim is made that the entire course project is finished.

### Administrator recovery operation

Added a local, hidden-input administrator password reset command. The account remains intact; password hashes and audit updates share a transaction. Old access tokens are invalidated through a credential fingerprint checked against the current hash. Operator recovery requires database access, rejects inactive/non-admin/missing targets, and does not record plaintext passwords or hashes in audit snapshots. There is no public password-reset endpoint.

The integration suite checks the recovery CLI against a synthetic administrator on the separate test database, rejects the old password/token, accepts the new password/token, preserves identity/role and inspects the audit for secrets. Actual user recovery still requires the user to enter a new password locally; no production password was changed automatically. This covers the operation's security, validation, transaction and audit requirements; other project gaps below remain pending.

Verification: build/lint passed, 2 unit suites passed, and 39 HTTP checks plus recovery/reference-import assertions passed against the isolated test database. The PowerShell recovery helper passed syntax parsing. No database migration or application-data deletion was needed.

### Verification evidence for this operation

- `npm run build`: passed.
- `npm run lint`: passed.
- `npm test -- --runInBand`: 2 suites / 2 tests passed.
- Real isolated PostgreSQL integration: 37 HTTP checks passed, plus reference-import preview, authorization, idempotency, concurrency, preservation and provenance assertions.
- Live project import: added 16 canonical reference rows; preserved the pre-existing unrelated record. Follow-up preview planned zero additions and reported all 16 reference entries already present.
- Live public API: HTTP 200; all 16 canonical names present; 17 total records including the pre-existing row. No existing row was removed or renamed.
- `npm run db:verify`: marker and schema match contract.
- `git diff --check`: passed. Work is on `feature/governorate-reference-data`; a commit/PR is not claimed by these checks.

No frontend code changed in this operation; live API coverage confirms data availability to the existing governorate view. Full browser QA was not repeated for this data import.

| Requirement area | Current status | Remaining work |
| --- | --- | --- |
| Village identity, names and administrative affiliation | Governorate/village APIs/UI, sourced naming origins and 360 rural localities with durable provenance | Alternative-name search, factual naming-origin curation and review of remaining candidates. |
| Geography and relationships | Location, nearby villages, sourced elevation estimates | Curate vetted coordinates and additional geographic relationships. |
| Population history with year/source/validation | Schema, APIs, review workflow, public-read rules and English village UI | Populate checked real data; larger source reconciliation/coverage. |
| History, heritage, landmarks | Sourced village overviews, reviewed collections and English village UI, audit/version/permission tests | Curate and reconcile factual content. |
| Agriculture, economy and facilities | Constrained relational collections, reviewed APIs/UI, roles/audit/versioning and tests | Curate source-backed factual content and verify its coverage/currentness. |
| Data sources and conflict strategy | Source API, population/knowledge review, separate source claims and locality provenance | Curated coverage and broader conflict-resolution decisions. |
| Versioned REST, validation and errors | Auth/governorate routes under /api/v1 with DTO validation and error model | Apply conventions to remaining resources. |
| Search, sorting and pagination | Implemented/tested for governorates and villages | Alternative-name search and remaining relevant domain lists. |
| Authentication and authorization | Login, short-lived JWT, live-role checks, admin account provisioning | More domain permissions; further security configuration review and documentation. |
| Auditable changes and transactions | Account/governorate creation, reference import, account recovery, village create/update/remove | Remaining child-domain changes/verification; audit-reading API and append-only privilege enforcement. |
| ORM plus selected native/raw SQL | Prisma operations, advisory-lock SQL and parameterized village-row lock with concurrency tests/ADR | Mandatory performance measurement and broader data-query optimization evidence. |
| Docker application + infrastructure startup | App, gated migrations and PostgreSQL through Compose | Hosted environment configuration if needed. |
| External API integration | Open-Meteo elevation with replacement boundary, timeout, cache and throttling | Shared quota/cache if deployed with multiple replicas. |
| Unit/integration testing | Existing password/unit tests and real PostgreSQL auth/governorate/reference-import integration | Domain tests and CI/test-data workflow as implementation grows. |
| API-Dog or agreed equivalent documentation | Importable OpenAPI definition and Markdown API guides | Confirm documentation workflow with course team. |
| Mandatory load tests and optimization | k6 read/write measurements and before/after create optimization | Tail-latency investigation under a sustained workload. |
| Architecture/schema/decisions | ERD/design, architecture diagram and 5 ADRs; project README and API/security docs | Keep diagrams/ADRs current; complete deployment and performance documentation. |
| Git process | Repository exists; prior work committed | Consistent feature branches, focused commits, PR context and traceable contributions from each member; not inferred from a working local build. |
| Frontend | Optional English workspace, auth/account/governorate interactions | Connect remaining collections as APIs are completed. UI is outside mandatory backend scope. |

## Procedure after each future operation

1. Identify the exact specification requirement and affected modules before changing them.
2. Check permission boundaries, validation, provenance, conflicts and transaction/audit behavior relevant to that operation.
3. Run build/lint and meaningful targeted tests; use an isolated database for integration writes.
4. Update this audit and applicable API/ADR/deployment documentation with actual evidence and remaining gaps.
5. Report what passed and any blocker plainly; do not mark unimplemented requirements complete.

Next milestone: team review and curated factual content with vetted coordinates.
