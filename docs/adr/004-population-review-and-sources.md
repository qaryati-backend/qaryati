# ADR 004: Sourced population claims and explicit review

Status: accepted, 2026-10-28.

Population figures can disagree across sources and represent different reference years. The API must not silently replace one publication's claim with another or present unreviewed input as checked information.

Keep one active record per village/year/source, allowing separate claims from different sources. New or edited records are DRAFT; public reads include only VERIFIED records. REVIEWER/ADMIN can verify, EDITOR can contribute, and ADMIN can logically remove. Expected versions prevent lost updates. Sources created through the general API remain immutable so editing a citation cannot silently invalidate reviewed records.

Each mutation locks the parent village before checking child identity/version and writes the audit in the same transaction. This reuses village-removal locking and protects against writes after removal and simultaneous duplicate inserts. The partial unique database index is retained. Locking the parent serializes unrelated population changes in one village; measure this contention in the later mandatory k6 work before changing the strategy.

Review does not automatically resolve a disagreement or prove a source correct. Reviewers must inspect the citation; independent-person approval is currently not required. Preserve provenance and show multiple claims rather than inventing a merged figure. No live external provider or population data import is implied by these endpoints.
