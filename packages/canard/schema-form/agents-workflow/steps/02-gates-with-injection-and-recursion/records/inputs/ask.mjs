/**
 * Answer a JSONL file of forms with the Lean model: `node <this file> <forms> <answers> [workers]`.
 * A form the model does not answer is left out, and the reasons are counted. When the model does not build, does not start
 * or ends early, the command fails and writes no file.
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { ModelWorker, UnansweredForm } from '../../../../../tools/model-scenes/model-worker.mjs';

const [source, target, workers = 6] = process.argv.slice(2);
const forms = readFileSync(source, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const answers = new Array(forms.length);
const left = {};
let next = 0;

ModelWorker.build();

/** Answer the forms no other worker has taken yet. */
async function work() {
  const worker = new ModelWorker();
  try {
    while (next < forms.length) {
      const index = next++;
      try {
        answers[index] = await worker.complete(forms[index]);
      } catch (error) {
        if (!(error instanceof UnansweredForm)) throw error;
        const { name } = forms[index];
        const reason = error.message.replace(String(name), '<form>').replace(/\d+/g, 'N').slice(0, 160);
        (left[reason] ??= []).push(name);
      }
    }
  } finally {
    worker.stop();
  }
}

await Promise.all(Array.from({ length: Number(workers) }, work));
const answered = answers.filter(Boolean);
writeFileSync(target, answered.map((form) => JSON.stringify(form) + '\n').join(''));
console.log(answered.length, 'answered');
for (const [reason, names] of Object.entries(left)) console.log(names.length, reason, 'e.g.', names[0]);
