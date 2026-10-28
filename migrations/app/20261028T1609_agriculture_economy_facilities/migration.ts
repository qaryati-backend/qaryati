#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/50a0ac6a274a22655b34865b07be2abdf765a50e495d2384d64cc57af2758af9/contract';
import startContract from '../../snapshots/50a0ac6a274a22655b34865b07be2abdf765a50e495d2384d64cc57af2758af9/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/8daf9c04f506c0c1572f45c7d9f361ac074a9298450eb28f97eb21fb646dfa9f/contract';
import endContract from '../../snapshots/8daf9c04f506c0c1572f45c7d9f361ac074a9298450eb28f97eb21fb646dfa9f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'KnowledgeRecord',
        constraint: 'knowledge_identity_valid_eac94dd1',
      }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'KnowledgeRecord',
        constraint: 'knowledge_kind_fields_valid_5fffce9b',
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'KnowledgeRecord',
        constraint: 'knowledge_identity_valid_47027801',
        expression:
          "kind IN ('history', 'landmarks', 'heritage', 'economy', 'facilities') AND length(btrim(title)) > 0 AND length(btrim(description)) > 0",
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'KnowledgeRecord',
        constraint: 'knowledge_kind_fields_valid_c6512dc6',
        expression: `(kind = 'history' AND "datePrecision" IS NOT NULL AND category IS NULL AND latitude IS NULL AND longitude IS NULL AND (("datePrecision" = 'UNKNOWN' AND year IS NULL) OR ("datePrecision" = 'YEAR' AND year IS NOT NULL AND year <> 0))) OR (kind = 'landmarks' AND year IS NULL AND "datePrecision" IS NULL AND category IS NOT NULL AND category IN ('RELIGIOUS', 'ARCHAEOLOGICAL', 'HISTORIC_BUILDING', 'NATURAL', 'OTHER')) OR (kind = 'heritage' AND year IS NULL AND "datePrecision" IS NULL AND latitude IS NULL AND longitude IS NULL AND category IS NOT NULL AND category IN ('CRAFT', 'FOOD', 'TRADITION', 'AGRICULTURAL_PRACTICE', 'OTHER')) OR (kind = 'economy' AND year IS NULL AND "datePrecision" IS NULL AND latitude IS NULL AND longitude IS NULL AND category IS NOT NULL AND category IN ('CROP', 'LIVESTOCK', 'CRAFT', 'INDUSTRY', 'TRADE', 'SERVICE', 'OTHER')) OR (kind = 'facilities' AND year IS NULL AND "datePrecision" IS NULL AND category IS NOT NULL AND category IN ('SCHOOL', 'CLINIC', 'LIBRARY', 'COMMUNITY_CENTER', 'PARK', 'SPORTS', 'OTHER'))`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
