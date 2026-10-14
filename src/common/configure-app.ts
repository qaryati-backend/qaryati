import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { HttpErrorFilter } from './http-error.filter';
import { join } from 'node:path';

export function configureApp(app: INestApplication) {
  const adapter = app.getHttpAdapter();
  if (!adapter.useStaticAssets) {
    throw new Error('The frontend requires a static-assets HTTP adapter');
  }
  adapter.useStaticAssets(join(process.cwd(), 'public'));
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new HttpErrorFilter());
  app.enableShutdownHooks();
}
