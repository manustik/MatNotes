import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { Preset } from './seed.config';
import { logger } from './lib/logger';

const MIGRATIONS_DIR = resolve(__dirname, '../../../supabase/migrations');

async function runSql(supabase: SupabaseClient, filename: string) {
  const filePath = resolve(MIGRATIONS_DIR, filename);
  const sql = readFileSync(filePath, 'utf-8');
  logger.step(`Running ${filename}...`);

  const { error } = await supabase.rpc('exec_sql', { sql_text: sql }).single();

  // Fallback: use raw SQL via REST if rpc doesn't exist
  if (error) {
    // Use Prisma to execute instead
    const { execSync } = require('child_process');
    try {
      execSync(
        `cd "${resolve(__dirname, '../..')}" && npx prisma db execute --file "${filePath}"`,
        { stdio: 'pipe' },
      );
      logger.success(`${filename} completed`);
    } catch (e: any) {
      logger.error(`${filename} failed: ${e.message?.slice(0, 100)}`);
      throw e;
    }
    return;
  }

  logger.success(`${filename} completed`);
}

async function runMigrationWithPrisma(filename: string) {
  const filePath = resolve(MIGRATIONS_DIR, filename);
  const { execSync } = require('child_process');

  logger.step(`Running ${filename}...`);
  try {
    execSync(
      `cd "${resolve(__dirname, '../..')}" && npx prisma db execute --file "${filePath}"`,
      { stdio: 'pipe' },
    );
    logger.success(`${filename} completed`);
  } catch (e: any) {
    const msg = e.stderr?.toString() || e.message || '';
    // Ignore "already exists" errors for idempotency
    if (msg.includes('already exists') || msg.includes('duplicate')) {
      logger.warning(`${filename} skipped (already applied)`);
    } else {
      logger.error(`${filename} failed`);
      logger.dim(msg.slice(0, 200));
      throw e;
    }
  }
}

export async function countRecords(supabase: SupabaseClient): Promise<Record<string, number>> {
  const tables = ['profiles', 'sessions', 'techniques', 'sparring_rounds', 'weight_entries', 'competitions', 'game_plans', 'ai_summaries'];
  const counts: Record<string, number> = {};

  for (const table of tables) {
    try {
      const { count } = await supabase.from(table).select('*', { count: 'exact', head: true });
      counts[table] = count ?? 0;
    } catch {
      counts[table] = 0;
    }
  }

  return counts;
}

export async function seedDatabase(preset: Preset) {
  // Production migrations (always run)
  const productionMigrations = [
    '001_create_tables.sql',
    '002_rls_policies.sql',
    '003_seed_techniques.sql',
    '004_bjj_features.sql',
    '006_add_language.sql',
  ];

  for (const migration of productionMigrations) {
    await runMigrationWithPrisma(migration);
  }

  // Demo-only migrations
  if (preset === 'demo') {
    const demoMigrations = [
      '007_seed_test_user.sql',
      '005_seed_demo_data.sql',
    ];

    for (const migration of demoMigrations) {
      await runMigrationWithPrisma(migration);
    }
  }
}
