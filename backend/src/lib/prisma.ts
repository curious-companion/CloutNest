import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

console.log(
  'DB URL (masked):',
  process.env.DATABASE_URL?.replace(/:\/\/(.*):.*@/, '://$1:****@')
);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // important for Supabase
});

const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({ adapter });
