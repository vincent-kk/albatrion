import { spawn, spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const STRUCTURE_LIMIT = 60;
const WAVE_LIMIT = 24;
const SECONDS_PER_FORM = 4;

const here = dirname(fileURLToPath(import.meta.url));
/** Ask the model about one form at a time; a worker that exceeds the limit is replaced. */
export class ModelWorker {
  /** Build once before the first query, so comparing an existing table alone does not need Lean. */
  static build() {
    const build = spawnSync('lake', ['build', 'answers'], { cwd: here, encoding: 'utf8' });
    if (build.status !== 0) throw build.error ?? new Error('lake build failed\n' + build.stdout + build.stderr);
  }

  /** @private */
  __start__() {
    const program = resolve(here, '.lake/build/bin/answers');
    const started = spawn(program, [String(STRUCTURE_LIMIT), String(WAVE_LIMIT)], { stdio: ['pipe', 'pipe', 'inherit'] });
    started.stdin.on('error', () => {});
    // A replaced program can still deliver a line; it answers a form that was given up.
    createInterface({ input: started.stdout }).on('line', (line) => {
      if (started === this.process) this.settle?.(JSON.parse(line));
    });
    started.on('error', (error) => {
      if (started !== this.process) return;
      this.process = undefined;
      this.settle?.(error);
    });
    started.on('exit', (code, signal) => {
      if (started !== this.process) return;
      this.process = undefined;
      this.settle?.({ error: `model exited with ${signal ?? code}` });
    });
    this.process = started;
  }
  /** Send one form without prior readings. A timed-out process cannot answer the next query. */
  ask(form) {
    if (!this.process) this.__start__();
    return new Promise((done, reject) => {
      const timer = setTimeout(() => {
        this.stop();
        done({ error: 'time limit' });
      }, SECONDS_PER_FORM * 1000);
      this.settle = (answer) => {
        clearTimeout(timer);
        this.settle = undefined;
        if (answer instanceof Error) reject(answer);
        else done(answer);
      };
      this.process.stdin.write(JSON.stringify(form) + '\n');
    });
  }
  /** Handwritten and reduced forms must retain every input, including the one that exhibits a difference. */
  async complete({ name, ...form }, required = true) {
    const { answer, error } = await this.ask(form);
    if (!required && (error !== undefined || answer.length !== form.steps.length + 1)) return undefined;
    if (error !== undefined) throw new Error(`the model does not answer ${name}: ${error}`);
    if (answer.length !== form.steps.length + 1)
      throw new Error(`the model skipped an input of ${name}`);
    return { name, ...form, reads: answer.map(({ reads }) => reads) };
  }

  /** Release the process even if the caller stops on an invalid form. */
  stop() {
    this.settle = undefined;
    this.process?.kill('SIGKILL');
    this.process = undefined;
  }
}
