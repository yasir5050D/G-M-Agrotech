import { PrismaClient } from '@prisma/client';

declare global {
  var __gmPrismaClient: PrismaClient | undefined;
}

export const prisma =
  globalThis.__gmPrismaClient ??
  new PrismaClient({
    log: process.env['NODE_ENV'] === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env['NODE_ENV'] !== 'production') {
  globalThis.__gmPrismaClient = prisma;
}

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
