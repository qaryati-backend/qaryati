import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { or } from '@prisma/orm-postgres/orm-client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGovernorateDto, ListGovernoratesDto } from './governorates.dto';

@Injectable()
export class GovernoratesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListGovernoratesDto) {
    let records = this.prisma.client.orm.public.Governorate;
    if (query.q) {
      // Escape LIKE metacharacters: user searches are literal substrings.
      const pattern = `%${query.q.replace(/[\\%_]/g, '\\$&')}%`;
      records = records.where((row) =>
        or(row.nameAr.ilike(pattern), row.nameEn.ilike(pattern)),
      );
    }
    const totals = await records.aggregate((aggregate) => ({
      total: aggregate.count(),
    }));
    const data = await records
      .orderBy([
        (row) =>
          query.order === 'asc'
            ? row[query.sort].asc({ nulls: 'last' })
            : row[query.sort].desc({ nulls: 'last' }),
        (row) => row.id.asc(),
      ])
      .limit(query.limit)
      .offset((query.page - 1) * query.limit)
      .all();
    const total = Number(totals.total);
    return {
      data,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async findOne(id: number) {
    const record = await this.prisma.client.orm.public.Governorate.first({
      id,
    });
    if (!record) throw new NotFoundException('Governorate not found');
    return record;
  }

  async create(dto: CreateGovernorateDto, actorId: number) {
    try {
      return await this.prisma.client.transaction(async (tx) => {
        const record = await tx.orm.public.Governorate.create({
          nameAr: dto.nameAr,
          nameEn: dto.nameEn ?? null,
        });
        await tx.orm.public.AuditLog.create({
          actorId,
          action: 'CREATE',
          entityType: 'Governorate',
          entityId: record.id,
          after: {
            id: record.id,
            nameAr: record.nameAr,
            nameEn: record.nameEn,
          },
        });
        return record;
      });
    } catch (error) {
      if (
        await this.prisma.client.orm.public.Governorate.where({
          nameAr: dto.nameAr,
        }).first()
      ) {
        throw new ConflictException(
          'A governorate with this Arabic name already exists',
        );
      }
      throw error;
    }
  }
}
