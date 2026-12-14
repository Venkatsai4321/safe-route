import fs from 'node:fs';
import path from 'node:path';

export function createLogger(logsDir) {
  fs.mkdirSync(logsDir, { recursive: true });
  const logFile = path.join(logsDir, 'selenium-execution.log');

  return {
    log(level, msg) {
      const line = `[${new Date().toISOString()}] [${level}] ${msg}`;
      console.log(line);
      fs.appendFileSync(logFile, `${line}\n`, 'utf8');
    },
    info(msg) {
      this.log('INFO', msg);
    },
    warn(msg) {
      this.log('WARN', msg);
    },
    error(msg) {
      this.log('ERROR', msg);
    },
    logFile,
  };
}
