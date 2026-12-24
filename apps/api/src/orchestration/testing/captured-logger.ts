import type { LoggerService } from '@nestjs/common';

/** What Nest's `Logger` was told, as text: a spec reads it to see what is said, and what is not. */
export class CapturedLogger implements LoggerService {
  readonly lines: string[] = [];

  log(...message: readonly unknown[]): void {
    this.keep('log', message);
  }

  warn(...message: readonly unknown[]): void {
    this.keep('warn', message);
  }

  error(...message: readonly unknown[]): void {
    this.keep('error', message);
  }

  private keep(level: string, message: readonly unknown[]): void {
    this.lines.push(`${level}: ${message.map(String).join(' ')}`);
  }
}
