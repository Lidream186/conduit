import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

// Turbopack creates directory junctions under .next/node_modules on Windows.
// Removing the cache with Node before each build avoids a known EPERM cleanup
// issue in Next.js when a previous build was interrupted.
rmSync(resolve('.next'), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });

