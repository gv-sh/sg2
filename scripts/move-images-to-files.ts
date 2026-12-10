/**
 * Move story pictures out of the database into files (data/images/...), in two steps.
 *
 *   1. Write the files (the database keeps its pictures, nothing is removed):
 *        DB_PATH=./data/specgen.db npx tsx scripts/move-images-to-files.ts --dry-run
 *        DB_PATH=./data/specgen.db npx tsx scripts/move-images-to-files.ts
 *
 *   2. Once the site is checked and the files are backed up, clear the pictures from
 *      the database and shrink it:
 *        DB_PATH=./data/specgen.db npx tsx scripts/move-images-to-files.ts --clear
 *
 * Each step backs up the database first (<db>.before-images-<time>). Safe to run again:
 * step 1 skips stories already moved; step 2 only clears a picture whose files all exist.
 * Optional: --limit N to try a few stories first.
 */
import fs from 'fs';
import path from 'path';
import config from '../src/server/config.js';
import { dataService } from '../src/server/services.js';
import { writeImageFiles, hasFiles, findMaster, imagesDir } from '../src/server/imageStore.js';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const clear = args.includes('--clear');
const limitAt = args.indexOf('--limit');
const limit = limitAt !== -1 ? Number(args[limitAt + 1]) : Infinity;
const dbPath = path.resolve(config.getDatabasePath());
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

function backup(): void {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const copy = `${dbPath}.before-images-${stamp}`;
  fs.copyFileSync(dbPath, copy);
  console.log(`Backed up the database to ${copy}`);
}

function folderSize(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => {
    const p = path.join(dir, e.name);
    return n + (e.isDirectory() ? folderSize(p) : fs.statSync(p).size);
  }, 0);
}

async function moveStep() {
  const rows: any[] = await dataService.query(
    `SELECT id, length(image_blob) AS bytes FROM generated_content
     WHERE image_blob IS NOT NULL AND (image_file IS NULL OR image_file = '')
     ORDER BY created_at`
  );
  const todo = rows.slice(0, Number.isFinite(limit) ? limit : rows.length);
  const total = todo.reduce((n, r) => n + (r.bytes || 0), 0);
  console.log(`${rows.length} pictures still in the database (${mb(rows.reduce((n, r) => n + (r.bytes || 0), 0))})${todo.length < rows.length ? `; doing ${todo.length}` : ''}.`);
  console.log(`Files go to ${imagesDir()}`);
  if (dryRun || todo.length === 0) {
    if (dryRun) console.log(`Dry run: nothing written. About ${mb(total)} of originals would be copied, plus smaller sizes.`);
    return;
  }
  backup();
  let done = 0;
  let failed = 0;
  for (const r of todo) {
    try {
      const row = await dataService.get('SELECT image_blob, image_format FROM generated_content WHERE id = ?', [r.id]);
      await writeImageFiles(r.id, row.image_blob, row.image_format || 'png');
      await dataService.run('UPDATE generated_content SET image_file = ? WHERE id = ?', [r.id, r.id]);
      done += 1;
      if (done % 10 === 0 || done === todo.length) console.log(`${done}/${todo.length} moved`);
    } catch (e) {
      failed += 1;
      console.log(`--  ${r.id}: ${(e as Error).message} (will be tried again next run)`);
    }
  }
  console.log(`Moved ${done} pictures to files${failed ? `, ${failed} failed` : ''}. The database still holds them until you run --clear.`);
  console.log(`Images folder now ${mb(folderSize(imagesDir()))}.`);
}

async function clearStep() {
  const rows: any[] = await dataService.query(
    `SELECT id FROM generated_content WHERE image_file IS NOT NULL AND (image_blob IS NOT NULL OR image_thumbnail IS NOT NULL)`
  );
  const ready = rows.filter((r) => hasFiles(r.id) && findMaster(r.id));
  const missing = rows.length - ready.length;
  console.log(`${rows.length} stories have files and still hold the picture in the database; ${ready.length} can be cleared${missing ? `, ${missing} have missing files and are left alone` : ''}.`);
  if (dryRun || ready.length === 0) {
    if (dryRun) console.log('Dry run: nothing cleared.');
    return;
  }
  const before = fs.statSync(dbPath).size;
  backup();
  for (const r of ready) {
    await dataService.run('UPDATE generated_content SET image_blob = NULL, image_thumbnail = NULL WHERE id = ?', [r.id]);
  }
  console.log(`Cleared ${ready.length} pictures from the database. Shrinking the file…`);
  await dataService.run('VACUUM');
  console.log(`Database: ${mb(before)} -> ${mb(fs.statSync(dbPath).size)}`);
}

async function main() {
  if (!fs.existsSync(dbPath)) throw new Error(`No database at ${dbPath}`);
  await dataService.init(); // adds the image_file column to an older database
  if (clear) await clearStep();
  else await moveStep();
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
