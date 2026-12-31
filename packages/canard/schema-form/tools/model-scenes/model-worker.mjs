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

/** The model gives no complete answer to a form. A program that cannot start or ends early is no answer and throws another error. */
export class UnansweredForm extends Error {}

/** Ask the model about one form at a time; a worker that exceeds the limit is replaced. */
export class ModelWorker {
  /**
   * @param {number} waves - The waves an input may take.
   * @param {number} seconds - The time an answer may take.
   * @param {boolean} calls - Include each input's handler calls in execution order.
   */
  constructor(waves = WAVE_LIMIT, seconds = SECONDS_PER_FORM, calls = false) {
    this.waves = waves;
    this.seconds = seconds;
    this.calls = calls;
  }

  /** Build once before the first query, so comparing an existing table alone does not need Lean. */
  static build() {
    const build = spawnSync('lake', ['build', 'answers'], { cwd: here, encoding: 'utf8' });
    if (build.status !== 0) throw build.error ?? new Error('lake build failed\n' + build.stdout + build.stderr);
  }

  /** @private */
  __start__() {
    const program = resolve(here, '.lake/build/bin/answers');
    const args = [String(STRUCTURE_LIMIT), String(this.waves)];
    if (this.calls) args.push('calls');
    const started = spawn(program, args, { stdio: ['pipe', 'pipe', 'inherit'] });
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
      this.settle?.({ error: `model exited with ${signal ?? code}`, isExit: true });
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
    const { error, isExit } = await this.longer.ask(form);
    if (isExit) throw new Error(error);
    return error?.endsWith(' does not settle') ? undefined : (error ?? 'settles after the wave limit');
  }
  /**
   * Handwritten and reduced forms must retain every input, including the one that exhibits a difference.
   * An input the model does not settle is left out and the rest is asked again: `discarded` numbers it, the load being
   * 0, and its reading repeats the one before. No form exists after a load that does not settle, so steps cannot follow.
   * @throws {UnansweredForm} When the form is `required` and the model refuses it, skips an input or takes too long.
   * @throws {Error} When the program cannot start or ends before it answers, whether the form is required or not.
   */
  async complete({ name, reads: _reads, discarded: _discarded, observed: _observed, ...form }, required = true) {
    const taken = [...form.steps.keys()];
    const discarded = [];
    const giveUp = (reason) => {
      if (required) throw new UnansweredForm(`the model does not answer ${name}: ${reason}`);
    };
    for (;;) {
      const { answer, error, isExit } = await this.ask({ ...form, steps: taken.map((step) => form.steps[step]) });
      if (isExit) throw new Error(error);
      if (error === 'the first load does not settle' && !form.steps.length) {
        const refuted = await this.__refuteCycle__(form);
        if (refuted) return giveUp('the first load ' + refuted);
        return { name, ...form, discarded: [0], reads: [{ own: {}, output: '~' }], ...(this.calls && { observed: [[]] }) };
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
        const observed = this.calls ? [answer[0].calls] : undefined;
        let next = 0;
        for (const step of form.steps.keys()) {
          const accepted = taken[next] === step ? answer[next + 1] : undefined;
          if (accepted) next++;
          reads.push(accepted ? accepted.reads : reads[step]);
          observed?.push(accepted ? accepted.calls : []);
        }
        return { name, ...form, ...(discarded.length && { discarded }), reads, ...(observed && { observed }) };
      }
      // The model numbers the inputs it was asked from 0; `discarded` numbers those of the form from 1.
      if (error !== undefined) return giveUp(error.replace(/^input (\d+)/, (_, index) => `input ${taken[index] + 1}`));
      if (!required) return undefined;
      const skipped = taken.filter((_, index) => answer.every(({ step }) => step !== index));
      throw new UnansweredForm(`the model skipped an input of ${name}: ${skipped.map((step) => step + 1).join(', ')}`);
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
