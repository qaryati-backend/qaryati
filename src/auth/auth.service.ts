import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto, LoginDto } from './auth.dto';
import { credentialVersion, hashPassword, verifyPassword } from './password';

@Injectable()
export class AuthService {
  // An absent account still incurs the password derivation cost.
  private readonly dummyHash = hashPassword(
    'unused-account-timing-placeholder',
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.client.orm.public.User.where({
      email: dto.email,
    }).first();
    const valid = await verifyPassword(
      dto.password,
      user?.passwordHash ?? (await this.dummyHash),
    );
    if (!user || !user.isActive || !valid)
      throw new UnauthorizedException('Invalid email or password');
    return {
      accessToken: await this.jwt.signAsync({
        sub: String(user.id),
        credentialVersion: credentialVersion(user.passwordHash),
      }),
      tokenType: 'Bearer',
      expiresIn: 900,
    };
  }

  async findActiveUser(id: number, version: string) {
    const user = await this.prisma.client.orm.public.User.first({ id });
    if (!user?.isActive || credentialVersion(user.passwordHash) !== version)
      throw new UnauthorizedException('Invalid access token');
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    };
  }

  async createUser(dto: CreateUserDto, actorId: number) {
    const passwordHash = await hashPassword(dto.password);
    try {
      return await this.prisma.client.transaction(async (tx) => {
        const user = await tx.orm.public.User.create({
          email: dto.email,
          passwordHash,
          displayName: dto.displayName,
          role: dto.role,
        });
        const result = {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          role: user.role,
        };
        await tx.orm.public.AuditLog.create({
          actorId,
          action: 'CREATE',
          entityType: 'User',
          entityId: user.id,
          after: result,
        });
        return result;
      });
    } catch (error) {
      // The unique constraint handles concurrent account creation too.
      if (
        await this.prisma.client.orm.public.User.where({
          email: dto.email,
        }).first()
      ) {
        throw new ConflictException('Email already exists');
      }
      throw error;
    }
  }
}
