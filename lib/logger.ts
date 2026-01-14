/**
 * Logging Utility
 * Provides structured logging with levels and environment-aware behavior
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  data?: unknown;
  timestamp: string;
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development';
  private isProduction = process.env.NODE_ENV === 'production';

  private formatMessage(level: LogLevel, message: string, data?: unknown): LogEntry {
    return {
      level,
      message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  private log(level: LogLevel, message: string, data?: unknown): void {
    // In production, only log errors and warnings
    if (this.isProduction && (level === 'debug' || level === 'info')) {
      return;
    }

    const entry = this.formatMessage(level, message, data);

    switch (level) {
      case 'debug':
        if (this.isDevelopment) {
          console.debug(`[DEBUG] ${entry.message}`, data || '');
        }
        break;
      case 'info':
        if (this.isDevelopment) {
          console.info(`[INFO] ${entry.message}`, data || '');
        }
        break;
      case 'warn':
        console.warn(`[WARN] ${entry.message}`, data || '');
        break;
      case 'error':
        console.error(`[ERROR] ${entry.message}`, data || '');
        // In production, you would send this to an error tracking service
        // Example: Sentry.captureException(new Error(message), { extra: data });
        break;
    }
  }

  debug(message: string, data?: unknown): void {
    this.log('debug', message, data);
  }

  info(message: string, data?: unknown): void {
    this.log('info', message, data);
  }

  warn(message: string, data?: unknown): void {
    this.log('warn', message, data);
  }

  error(message: string, data?: unknown): void {
    this.log('error', message, data);
  }
}

export const logger = new Logger();

