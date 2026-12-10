/**
 * Write a short synopsis (about 30 words) for every story that has none.
 * New stories get one when they are made; this fills in the older ones, once.
 *
 *   DB_PATH=./data/specgen.db npx tsx scripts/write-synopses.ts --dry-run
 *   DB_PATH=./data/specgen.db npx tsx scripts/write-synopses.ts
 *   DB_PATH=./data/specgen.db npx tsx scripts/write-synopses.ts --limit 5   (try a few first)
 *
 * Backs up the database first (<db>.before-synopses-<time>). Needs the OpenAI key in .env.
 * Safe to run again: it only touches stories still without a synopsis.
 */
import fs from 'fs';
import path from 'path';
import config from '../src/server/config.js';
import { dataService, aiService } from '../src/server/services.js';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const limitAt = args.indexOf('--limit');
const limit = limitAt !== -1 ? Number(args[limitAt + 1]) : Infinity;
const dbPath = path.resolve(config.getDatabasePath());

async function main() {
  if (!fs.existsSync(dbPath)) throw new Error(`No database at ${dbPath}`);
  await dataService.init(); // also adds the synopsis column to an older database

  const rows: any[] = await dataService.query(
    `SELECT id, title, fiction_content FROM generated_content
     WHERE (synopsis IS NULL OR synopsis = '') AND fiction_content IS NOT NULL AND fiction_content != ''
     ORDER BY created_at DESC`
  );
  const todo = rows.slice(0, Number.isFinite(limit) ? limit : rows.length);
  console.log(`${rows.length} stories have no synopsis${todo.length < rows.length ? `; doing ${todo.length}` : ''}.`);
  if (dryRun || todo.length === 0) {
    if (dryRun) console.log('Dry run: nothing written.');
    process.exit(0);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = `${dbPath}.before-synopses-${stamp}`;
  fs.copyFileSync(dbPath, backup);
  console.log(`Backed up the database to ${backup}`);

  let done = 0;
  let failed = 0;
  for (const row of todo) {
    const synopsis = await aiService.generateSynopsis(row.title || '', row.fiction_content);
    if (synopsis) {
      await dataService.setSynopsis(row.id, synopsis);
      done += 1;
      console.log(`${done}/${todo.length}  ${row.title}: ${synopsis}`);
    } else {
      failed += 1;
      console.log(`--  ${row.title}: no synopsis (will be tried again next run)`);
    }
  }
  console.log(`Wrote ${done} synopses${failed ? `, ${failed} failed` : ''}.`);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
