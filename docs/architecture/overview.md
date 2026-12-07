# Architecture overview

```mermaid
flowchart LR
    Browser[English workspace / public assets] --> API[Versioned REST /api/v1]
    API --> Guards[Throttling + JWT + current-role guards]
    Guards --> Validation[DTO validation + normalization]
    Validation --> Auth[Auth controller / service]
    Validation --> Governorates[Governorates controller / service]
    Validation --> Villages[Villages controller / service]
    Validation --> Population[Population / sources controller and service]
    Validation --> Knowledge[History / landmarks / heritage / economy / facilities]
    Auth --> DB[Managed Prisma client]
    Governorates --> DB
    Villages --> DB
    Population --> DB
    Knowledge --> DB
    DB --> Postgres[(PostgreSQL)]
    Villages --> Lock[Parameterized row-lock SQL]
    Population --> Lock
    Knowledge --> Lock
    Lock --> Postgres
    Operator[Local operator recovery / reference import] --> DB
```

The shared application setup provides API versioning, request validation, structured error responses, static assets and shutdown handling. A Nest-managed singleton database client checks connectivity on startup and closes on shutdown. Business/application rules live in services, not in HTTP controllers or frontend role checks.

Auth owns credential verification, token creation and current role/active-state lookup. Governorates owns administrative reference resources. Villages owns identity/location, aliases, versioned writes and logical removal. Each audited write is committed with the relevant AuditLog entry in the same transaction. Public GET endpoints are explicitly public; other endpoints are protected by default.

The UI holds access tokens in memory, sends Bearer authorization and displays only actual returned data. It escapes server-provided values. UI affordances are supplementary; server guards enforce permission boundaries. Test accounts/data are isolated from application data.

Population owns immutable bibliographic source creation and sourced population claims. Knowledge owns three typed, sourced collections. Both keep drafts behind role-protected management routes, expose reviewed records publicly, reset review on edits and serialize changes with village removal through a shared parent-row lock. See [schema design](../database/design.md), [population review ADR](../adr/004-population-review-and-sources.md) and [knowledge ADR](../adr/005-sourced-knowledge-collections.md). The required external API provider and application Docker packaging remain pending; PostgreSQL alone currently runs in Compose.
