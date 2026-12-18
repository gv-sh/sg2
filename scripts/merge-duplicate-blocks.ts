/**
 * One-time tidy of two building blocks (Dec 2026):
 *  1. Economic Ideology was in Economics twice. The second copy (politics-economic-ideology,
 *     no question) is removed, and its two answers the first copy lacked, Mixed and
 *     Post-Scarcity, are added to the first (economics-economic-ideology).
 *  2. Legal's "Moral Basis" is renamed "Legal Approach", so it no longer looks like a
 *     copy of Society's "Moral Basis" (they ask different things).
 * Stories already made keep the choices they were made with.
 *
 *   DB_PATH=./data/specgen.db npx tsx scripts/merge-duplicate-blocks.ts --dry-run
 *   DB_PATH=./data/specgen.db npx tsx scripts/merge-duplicate-blocks.ts
 * Backs up the database first. Safe to run again: each step checks whether it is done.
 * Run before scripts/apply-content.ts, which then writes the meanings of the new answers.
 */
import fs from 'fs';
import path from 'path';
import config from '../src/server/config.js';
import { dataService } from '../src/server/services.js';

const dryRun = process.argv.includes('--dry-run');
const KEEP = 'economics-economic-ideology';
const DROP = 'politics-economic-ideology';
const RENAME = { id: 'legal-moral-basis', name: 'Legal Approach' };
const ADD = ['Mixed', 'Post-Scarcity'];

async function main() {
  const dbPath = path.resolve(config.getDatabasePath());
  if (!fs.existsSync(dbPath)) throw new Error(`No database at ${dbPath}`);
  await dataService.init();
  const steps: string[] = [];

  const keep: any = await dataService.get('SELECT id, parameter_values FROM parameters WHERE id = ?', [KEEP]);
  const drop: any = await dataService.get('SELECT id FROM parameters WHERE id = ?', [DROP]);
  let values: any[] = [];
  if (keep) {
    values = JSON.parse(keep.parameter_values || '[]');
    const missing = ADD.filter((l) => !values.some((v) => v.label === l));
    if (missing.length) {
      values = [...values, ...missing.map((l) => ({ id: `${KEEP}-${l.toLowerCase().replace(/[^a-z]+/g, '-')}`, label: l }))];
      steps.push(`Add ${missing.join(' and ')} to Economic Ideology`);
    }
  } else {
    console.log(`Note: ${KEEP} not found; nothing to merge into.`);
  }
  if (drop) steps.push('Remove the second Economic Ideology (no question)');
  const legal: any = await dataService.get('SELECT name FROM parameters WHERE id = ?', [RENAME.id]);
  if (legal && legal.name !== RENAME.name) steps.push(`Rename Legal "${legal.name}" to "${RENAME.name}"`);

  if (!steps.length) { console.log('Nothing to do: already tidied.'); process.exit(0); }
  steps.forEach((s) => console.log(`- ${s}`));
  if (dryRun) { console.log('Dry run: nothing changed.'); process.exit(0); }

  const copy = `${dbPath}.before-merge-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  fs.copyFileSync(dbPath, copy);
  console.log(`Backed up the database to ${copy}`);

  if (keep) await dataService.run('UPDATE parameters SET parameter_values = ? WHERE id = ?', [JSON.stringify(values), KEEP]);
  if (drop) await dataService.run('DELETE FROM parameters WHERE id = ?', [DROP]);
  if (legal && legal.name !== RENAME.name) await dataService.run('UPDATE parameters SET name = ? WHERE id = ?', [RENAME.name, RENAME.id]);
  console.log('Done. Now run scripts/apply-content.ts so the new answers get their meanings.');
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
