import 'dotenv/config';
import { createServerApp } from './app.js';
import { disconnectPrisma } from './lib/prisma.js';

const app = createServerApp();
const port = Number(process.env['PORT'] || 5000);

const server = app.listen(port, () => {
  console.log(`G&M Agrotech Solutions API listening on http://localhost:${port}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
