/**
 * Write `answers.jsonl`: the named forms, then random ones, with what the Lean model answers after every input.
 * Run it only when the model or the forms change: `node tools/model-scenes/answers.mjs`.
 * To compare more forms than the recorded ones, name one family and a file outside the repository:
 * `node tools/model-scenes/answers.mjs <family> <forms> <workers> <file>`.
 * A random form is left out when the model does not settle it, or needs longer than the time limit; the totals are
 * printed. A named form must be answered in full.
 */
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { createArrivalForm } from './arrival-forms.mjs';
import { createConditionForm } from './condition-forms.mjs';
import { createEnteringForm } from './entering-forms.mjs';
import { createPositionForm } from './position-forms.mjs';
import { createConflictForm } from './conflict-forms.mjs';
import { createForm } from './forms.mjs';
import { createKindForm } from './kind-forms.mjs';
import { NAMED_FORMS } from './named-forms.mjs';
import { createNullRowForm } from './null-row-forms.mjs';
import { createOutputForm } from './output-forms.mjs';
import { createReadingForm } from './reading-forms.mjs';
import { createRecursiveForm } from './recursive-forms.mjs';
import { createRowForm } from './row-forms.mjs';
import { createRowTypeForm } from './row-type-forms.mjs';
import { createTagForm } from './tag-forms.mjs';
import { createTerminalForm } from './terminal-forms.mjs';
import { createInjectForm } from './inject-forms.mjs';
import { createListArrivalForm } from './list-arrival-forms.mjs';
import { createListForm } from './list-forms.mjs';
import { createNestForm } from './nest-forms.mjs';
import { createTypeForm } from './type-forms.mjs';

/** Each family, with how many of its forms are recorded. The seed names a form of `general`. */
const FAMILIES = {
  general: { create: createForm, recorded: 1000 },
  tags: { create: createTagForm, recorded: 200 },
  kinds: { create: createKindForm, recorded: 200 },
  rows: { create: createRowForm, recorded: 200 },
  outputs: { create: createOutputForm, recorded: 200 },
  types: { create: createTypeForm, recorded: 200 },
  lists: { create: createListForm, recorded: 200 },
  injects: { create: createInjectForm, recorded: 200 },
  nests: { create: createNestForm, recorded: 200 },
  rowTypes: { create: createRowTypeForm, recorded: 200 },
  conflicts: { create: createConflictForm, recorded: 200 },
  readings: { create: createReadingForm, recorded: 200 },
  arrivals: { create: createArrivalForm, recorded: 200 },
  terminals: { create: createTerminalForm, recorded: 200 },
  nullRows: { create: createNullRowForm, recorded: 200 },
  recursions: { create: createRecursiveForm, recorded: 200 },
  listArrivals: { create: createListArrivalForm, recorded: 200 },
  conditions: { create: createConditionForm, recorded: 200 },
  positions: { create: createPositionForm, recorded: 200 },
  enterings: { create: createEnteringForm, recorded: 200 },
};

const STRUCTURE_LIMIT = 60;
const WAVE_LIMIT = 24;
const SECONDS_PER_FORM = 4;

const here = dirname(fileURLToPath(import.meta.url));
const [family, wanted, workers = 2, file] = process.argv.slice(2);
if (family && !(FAMILIES[family] && Number(wanted) > 0 && file))
  throw new Error('usage: answers.mjs [' + Object.keys(FAMILIES).join('|') + ' <forms> <workers> <file>]');
const target = file ? resolve(file) : resolve(here, 'answers.jsonl');

const build = spawnSync('lake', ['build', 'answers'], { cwd: here, encoding: 'utf8' });
if (build.status !== 0) throw new Error('lake build failed\n' + build.stdout + build.stderr);

/** Ask the model about one form at a time; a worker that exceeds the limit is replaced. */
class Worker {
  /** @private */
  __start__() {
    const program = resolve(here, '.lake/build/bin/answers');
    const started = spawn(program, [String(STRUCTURE_LIMIT), String(WAVE_LIMIT)], { stdio: ['pipe', 'pipe', 'inherit'] });
    started.stdin.on('error', () => {});
    // A replaced program can still deliver a line; it answers a form that was given up.
    createInterface({ input: started.stdout }).on('line', (line) => {
      if (started === this.process) this.settle?.(JSON.parse(line));
    });
    this.process = started;
  }
  ask(form) {
    if (!this.process) this.__start__();
    return new Promise((done) => {
      const timer = setTimeout(() => {
        this.stop();
        done({ error: 'time limit' });
      }, SECONDS_PER_FORM * 1000);
      this.settle = (answer) => {
        clearTimeout(timer);
        done(answer);
      };
      this.process.stdin.write(JSON.stringify(form) + '\n');
    });
  }
  stop() {
    this.settle = undefined;
    this.process?.kill('SIGKILL');
    this.process = undefined;
  }
}

const record = (name, form, answer) => ({
  name,
  ...form,
  steps: answer.slice(1).map(({ step }) => form.steps[step]),
  reads: answer.map(({ reads }) => reads),
});

const examiner = new Worker();
const named = [];
for (const { name, ...form } of NAMED_FORMS) {
  const { answer, error } = await examiner.ask(form);
  if (error !== undefined || answer.length !== form.steps.length + 1) throw new Error(`the model does not answer ${name}: ${error}`);
  named.push(record(name, form, answer));
}
examiner.stop();

/** Draw forms of one family until the model has answered enough of them. */
async function draw(name, limit) {
  const { create } = FAMILIES[name];
  const kept = new Map();
  const left = {};
  const seen = new Set();
  let seed = 0;
  const work = async () => {
    const worker = new Worker();
    while (kept.size < limit) {
      const number = ++seed;
      const form = create(number);
      const text = JSON.stringify(form);
      if (seen.has(text)) continue;
      seen.add(text);
      const { answer, error } = await worker.ask(form);
      if (error !== undefined) {
        const reason = error.replace(/\d+/g, 'n').replace(/#\/\S+/, '#');
        left[reason] = (left[reason] ?? 0) + 1;
      } else if (answer.length === 1) {
        left['no accepted input'] = (left['no accepted input'] ?? 0) + 1;
      } else kept.set(number, record(name === 'general' ? number : `${name} ${number}`, form, answer));
    }
    worker.stop();
  };
  await Promise.all(Array.from({ length: Number(workers) }, work));
  const forms = [...kept].sort(([one], [other]) => one - other).slice(0, limit);
  console.log({ family: name, forms: forms.length, tried: seed, distinct: seen.size, surplus: kept.size - limit, left });
  return forms.map(([, form]) => form);
}

const forms = [];
for (const [name, { recorded }] of Object.entries(FAMILIES))
  if (!family || family === name) forms.push(...(await draw(name, family ? Number(wanted) : recorded)));
writeFileSync(target, [...(family ? [] : named), ...forms].map((form) => JSON.stringify(form)).join('\n') + '\n');