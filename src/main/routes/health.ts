import { Logger } from '@hmcts/nodejs-logging';
import config from 'config';
import { Application } from 'express';

import type { RedisClient } from '../modules/redis/client';
import { getSessionStoreType, SESSION_STORE_REDIS } from '../modules/session';

const healthcheck = require('@hmcts/nodejs-healthcheck');

type AppWithRedis = Application & {
  locals: Application['locals'] & {
    shutdown?: boolean;
    redisClient?: RedisClient;
  };
};

function buildHealthUrl(configKey: string): string {
  return `${config.get<string>(configKey).replace(/\/$/, '')}/health`;
}

function shutdownCheck(app: AppWithRedis): boolean {
  return Boolean(app.locals.shutdown);
}

export default function health(app: Application): void {
  const logger = Logger.getLogger('health');
  const typedApp = app as AppWithRedis;
  const isRedisSessionStore = getSessionStoreType() === SESSION_STORE_REDIS;

  const healthCheckConfig = {
    checks: {
      authProvider: healthcheck.web(buildHealthUrl('services.authProvider.url')),
      ccd: healthcheck.web(buildHealthUrl('services.case.url')),
      orchestrationService: healthcheck.web(buildHealthUrl('services.orchestrationService.url')),
      cdam: healthcheck.web(buildHealthUrl('services.caseDocumentManagement.url')),

      redis: healthcheck.raw(async () => {
        if (!isRedisSessionStore) {
          return healthcheck.up();
        }

        const redisClient = typedApp.locals.redisClient;
        if (!redisClient) {
          logger.error('Redis health check failed: redisClient missing from app.locals');
          return healthcheck.down();
        }

        try {
          const result = await redisClient.ping();
          return result === 'PONG' ? healthcheck.up() : healthcheck.down();
        } catch (error: unknown) {
          logger.error('Redis health check failed', error);
          return healthcheck.down();
        }
      }),
    },
    readinessChecks: {
      shutdownCheck: healthcheck.raw(() => {
        return shutdownCheck(typedApp) ? healthcheck.down() : healthcheck.up();
      }),
    },
  };

  healthcheck.addTo(app, healthCheckConfig);
}
