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
 *     ends: [ "min label", "max label" ]                 // the slider's end labels the words were written for
 *     relabel: { from: [min, max], to: [min, max] }      // sliders without words: clearer end labels, same direction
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
  const notes: string[] = [];

  // Ids can differ between databases (the live one was set up from an older import),
  // so a block that isn't found by id is looked up by its layer and name instead:
  // "narrative-style-point-of-view" finds "Point of View" in the narrative-style layer.
  const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const allParams: any[] = await dataService.getParameters();
  const categoryIds = (await dataService.getCategories()).map((c: any) => c.id).sort((a: string, b: string) => b.length - a.length);
  const findBlock = async (key: string): Promise<any> => {
    try {
      return await dataService.getParameterById(key);
    } catch {
      const cat = categoryIds.find((c: string) => key.startsWith(`${c}-`));
      const rest = cat ? key.slice(cat.length + 1) : key;
      const matches = allParams.filter((p) => (!cat || p.category_id === cat) && slug(p.name) === rest);
      if (matches.length === 1) {
        notes.push(`${key} → ${matches[0].id}`);
        return matches[0];
      }
      // Nothing by that name: suggest anything sharing a word with it, in any layer
      // (compared by the first five letters, so "policy" finds "policies")
      const stems = rest.split('-').filter((w) => w.length > 3).map((w) => w.slice(0, 5));
      const near = allParams.filter((p) => stems.some((w) => slug(p.name).includes(w)));
      throw new Error(`not found${near.length ? `; close: ${near.map((p) => `${p.id} (${p.name})`).join(', ')}` : ''}`);
    }
  };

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
      const param: any = await findBlock(id);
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
        // Direction check: stories already hold numbers on this slider, read from its
        // min label to its max label. The words must run the same way. "ends" holds the
        // end labels the words were written against; the slider must still have them
        // (or the first and last words, if this file was applied before).
        if (Array.isArray(block.ends)) {
          const same = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
          const asWritten = same(cfg.minLabel, block.ends[0]) && same(cfg.maxLabel, block.ends[1]);
          const applied = same(cfg.minLabel, words[0].label) && same(cfg.maxLabel, words[words.length - 1].label);
          if (!asWritten && !applied) {
            throw new Error(`direction check: the slider runs "${cfg.minLabel}" to "${cfg.maxLabel}", but the words were written for "${block.ends[0]}" to "${block.ends[1]}"; skipped`);
          }
        }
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

      if (block.relabel && !block.words) {
        // Clearer end labels for a slider without words. Only renames when the slider
        // still has the old labels (or already has the new ones), so a slider whose
        // ends were changed some other way is left alone.
        if (param.type !== 'range') throw new Error(`has relabel but is a ${param.type}, not a slider`);
        const { from, to } = block.relabel;
        if (!Array.isArray(from) || !Array.isArray(to) || from.length !== 2 || to.length !== 2) {
          throw new Error('relabel needs from: [min, max] and to: [min, max]');
        }
        const same = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
        const cfg = { ...(param.parameter_config || {}) };
        const isOld = same(cfg.minLabel, from[0]) && same(cfg.maxLabel, from[1]);
        const isNew = same(cfg.minLabel, to[0]) && same(cfg.maxLabel, to[1]);
        if (!isOld && !isNew) {
          throw new Error(`relabel: the slider runs "${cfg.minLabel}" to "${cfg.maxLabel}", not "${from[0]}" to "${from[1]}"; skipped`);
        }
        cfg.minLabel = to[0];
        cfg.maxLabel = to[1];
        update.parameter_config = cfg;
      }

      const checked = parameterUpdateSchema.parse(update);
      if (!dryRun) await dataService.updateParameter(param.id, checked as any);
      changed++;
    } catch (e: any) {
      problems.push(`block ${id}: ${e.message}`);
    }
  }

  console.log(`${dryRun ? 'Would update' : 'Updated'} ${changed} layers and building blocks.`);
  if (notes.length) {
    console.log(`\nMatched by name, since the ids differ in this database:`);
    notes.forEach((n) => console.log(`  - ${n}`));
  }
  if (problems.length) {
    console.log(`\n${problems.length} to look at:`);
    problems.forEach((p) => console.log(`  - ${p}`));
  }
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
