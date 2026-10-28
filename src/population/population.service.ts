import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { db } from '../prisma/db';
import { PageDto, PopulationDto, SourceDto } from './population.dto';

type Reader = { orm: typeof db.orm };
@Injectable()
export class PopulationService {
  constructor(private readonly prisma: PrismaService) {}

  private async village(reader: Reader, id: number) {
    if (!(await reader.orm.public.Village.first({ id, deletedAt: null })))
      throw new NotFoundException('Village not found');
  }

  async sources(query: PageDto) {
    const rows = this.prisma.client.orm.public.Source;
    const total = Number(
      (await rows.aggregate((a) => ({ total: a.count() }))).total,
    );
    return {
      data: await rows
        .orderBy((r) => r.id.desc())
        .limit(query.limit)
        .offset((query.page - 1) * query.limit)
        .all(),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async createSource(dto: SourceDto, actorId: number) {
    if (!dto.url && !dto.referenceText?.trim())
      throw new BadRequestException(
        'Provide a source URL or bibliographic reference',
      );
    return this.prisma.client.transaction(async (tx) => {
      const after = await tx.orm.public.Source.create({
        title: dto.title,
        publisher: dto.publisher?.trim() || null,
        url: dto.url || null,
        publicationYear: dto.publicationYear ?? null,
        referenceText: dto.referenceText?.trim() || null,
      });
      await tx.orm.public.AuditLog.create({
        actorId,
        action: 'CREATE',
        entityType: 'Source',
        entityId: after.id,
        after,
      });
      return after;
    });
  }

  async list(villageId: number, query: PageDto, drafts = false) {
    const reader = this.prisma.client;
    await this.village(reader, villageId);
    let rows = reader.orm.public.PopulationRecord.where({
      villageId,
      deletedAt: null,
    });
    if (!drafts) rows = rows.where({ status: 'VERIFIED' });
    const total = Number(
      (await rows.aggregate((a) => ({ total: a.count() }))).total,
    );
    const records = await rows
      .orderBy([(r) => r.referenceYear.desc(), (r) => r.id.asc()])
      .limit(query.limit)
      .offset((query.page - 1) * query.limit)
      .all();
    const sources = records.length
      ? await reader.orm.public.Source.where((r) =>
          r.id.in(records.map((record) => record.sourceId)),
        ).all()
      : [];
    return {
      data: records.map(({ verifiedById: _actor, ...record }) => ({
        ...record,
        source: sources.find((source) => source.id === record.sourceId),
      })),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async write(
    villageId: number,
    actorId: number,
    dto?: PopulationDto,
    id?: number,
    version?: number,
    operation: 'CREATE' | 'UPDATE' | 'VERIFY' | 'REMOVE' = 'CREATE',
  ) {
    const client = this.prisma.client;
    return client.transaction(async (tx) => {
      // Same parent lock as village removal: children cannot be added to a removed village.
      await tx.execute(
        client.raw
          .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${villageId} FOR UPDATE`
          .affectedCount()
          .build(),
      );
      await this.village(tx, villageId);
      const before = id
        ? await tx.orm.public.PopulationRecord.first({
            id,
            villageId,
            deletedAt: null,
          })
        : null;
      if (id && !before)
        throw new NotFoundException('Population record not found');
      if (before && before.version !== version)
        throw new ConflictException(
          'This population record changed. Reload before saving.',
        );
      if (dto) {
        if (dto.referenceYear > new Date().getUTCFullYear())
          throw new BadRequestException(
            'Future reference years are not allowed',
          );
        if (!(await tx.orm.public.Source.first({ id: dto.sourceId })))
          throw new BadRequestException('Choose an existing source');
        const duplicate = await tx.orm.public.PopulationRecord.first({
          villageId,
          sourceId: dto.sourceId,
          referenceYear: dto.referenceYear,
          deletedAt: null,
        });
        if (duplicate && duplicate.id !== id)
          throw new ConflictException(
            'This source already has an active record for this village and year',
          );
      }
      if (operation === 'VERIFY' && before?.status === 'VERIFIED')
        throw new ConflictException('Record is already verified');
      const fields = dto
        ? {
            sourceId: dto.sourceId,
            population: dto.population,
            referenceYear: dto.referenceYear,
            notes: dto.notes?.trim() || null,
            status: 'DRAFT' as const,
            verifiedById: null,
            verifiedAt: null,
          }
        : {};
      const changes =
        operation === 'VERIFY'
          ? {
              status: 'VERIFIED' as const,
              verifiedById: actorId,
              verifiedAt: new Date().toISOString(),
            }
          : operation === 'REMOVE'
            ? { deletedAt: new Date().toISOString() }
            : fields;
      let after;
      if (!before) {
        if (!dto) throw new BadRequestException('Population data required');
        after = await tx.orm.public.PopulationRecord.create({
          villageId,
          sourceId: dto.sourceId,
          population: dto.population,
          referenceYear: dto.referenceYear,
          notes: dto.notes?.trim() || null,
        });
      } else {
        await tx.orm.public.PopulationRecord.where({ id: before.id }).updateAll(
          { ...changes, version: before.version + 1 },
        );
        after = await tx.orm.public.PopulationRecord.first({ id: before.id });
      }
      if (!after) throw new NotFoundException('Population record not found');
      await tx.orm.public.AuditLog.create({
        actorId,
        action: operation,
        entityType: 'PopulationRecord',
        entityId: after.id,
        ...(before ? { before } : {}),
        after,
      });
      // Explicitly omit reviewer identity from the HTTP result.
      const { verifiedById: _actor, ...result } = after;
      return result;
    });
  }
}
