import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

import { AccessModule } from '../access/access.module';
import { ENVIRONMENT, type Environment } from '../config/environment';
import { DatabaseModule } from '../database/database.module';
import { HealthController } from '../health/health.controller';
import { RateLimitModule } from '../http/rate-limit.module';
import { buildLoggerOptions } from '../logging/logger-options';
import { OrchestrationModule } from '../orchestration/orchestration.module';

/**
 * Root module. It assembles; it carries no business rule (ADR 0003).
 *
 * Configuration is validated before the module is built and injected as is: no provider
 * reads `process.env` again.
 */
@Module({})
export class AppModule {
  static withEnvironment(environment: Environment) {
    return {
      module: AppModule,
      imports: [
        // Structured JSON logs for Cloud Logging, one line per request (issue #45).
        LoggerModule.forRoot({ pinoHttp: buildLoggerOptions(environment) }),
        // The limit by source, on every route.
        RateLimitModule,
        // The one Postgres pool, migrated for every context before any of them is built.
        DatabaseModule.withEnvironment(environment),
        // Signing in (ADR 0018), which the contexts of the books know nothing of.
        AccessModule.withEnvironment(environment),
        // The contexts, and the routes that cross them (ADR 0003).
        OrchestrationModule.withEnvironment(environment),
      ],
      controllers: [HealthController],
      providers: [{ provide: ENVIRONMENT, useValue: environment }],
    };
  }
}
