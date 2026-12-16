import { ensureDatabase } from '../lib/db';

await ensureDatabase();
console.log('Database is ready with demo content.');
console.log('Demo login: demo@conduit.dev / demo12345');

