# ADR 005: Constrained relational knowledge collections

Status: accepted, 2026-10-28.

Extension on the same date: economy and facilities use the same constrained relational pattern. Economy accepts economic activity categories without coordinates/year; facilities accept facility categories and optional paired coordinates. The reviewed migration widens two CHECK constraints and preserves all prior collection rules. Both require sources and follow the same review/version/audit lifecycle. Proposed EconomicActivity/Facility tables are superseded by these kinds.

History, landmarks and heritage share a village, cited source, title, description, review state, version, logical removal and audit workflow. Instead of the three proposed tables, use one relational KnowledgeRecord table with a constrained kind and collection-specific fields. Village/source/reviewer foreign keys remain explicit; content is not an unstructured JSON document.

Database CHECK constraints enforce history year precision, landmark category/coordinate fields, and heritage categories. The API rejects fields from another collection. Every record needs a source, including landmarks/heritage for which the earlier sketch allowed optional citations. History with an unknown date leaves year absent; known years support BCE without inventing an exact calendar date.

Use the population review rules: drafts are private to contributors, reviewer/admin approval makes them public, edits reset review, and admin removal retains data. Lock the parent village before every mutation and write its audit atomically. Records are scoped by village and collection; changing kind through PUT is not permitted.

This reduces duplicated review and audit code, while adding nullable columns and collection constraints to maintain. The earlier three-table design is superseded for these collections; specialized relationships can use new tables later if domain complexity warrants them. Multiple source accounts are preserved; title text is not a deduplication identity. Independent-person review and automatic truth/conflict resolution remain outside this decision.
