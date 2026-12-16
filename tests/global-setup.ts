import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

export default function setup(): void {
  for (const file of ['data/vitest.db', 'data/vitest.db-wal', 'data/vitest.db-shm']) {
    const target = resolve(file);
    if (existsSync(target)) rmSync(target, { force: true });
  }
}

