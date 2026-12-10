/**
 * Apply plain-language content to the layers (categories) and building blocks
 * (parameters) shown on Create Story.
 *
 *   DB_PATH=./data/specgen.db npx tsx scripts/apply-content.ts content/learning.json
 *   add --dry-run to see what would change without writing anything
 *
 * The file holds:
 *   layers: { "<category id>": "one-line summary" }
 *   blocks: { "<parameter id>": {
 *     question, today,                                  // plain question; where the world is today
 *     options: { "<option label>": { meaning, today } } // radio and dropdown blocks
 *     words: [ { label, meaning } ], todayAt            // sliders: words spread evenly from min to max
 *   } }
 *
 * Only what the file mentions changes. Option labels and ids are never renamed, so
 * stories that already hold a label keep matching. The database is copied next to
 * itself before anything is written.
 */
import fs from 'fs';
import path from 'path';
import config from '../src/server/config.js';
import { dataService } from '../src/server/services.js';
import { parameterUpdateSchema, categoryUpdateSchema } from '../src/server/middleware.js';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Usage: npx tsx scripts/apply-content.ts <content.json> [--dry-run]');
  process.exit(1);
}

const content = JSON.parse(fs.readFileSync(file, 'utf8'));
const dbPath = path.resolve(config.getDatabasePath());

async function main() {
  if (!fs.existsSync(dbPath)) throw new Error(`No database at ${dbPath}`);
  if (!dryRun) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backup = `${dbPath}.before-content-${stamp}`;
    fs.copyFileSync(dbPath, backup);
    console.log(`Backed up the database to ${backup}`);
  }
  await dataService.init();

  let changed = 0;
  const problems: string[] = [];

  // Layers: one-line summaries
  for (const [id, summary] of Object.entries<string>(content.layers || {})) {
    try {
      await dataService.getCategoryById(id);
      const update = categoryUpdateSchema.parse({ summary });
      if (!dryRun) await dataService.updateCategory(id, update);
      changed++;
    } catch (e: any) {
      problems.push(`layer ${id}: ${e.message}`);
    }
  }

  // Building blocks
  for (const [id, block] of Object.entries<any>(content.blocks || {})) {
    try {
      const param: any = await dataService.getParameterById(id);
      const update: any = {};
      if (block.question !== undefined) update.question = block.question;
      if (block.today !== undefined) update.today = block.today;

      if (block.options && Array.isArray(param.parameter_values)) {
        const labels = new Set(param.parameter_values.map((o: any) => o.label));
        Object.keys(block.options).forEach((l) => { if (!labels.has(l)) problems.push(`${id}: no option called "${l}"`); });
        update.parameter_values = param.parameter_values.map((o: any) => {
          const extra = block.options[o.label];
          if (!extra) return o;
          const next: any = { ...o };
          if (extra.meaning !== undefined) next.meaning = extra.meaning;
          if (extra.today) next.today = true; else delete next.today;
          return next;
        });
      }

      if (block.words) {
        if (param.type !== 'range') throw new Error(`has words but is a ${param.type}, not a slider`);
        const cfg = { ...(param.parameter_config || {}) };
        const min = cfg.min ?? 0;
        const max = cfg.max ?? 100;
        const words = block.words.map((w: any) => (typeof w === 'string' ? { label: w } : w));
        cfg.min = min;
        cfg.max = max;
        cfg.labels = words;
        // The slider snaps to the words
        cfg.step = words.length > 1 ? (max - min) / (words.length - 1) : (cfg.step ?? 1);
        // Older screens read the two ends
        cfg.minLabel = words[0].label;
        cfg.maxLabel = words[words.length - 1].label;
        if (block.todayAt !== undefined && block.todayAt !== null) cfg.today = block.todayAt; else delete cfg.today;
        update.parameter_config = cfg;
      }

      const checked = parameterUpdateSchema.parse(update);
      if (!dryRun) await dataService.updateParameter(id, checked as any);
      changed++;
    } catch (e: any) {
      problems.push(`block ${id}: ${e.message}`);
    }
  }

  console.log(`${dryRun ? 'Would update' : 'Updated'} ${changed} layers and building blocks.`);
  if (problems.length) {
    console.log(`\n${problems.length} to look at:`);
    problems.forEach((p) => console.log(`  - ${p}`));
  }
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
