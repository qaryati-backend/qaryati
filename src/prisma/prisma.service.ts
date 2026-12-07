import {
  Injectable,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { db } from './db';

@Injectable()
export class PrismaService implements OnModuleInit, OnApplicationShutdown {
  readonly client = db;

  async onModuleInit() {
    await this.client.orm.public.User.limit(1).all();
  }

  async onApplicationShutdown() {
    await this.client.close();
  }
}
