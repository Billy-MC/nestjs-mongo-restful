import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';
import helmet from 'helmet';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from './app.module';

type AppConfig = {
  app: {
    port: number;
    isProduction: boolean;
    nodeEnv: string;
  };
};

async function bootstrap(): Promise<void> {
  const app: INestApplication = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  const config = app.get<ConfigService<AppConfig>>(ConfigService);
  const logger = new Logger('Bootstrap');

  const appConfig = config.get<AppConfig['app']>('app');

  const port = appConfig?.port ?? 3000;
  const isProduction = appConfig?.isProduction ?? false;
  const nodeEnv = appConfig?.nodeEnv ?? 'development';

  app.use(helmet());
  app.enableCors({ origin: isProduction ? false : '*' });

  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Boilerplate REST API')
      .setDescription('NestJS v11 + MongoDB REST API boilerplate — 2026')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document: OpenAPIObject = SwaggerModule.createDocument(
      app,
      swaggerConfig,
    );

    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });

    logger.log(`Swagger: http://localhost:${port}/api/docs`);
  }

  await app.listen(port);
  logger.log(`Listening on port ${port} [${nodeEnv}]`);
}

void bootstrap();
