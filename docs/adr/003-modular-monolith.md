# ADR 003: A NestJS modular monolith with explicit application transactions

Status: accepted for the current project scope.

## Context

The project needs cohesive boundaries for authentication, administrative geography, village knowledge, auditability and future external integrations. The team must be able to develop and test complete backend workflows with one relational database and a manageable deployment model.

## Decision

Use one NestJS application with separate Auth, Governorates and Villages modules plus a shared managed Prisma module. Controllers expose versioned resource APIs and delegate to services. DTOs validate and normalize inputs at the request boundary. Guards enforce authentication/roles before controller execution. Services own cohesive domain/application rules and transaction boundaries; Prisma owns typed relational access, with focused parameterized SQL where database concurrency requires it.

Serve the optional buildless frontend from the same application to keep the local workflow simple and avoid cross-origin configuration. Do not add a second service, distributed transaction or frontend build stack solely for presentation. Future external providers must be behind a replaceable interface and must not hold database locks during provider calls.

## Alternatives and trade-offs

Microservices would add network failure modes, distributed consistency and deployment overhead before the current domain requires them. A separate repository abstraction for every table would introduce pass-through layers without isolating meaningful behavior; introduce one when a genuine substitution/testability boundary appears. The current services do depend on Prisma for persistence, so this is a pragmatic modular monolith rather than a claim of infrastructure-independent domain entities.

Global shared guards and error conventions provide consistency; global database access requires deliberate discipline so modules do not bypass another module's domain invariants. Current code writes only its own domain resources plus audit entries, with cross-module governorate lookups treated as reference validation. Multi-instance deployment, distributed throttling and external-provider isolation still require follow-up work.

Keep architecture decisions proportional to measured needs. Caching and indexing changes beyond existing indexes must be justified by query plans/load tests; mandatory performance analysis is still pending.
