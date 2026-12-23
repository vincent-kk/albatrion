/**
 * Write `answers.jsonl`: random forms with what the Lean model answers after every input.
 * Run it only when the model or `forms.mjs` changes: `node tools/model-scenes/answers.mjs [forms] [workers] [file]`.
 * Give a file outside the repository to compare more forms than the recorded ones.
 * A form is left out when the model does not settle it, or needs longer than the time limit; the totals are printed.
 */
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { createForm } from './forms.mjs';

const STRUCTURE_LIMIT = 60;
const WAVE_LIMIT = 24;
const SECONDS_PER_FORM = 4;

const here = dirname(fileURLToPath(import.meta.url));
const wanted = Number(process.argv[2] ?? 1000);
const workers = Number(process.argv[3] ?? 4);
const target = resolve(process.argv[4] ?? resolve(here, 'answers.jsonl'));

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

const kept = new Map();
const left = {};
let seed = 0;
const seen = new Set();
async function work() {
  const worker = new Worker();
  while (kept.size < wanted) {
    const name = ++seed;
    const form = createForm(name);
    const text = JSON.stringify(form);
    if (seen.has(text)) continue;
    seen.add(text);
    const { answer, error } = await worker.ask(form);
    if (error !== undefined) {
      const reason = error.replace(/\d+/g, 'n').replace(/#\/\S+/, '#');
      left[reason] = (left[reason] ?? 0) + 1;
    } else if (answer.length > 1) {
      const steps = answer.slice(1).map(({ step }) => form.steps[step]);
      kept.set(name, { name, ...form, steps, reads: answer.map(({ reads }) => reads) });
    }
  }
  worker.stop();
}
await Promise.all(Array.from({ length: workers }, work));

const forms = [...kept.values()].sort((one, other) => one.name - other.name).slice(0, wanted);
writeFileSync(target, forms.map((form) => JSON.stringify(form)).join('\n') + '\n');
console.log({ forms: forms.length, tried: seed, left });
