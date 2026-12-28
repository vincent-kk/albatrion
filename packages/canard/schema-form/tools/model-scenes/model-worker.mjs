import { spawn, spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const STRUCTURE_LIMIT = 60;
const WAVE_LIMIT = 24;
const SECONDS_PER_FORM = 4;
/**
 * What an input over `WAVE_LIMIT` is asked again with. It is longer than a chain that passes every field of a form once,
 * because a form has at most `STRUCTURE_LIMIT` fields.
 */
const LONGER_WAVE_LIMIT = 64;
const SECONDS_FOR_LONGER = 60;

const here = dirname(fileURLToPath(import.meta.url));
/** Ask the model about one form at a time; a worker that exceeds the limit is replaced. */
export class ModelWorker {
  /**
   * @param {number} waves - The waves an input may take.
   * @param {number} seconds - The time an answer may take.
   */
  constructor(waves = WAVE_LIMIT, seconds = SECONDS_PER_FORM) {
    this.waves = waves;
    this.seconds = seconds;
  }

  /** Build once before the first query, so comparing an existing table alone does not need Lean. */
  static build() {
    const build = spawnSync('lake', ['build', 'answers'], { cwd: here, encoding: 'utf8' });
    if (build.status !== 0) throw build.error ?? new Error('lake build failed\n' + build.stdout + build.stderr);
  }

  /** @private */
  __start__() {
    const program = resolve(here, '.lake/build/bin/answers');
    const started = spawn(program, [String(STRUCTURE_LIMIT), String(this.waves)], { stdio: ['pipe', 'pipe', 'inherit'] });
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
      }, this.seconds * 1000);
      this.settle = (answer) => {
        clearTimeout(timer);
        this.settle = undefined;
        if (answer instanceof Error) reject(answer);
        else done(answer);
      };
      this.process.stdin.write(JSON.stringify(form) + '\n');
    });
  }
  /**
   * Ask again whether a form ends with an input the model does not settle. A chain that is only longer than the wave limit
   * has no answer, because an engine settles it.
   * @returns Why the form has no answer, or undefined when the input does not settle.
   * @private
   */
  async __refuteCycle__(form) {
    this.longer ??= new ModelWorker(LONGER_WAVE_LIMIT, SECONDS_FOR_LONGER);
    const { error } = await this.longer.ask(form);
    return error?.endsWith(' does not settle') ? undefined : (error ?? 'settles after the wave limit');
  }
  /**
   * Handwritten and reduced forms must retain every input, including the one that exhibits a difference.
   * An input the model does not settle is left out and the rest is asked again: `discarded` numbers it, the load being
   * 0, and its reading repeats the one before. No form exists after a load that does not settle, so steps cannot follow.
   */
  async complete({ name, reads: _reads, discarded: _discarded, ...form }, required = true) {
    const taken = [...form.steps.keys()];
    const discarded = [];
    const giveUp = (reason) => {
      if (required) throw new Error(`the model does not answer ${name}: ${reason}`);
    };
    for (;;) {
      const { answer, error } = await this.ask({ ...form, steps: taken.map((step) => form.steps[step]) });
      if (error === 'the first load does not settle' && !form.steps.length) {
        const refuted = await this.__refuteCycle__(form);
        if (refuted) return giveUp('the first load ' + refuted);
        return { name, ...form, discarded: [0], reads: [{ own: {}, output: '~' }] };
      }
      const unsettled = /^input (\d+) does not settle$/.exec(error ?? '');
      if (unsettled) {
        const steps = taken.slice(0, Number(unsettled[1]) + 1).map((step) => form.steps[step]);
        const [step] = taken.splice(Number(unsettled[1]), 1);
        const refuted = await this.__refuteCycle__({ ...form, steps });
        if (refuted) return giveUp(`input ${step + 1} ${refuted}`);
        discarded.push(step + 1);
        continue;
      }
      if (error === undefined && answer.length === taken.length + 1) {
        const reads = [answer[0].reads];
        for (const step of form.steps.keys())
          reads.push(discarded.includes(step + 1) ? reads[step] : answer[taken.indexOf(step) + 1].reads);
        return { name, ...form, ...(discarded.length && { discarded }), reads };
      }
      // The model numbers the inputs it was asked from 0; `discarded` numbers those of the form from 1.
      if (error !== undefined) return giveUp(error.replace(/^input (\d+)/, (_, index) => `input ${taken[index] + 1}`));
      if (!required) return undefined;
      const skipped = taken.filter((_, index) => answer.every(({ step }) => step !== index));
      throw new Error(`the model skipped an input of ${name}: ${skipped.map((step) => step + 1).join(', ')}`);
    }
  }

  /** Release the process even if the caller stops on an invalid form. */
  stop() {
    this.longer?.stop();
    this.settle = undefined;
    this.process?.kill('SIGKILL');
    this.process = undefined;
  }
}
