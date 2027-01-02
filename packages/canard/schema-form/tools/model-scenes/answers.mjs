/**
 * Write `answers.jsonl`: the named forms, then random ones, with what the Lean model answers after every input.
 * Run it only when the model or the forms change: `node tools/model-scenes/answers.mjs`.
 * To compare more forms than the recorded ones, name one family and a file outside the repository:
 * `node tools/model-scenes/answers.mjs <family> <forms> <workers> <file>`.
 * To answer a JSONL file without dropping inputs: `node tools/model-scenes/answers.mjs --file <forms> <answers>`.
 * Add `--calls` to include `observed` alongside `reads`. Each entry lists [pointer, value, root] calls for one input.
 * A random form is left out when the model does not settle it, or needs longer than the time limit; the totals are
 * printed. A form of a file and a named form must be answered in full; `discarded` numbers the inputs the model does
 * not settle, the load being 0.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ModelWorker } from './model-worker.mjs';
import { createArrivalForm } from './arrival-forms.mjs';
import { createConditionForm } from './condition-forms.mjs';
import { createEnteringForm } from './entering-forms.mjs';
import { createOperandForm } from './operand-forms.mjs';
import { createPositionForm } from './position-forms.mjs';
import { createConflictForm } from './conflict-forms.mjs';
import { createForm } from './forms.mjs';
import { createGatedRecursionForm } from './gated-recursion-forms.mjs';
import { createGivenObjectForm } from './given-object-forms.mjs';
import { createKindForm } from './kind-forms.mjs';
import { createLayoutForm } from './layout-forms.mjs';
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
import { createWholeValueForm } from './whole-value-forms.mjs';

/**
 * Each family, with how many of its forms are recorded. The seed names a form of `general`.
 * A new family goes to the end: `stoppedInputs.workload.test.ts` stops the random forms at calls drawn from one source, so a
 * form in the middle would change the calls of every later one.
 */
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
  operands: { create: createOperandForm, recorded: 200 },
  layouts: { create: createLayoutForm, recorded: 200 },
  givenObjects: { create: createGivenObjectForm, recorded: 200 },
  gatedRecursions: { create: createGatedRecursionForm, recorded: 200 },
  wholeValues: { create: createWholeValueForm, recorded: 200 },
};

/** A form of a file is chosen, not drawn, so it gets the time a large one needs. */
const SECONDS_PER_FILE_FORM = 60;

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const calls = args.includes('--calls');
if (calls) args.splice(args.indexOf('--calls'), 1);
const fromFile = args[0] === '--file';
const [family, wanted, workers = 2, file] = fromFile ? [] : args;
const positive = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0;
const isDraw = args.length === 4 && Object.hasOwn(FAMILIES, family) && positive(wanted) && positive(workers);
if (fromFile ? args.length !== 3 : args.length && !isDraw)
  throw new Error('usage: answers.mjs [--calls] [--file <forms.jsonl> <answers.jsonl> | ' + Object.keys(FAMILIES).join('|') + ' <forms> <workers> <file>]');
const target = fromFile ? resolve(args[2]) : file ? resolve(file) : resolve(here, 'answers.jsonl');

ModelWorker.build();

/** A handwritten form needs every input, so a skipped step fails the whole file before it is written. */
async function answerAll(forms) {
  const worker = new ModelWorker(undefined, fromFile ? SECONDS_PER_FILE_FORM : undefined, calls);
  const records = [];
  try {
    for (const form of forms) records.push(await worker.complete(form));
  } finally {
    worker.stop();
  }
  return records;
}

/** Strip any saved readings before the model sees a replay. */
function readForms(path) {
  return readFileSync(path, 'utf8').trimEnd().split('\n').map((line, index) => {
    const { name = index + 1, reads, discarded, observed, ...form } = JSON.parse(line);
    return { name, ...form };
  });
}

const record = (name, form, answer) => ({
  name,
  ...form,
  steps: answer.slice(1).map(({ step }) => form.steps[step]),
  reads: answer.map(({ reads }) => reads),
  ...(calls && { observed: answer.map(({ calls }) => calls) }),
});

/** Draw forms of one family until the model has answered enough of them. */
async function draw(name, limit) {
  const { create } = FAMILIES[name];
  const kept = new Map();
  const left = {};
  const seen = new Set();
  let seed = 0;
  const work = async () => {
    const worker = new ModelWorker(undefined, undefined, calls);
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

async function collect() {
  if (fromFile) return answerAll(readForms(args[1]));
  if (family) return draw(family, Number(wanted));
  const forms = await answerAll(NAMED_FORMS);
  for (const [name, { recorded }] of Object.entries(FAMILIES)) forms.push(...(await draw(name, recorded)));
  return forms;
}

const forms = await collect();
writeFileSync(target, forms.map((form) => JSON.stringify(form)).join('\n') + '\n');
