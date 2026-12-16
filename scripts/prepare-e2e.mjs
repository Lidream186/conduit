import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const files = ['data/e2e.db', 'data/e2e.db-wal', 'data/e2e.db-shm'];
mkdirSync(resolve('data'), { recursive: true });

for (const file of files) {
  const target = resolve(file);
  if (existsSync(target)) {
    rmSync(target, { force: true });
    console.log(`Removed ${target}`);
  }
}

console.log(`Prepared a fresh E2E database in ${dirname(resolve('data/e2e.db'))}`);

