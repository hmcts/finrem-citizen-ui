#!/usr/bin/env node
import config from 'config';
import * as fs from 'fs';
import * as https from 'https';
import * as path from 'path';

import { app } from './app';
import { AuthProvider } from './modules/auth-provider';

const { Logger } = require('@hmcts/nodejs-logging');

const logger = Logger.getLogger('server');

let httpsServer: ReturnType<typeof app.listen> | https.Server | null = null;
const authProvider = new AuthProvider();

app.locals.shutdown = false;

const port: number = parseInt(process.env.PORT || '3100', 10);

async function startServer() {
  logger.info('Starting authentication initialisation');
  await authProvider.enable();
  logger.info('Authentication initialisation completed');

  if (config.get<boolean>('use-ssl')) {
    const sslDirectory = path.join(__dirname, 'resources', 'localhost-ssl');
    const sslOptions = {
      cert: fs.readFileSync(path.join(sslDirectory, 'localhost.crt')),
      key: fs.readFileSync(path.join(sslDirectory, 'localhost.key')),
    };
    httpsServer = https.createServer(sslOptions, app);
    httpsServer.listen(port, () => {
      logger.info(`Application started: https://localhost:${port}`);
    });
  } else {
    logger.info(`Attempting to listen on port ${port}`);

    httpsServer = app.listen(port, () => {
      logger.info(`Application started: http://localhost:${port}`);
    });
  }
}

startServer().catch((error) => {
  logger.error('Failed to start application', error);
  process.exit(1);
});

function gracefulShutdownHandler(signal: string) {
  logger.info(`Caught ${signal}, gracefully shutting down. Setting readiness to DOWN`);
  app.locals.shutdown = true;
  authProvider.disable();

  if (!httpsServer) {
    process.exit(0);
    return;
  }

  httpsServer.close(error => {
    if (error) {
      logger.error('Failed to close server cleanly', error);
      process.exit(1);
      return;
    }

    logger.info('Server closed');
    process.exit(0);
  });
}

process.on('SIGINT', gracefulShutdownHandler);
process.on('SIGTERM', gracefulShutdownHandler);
