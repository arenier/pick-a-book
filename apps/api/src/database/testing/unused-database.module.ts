import { Global, Module } from '@nestjs/common';

import { DATABASE_POOL } from '../database.module';

/**
 * Stands in for `DatabaseModule` in the specs of a context's module: a pool nobody queries, since
 * building a module issues no query. Excluded from the app build (`tsconfig.app.json`).
 */
@Global()
@Module({ providers: [{ provide: DATABASE_POOL, useValue: {} }], exports: [DATABASE_POOL] })
export class UnusedDatabaseModule {}
