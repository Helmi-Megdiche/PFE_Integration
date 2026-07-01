import { createApp } from './app';
import { env } from './config/env';
import { pool } from './db/pool';
import { logger } from './utils/logger';
import { scheduleDailyScoreJob } from './jobs/dailyScoreJob';

async function start() {
  const app = createApp();

  try {
    await pool.query('SELECT 1');
    logger.info('Database connection established');
    scheduleDailyScoreJob();
  } catch (err) {
    logger.error('Database connection failed', {
      err: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    logger.info(`API listening on port ${env.port}`, { env: env.nodeEnv });
  });

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    server.close();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

// Keep the API alive through stray async errors. Without these, a single unhandled
// rejection or uncaught exception (e.g. a transient DB error on one request) crashes
// the whole process with exit code 1, taking the backend offline mid-session — which
// surfaces on the child app as "Network request failed" for every request.
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', {
    err: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', {
    err: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error ? err.stack : undefined,
  });
  // A failed port bind (e.g. a dev hot-reload race) means this instance can never
  // serve requests — exit cleanly so it does not linger as a non-serving zombie.
  // Other uncaught errors are logged but kept alive so one bad request can't take
  // the whole API offline mid-session.
  if ((err as NodeJS.ErrnoException)?.code === 'EADDRINUSE') {
    process.exit(1);
  }
});

start().catch((err) => {
  logger.error('Failed to start server', { err: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
