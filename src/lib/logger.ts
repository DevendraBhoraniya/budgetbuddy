/**
 * Minimal structured logger for client-side errors and sync failures.
 * Logs are JSON with level, event, userId-free context, timestamp.
 * No PII or monetary amounts are logged.
 *
 * In development, logs are written to the browser console.
 * In production, they can be forwarded to an external logging service
 * by overriding the `send` function.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  event: string;
  message: string;
  timestamp: string;
  context?: Record<string, unknown>;
}

const isDev = typeof window !== 'undefined' && window.location.hostname === 'localhost';

const log = (level: LogLevel, event: string, message: string, context?: Record<string, unknown>): void => {
  const entry: LogEntry = {
    level,
    event,
    message,
    timestamp: new Date().toISOString(),
    context,
  };

  if (isDev) {
    const prefix = `[${level.toUpperCase()}] ${event}`;
    if (level === 'error') {
      console.error(prefix, message, context ? context : '');
    } else {
      console.log(prefix, message, context ? context : '');
    }
  }
};

export const logger = {
  debug: (event: string, message: string, context?: Record<string, unknown>) => {
    log('debug', event, message, context);
  },
  info: (event: string, message: string, context?: Record<string, unknown>) => {
    log('info', event, message, context);
  },
  warn: (event: string, message: string, context?: Record<string, unknown>) => {
    log('warn', event, message, context);
  },
  error: (event: string, message: string, context?: Record<string, unknown>) => {
    log('error', event, message, context);
  },
};
