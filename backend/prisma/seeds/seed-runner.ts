import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(__dirname, '../../.env') });

import { createClient } from '@supabase/supabase-js';
import * as readline from 'readline';
import { Preset, PRESETS } from './seed.config';
import { seedDatabase, countRecords } from './index';
import { logger } from './lib/logger';

// ─────────────────────────────────────────────
// CLI helpers
// ─────────────────────────────────────────────

function parseArgs(): { preset?: Preset; yes?: boolean } {
  const args = process.argv.slice(2);
  let preset: Preset | undefined;
  let yes = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--preset' && args[i + 1]) {
      preset = args[++i] as Preset;
    }
    if (args[i] === '--yes' || args[i] === '-y') {
      yes = true;
    }
  }

  return { preset, yes };
}

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function showMenu(): Promise<Preset> {
  const entries = Object.entries(PRESETS) as [Preset, { name: string; description: string }][];

  console.log('');
  console.log('  ┌─────────────────────────────────────────────────────┐');
  console.log('  │              Selecciona un preset                   │');
  console.log('  ├─────────────────────────────────────────────────────┤');

  entries.forEach(([, value], i) => {
    const num = `${i + 1}`;
    const line = `  ${num}. ${value.name}`;
    const desc = `     ${value.description}`;
    console.log(`  │  ${line.padEnd(50)}│`);
    console.log(`  │  \x1b[2m${desc.padEnd(50)}\x1b[0m│`);
    if (i < entries.length - 1) {
      console.log('  │                                                     │');
    }
  });

  console.log('  └─────────────────────────────────────────────────────┘');

  const answer = await ask('\n  Opción: ');
  const index = parseInt(answer, 10) - 1;

  if (index >= 0 && index < entries.length) {
    return entries[index][0];
  }

  console.log('  Opción no válida, cancelando.');
  process.exit(0);
}

// ─────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────

async function main() {
  const { preset: cliPreset, yes } = parseArgs();

  logger.header('MatNotes — Seed Runner');

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    logger.error('SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY requeridos en backend/.env');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    // Show current record count
    const currentCounts = await countRecords(supabase);
    const totalRecords = Object.values(currentCounts).reduce((a, b) => a + b, 0);

    if (totalRecords > 0) {
      logger.warning(`La BD tiene ${totalRecords} registros actualmente`);
      logger.summary(currentCounts);
    } else {
      logger.info('La BD está vacía');
    }

    // Select preset
    let preset: Preset;
    if (cliPreset && cliPreset in PRESETS) {
      preset = cliPreset;
    } else {
      preset = await showMenu();
    }

    logger.keyValue('Preset', PRESETS[preset].name);
    logger.keyValue('Descripción', PRESETS[preset].description);

    // Confirm
    if (!yes) {
      console.log('');
      const confirm = await ask('  ¿Continuar? (y/N): ');
      if (confirm.toLowerCase() !== 'y') {
        console.log('  Cancelado.');
        return;
      }
    }

    // Run
    console.log('');
    const start = Date.now();
    await seedDatabase(preset);

    // Summary
    const finalCounts = await countRecords(supabase);
    const duration = ((Date.now() - start) / 1000).toFixed(1);

    logger.summary(finalCounts);

    if (preset === 'demo') {
      console.log('  Datos de demo aplicados al primer usuario de auth.users.');
      console.log('  Crea tu propio usuario desde la app antes de ejecutar el preset demo.');
      console.log('');
    }

    logger.success(`Seed completado en ${duration}s`);
  } catch (e: any) {
    logger.error(e.message);
    process.exit(1);
  }
}

main();
