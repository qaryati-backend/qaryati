# Governorate reference import

## Sources and scope

This names-only snapshot uses the Palestinian Central Bureau of Statistics (PCBS):

- [Arabic governorate categories, Agricultural Census 2021](https://microdata.pcbs.gov.ps/PCBS-Metadata-ar-v5.2/index.php/catalog/715/variable/F3/V152?name=M1).
- [English governorate categories, Establishment Census 2017](https://microdata.pcbs.gov.ps/PCBS-Metadata-en-v5.2/index.php/catalog/661/variable/F1/V2?name=Gov).

Checked on 2026-10-28. The versioned snapshot is `src/governorates/governorates.reference.ts`; it contains 16 governorate names with the PCBS category codes (01, 05, 10, ..., 75). These codes are provenance, not database IDs. Historical survey counts are **not** population counts and are not imported. The snapshot does not assert historical boundaries or real-time administrative changes.

The canonical names follow those tables; English spelling differences and selected Arabic variants are explicit matching aliases. Alias matching is conservative and is not an authoritative gazetteer. Existing matching records are reported and preserved, including missing or different English translations. Ambiguous multiple matches require manual review; they are never merged or deleted automatically. Complete coverage should be reviewed if the report contains ambiguity or preservation warnings.

## Commands

Start Docker PostgreSQL, apply migrations and create an administrator first. From the inner project directory:

```powershell
# Preview only: no database rows or audit entries are written.
npm run db:seed:governorates
# Explicitly add missing reference records.
npm run db:seed:governorates -- --apply
```

When exactly one active administrator exists, it is selected as the audit actor. If there are multiple active administrators, set `SEED_ADMIN_EMAIL` to the intended administrator's email. An inactive or non-admin selection is rejected. This is an operator command requiring database access, not a public HTTP route or a substitute for HTTP authentication. No administrator password is requested or stored by this command.

## Consistency and audit

- Every run uses a PostgreSQL advisory transaction lock to serialize reference imports.
- All new rows and their audit entries are committed together; failures roll the transaction back.
- Existing rows are never updated, merged, removed, or assigned new IDs.
- The canonical Arabic names remain protected by the existing database unique constraint. An ordinary create racing an import can abort the import cleanly; rerun after reviewing the result rather than applying destructive changes.
- Repeat successful imports add no rows and no duplicate audit entries.
- Each new row's audit snapshot contains the actor, dataset version, PCBS category code, publisher, source URLs, check date and operator-import mode.
- The command's report lists added/planned entries and preserved IDs/reasons. No name conflicts are silently overwritten.

This snapshot import supports the project's data-quality/provenance requirements. It **does not satisfy** the required external API integration: a runtime provider abstraction with timeout/failure behavior, rate-limit handling and a justified retry/cache policy still needs implementation.

## Validation

The integration suite uses a separate PostgreSQL database and checks preview non-mutation, preservation of aliases/manual translations, idempotency, concurrent import serialization, active-admin selection, source-bearing audit snapshots and regression coverage for existing auth/governorate APIs. See `docs/project-status.md` for the complete requirement audit and current limitations.
