import pino from 'pino';
import { env } from './env';

const isDev = env.nodeEnv !== 'production';

export const logger = pino({
  level: isDev ? 'debug' : 'info',
  redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
  ...(isDev && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    },
  }),
});
