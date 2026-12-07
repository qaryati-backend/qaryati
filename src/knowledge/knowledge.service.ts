import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PageDto } from '../population/population.dto';
import { KnowledgeDto, KnowledgeParams } from './knowledge.dto';
type Kind = KnowledgeParams['kind'];
const categories = {
  landmarks: [
    'RELIGIOUS',
    'ARCHAEOLOGICAL',
    'HISTORIC_BUILDING',
    'NATURAL',
    'OTHER',
  ],
  heritage: ['CRAFT', 'FOOD', 'TRADITION', 'AGRICULTURAL_PRACTICE', 'OTHER'],
  economy: [
    'CROP',
    'LIVESTOCK',
    'CRAFT',
    'INDUSTRY',
    'TRADE',
    'SERVICE',
    'OTHER',
  ],
  facilities: [
    'SCHOOL',
    'CLINIC',
    'LIBRARY',
    'COMMUNITY_CENTER',
    'PARK',
    'SPORTS',
    'OTHER',
  ],
};
@Injectable()
export class KnowledgeService {
  constructor(private readonly prisma: PrismaService) {}
  private fields(kind: Kind, dto: KnowledgeDto) {
    if (kind === 'history') {
      if (dto.category != null || dto.latitude != null || dto.longitude != null)
        throw new BadRequestException(
          'History does not accept category or coordinates',
        );
      const precision = dto.datePrecision ?? 'UNKNOWN';
      if (
        precision === 'YEAR'
          ? dto.year == null ||
            dto.year === 0 ||
            dto.year > new Date().getUTCFullYear()
          : dto.year != null
      )
        throw new BadRequestException(
          'Use a nonzero historical year with YEAR precision, or omit year with UNKNOWN precision. Negative years denote BCE.',
        );
      return {
        title: dto.title,
        description: dto.description,
        sourceId: dto.sourceId,
        category: null,
        year: dto.year ?? null,
        datePrecision: precision,
        latitude: null,
        longitude: null,
      };
    }
    if (!dto.category || !categories[kind].includes(dto.category))
      throw new BadRequestException(
        'Choose a valid category for this collection',
      );
    if (dto.year != null || dto.datePrecision != null)
      throw new BadRequestException(
        'Year and date precision are only supported for history',
      );
    if (
      kind !== 'landmarks' &&
      kind !== 'facilities' &&
      (dto.latitude != null || dto.longitude != null)
    )
      throw new BadRequestException(
        'This collection does not accept coordinates',
      );
    if ((dto.latitude == null) !== (dto.longitude == null))
      throw new BadRequestException(
        'Provide both latitude and longitude, or neither',
      );
    return {
      title: dto.title,
      description: dto.description,
      sourceId: dto.sourceId,
      category: dto.category,
      year: null,
      datePrecision: null,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
    };
  }
  async list(villageId: number, kind: Kind, query: PageDto, drafts = false) {
    const client = this.prisma.client;
    if (
      !(await client.orm.public.Village.first({
        id: villageId,
        deletedAt: null,
      }))
    )
      throw new NotFoundException('Village not found');
    return this.listRecords([villageId], kind, query, drafts);
  }

  async catalog(kind: Kind, query: PageDto) {
    const villages = await this.prisma.client.orm.public.Village.where({
      deletedAt: null,
    })
      .select('id', 'nameAr', 'nameEn')
      .all();
    const byId = new Map(villages.map((village) => [village.id, village]));
    const result = await this.listRecords([...byId.keys()], kind, query, false);
    return {
      ...result,
      data: result.data.map((record) => ({
        ...record,
        village: byId.get(record.villageId),
      })),
    };
  }

  private async listRecords(
    villageIds: number[],
    kind: Kind,
    query: PageDto,
    drafts: boolean,
  ) {
    if (!villageIds.length)
      return {
        data: [],
        meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
      };
    const client = this.prisma.client;
    let records = client.orm.public.KnowledgeRecord.where({
      kind,
      deletedAt: null,
    }).where((record) => record.villageId.in(villageIds));
    if (!drafts) records = records.where({ status: 'VERIFIED' });
    const total = Number(
      (await records.aggregate((a) => ({ total: a.count() }))).total,
    );
    const rows = await records
      .orderBy((r) => r.id.asc())
      .limit(query.limit)
      .offset((query.page - 1) * query.limit)
      .all();
    const sources = rows.length
      ? await client.orm.public.Source.where((r) =>
          r.id.in(rows.map((row) => row.sourceId)),
        ).all()
      : [];
    return {
      data: rows.map(({ verifiedById: _actor, ...row }) => ({
        ...row,
        source: sources.find((source) => source.id === row.sourceId),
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
    kind: Kind,
    actorId: number,
    dto?: KnowledgeDto,
    id?: number,
    version?: number,
    operation: 'CREATE' | 'UPDATE' | 'VERIFY' | 'REMOVE' = 'CREATE',
  ) {
    const fields = dto ? this.fields(kind, dto) : undefined;
    const client = this.prisma.client;
    return client.transaction(async (tx) => {
      await tx.execute(
        client.raw
          .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${villageId} FOR UPDATE`
          .affectedCount()
          .build(),
      );
      if (
        !(await tx.orm.public.Village.first({ id: villageId, deletedAt: null }))
      )
        throw new NotFoundException('Village not found');
      const before = id
        ? await tx.orm.public.KnowledgeRecord.first({
            id,
            villageId,
            kind,
            deletedAt: null,
          })
        : null;
      if (id && !before)
        throw new NotFoundException('Knowledge record not found');
      if (before && before.version !== version)
        throw new ConflictException(
          'This knowledge record changed. Reload before saving.',
        );
      if (
        fields &&
        !(await tx.orm.public.Source.first({ id: fields.sourceId }))
      )
        throw new BadRequestException('Choose an existing source');
      if (operation === 'VERIFY' && before?.status === 'VERIFIED')
        throw new ConflictException('Record is already verified');
      let after;
      if (!before) {
        if (!fields)
          throw new BadRequestException('Knowledge content required');
        after = await tx.orm.public.KnowledgeRecord.create({
          villageId,
          kind,
          ...fields,
        });
      } else {
        const changes =
          operation === 'VERIFY'
            ? {
                status: 'VERIFIED' as const,
                verifiedById: actorId,
                verifiedAt: new Date().toISOString(),
              }
            : operation === 'REMOVE'
              ? { deletedAt: new Date().toISOString() }
              : {
                  ...fields,
                  status: 'DRAFT' as const,
                  verifiedById: null,
                  verifiedAt: null,
                };
        await tx.orm.public.KnowledgeRecord.where({ id: before.id }).updateAll({
          ...changes,
          version: before.version + 1,
        });
        after = await tx.orm.public.KnowledgeRecord.first({ id: before.id });
      }
      if (!after) throw new NotFoundException('Knowledge record not found');
      await tx.orm.public.AuditLog.create({
        actorId,
        action: operation,
        entityType: 'KnowledgeRecord',
        entityId: after.id,
        ...(before ? { before } : {}),
        after,
      });
      const { verifiedById: _actor, ...result } = after;
      return result;
    });
  }
}
