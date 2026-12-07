# ADR 002: Versioned village writes with transactional row locks and audit history

Status: accepted for the village milestone.

## Context

Village records are edited by multiple contributors. A stale form must not silently replace newer data. Village identity and aliases must remain consistent with the audit history, and removal must not erase provenance or dependent records.

## Decision

Clients send the version they read on update/removal. Within one database transaction the service uses a parameterized `SELECT id FROM public.Village WHERE id = ... FOR UPDATE`, reads the current record and compares versions. A mismatch returns 409; success updates fields/aliases, increments the version and writes before/after audit snapshots before commit. The lock is scoped to one village and released on transaction completion.

Use logical removal (deletedAt) rather than cascading physical deletion. All public village reads filter it out, and writers reject removed records. Existing children remain stored. Full replacement of the editable identity/location/alias slice uses PUT and explicit documented null/empty behavior. Narrative/source workflows are not implicitly modified.

## Alternatives and trade-offs

Last-write-wins is simple but can silently lose contributor work. Checking a version before a transaction still allows races. An atomic compare-and-swap update is another valid approach, but a row lock also gives a stable pre-update snapshot for aliases and audit metadata. It introduces serialization under contention, so measure write latency in the mandatory performance scenarios before changing the strategy. No lock spans a network call or user interaction.

An audit write failure rolls back the change, preventing unaudited partial updates. Soft removal retains data but means future child APIs must consistently reject parents with deletedAt; restore/retention policies remain to be implemented. Alias replacement simplifies a small bounded collection (max 30) at the cost of new alias IDs on replacement; the public contract makes that explicit.

Evidence: real PostgreSQL tests confirm concurrent same-version writes yield one success/one 409, failed audit operations roll back create/update/remove, and logically removed villages retain rows/aliases while public endpoints return 404.
