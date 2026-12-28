import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const CALCULATE = resolve(__dirname, '../../../../../..');
/** Gives an input up and restores the form; a stop there would test nothing an input does. */
const UNDO = 'discardInput';
/** Empties the journal of the last input as the next one begins. It only sets lengths, so nothing can stop it there. */
const EMPTY = 'clearJournal';
/** Closes an operation, which stays whatever happens after its entry; at the entry it is still open. */
export const CLOSE = 'settleBaseline';

/** The error an input is stopped with. */
const STOPPED = new Error('stopped');

/** The calls of one input to the functions of the calculation, the one that closes it included. */
export interface CountedInput<Result> {
  /** The names of the called functions, in order. */
  readonly calls: readonly string[];
  /** The function the input was stopped at; undefined when it ended before. */
  readonly stoppedAt?: string;
  /** What the input returned; undefined when it was stopped. */
  readonly result?: Result;
}

/** The input that runs now. */
let running:
  | { calls: string[]; stopAt: number; stayOpen: boolean; stoppedAt?: string }
  | undefined;

/** Count a call. The chosen one stops the input, and so does every later one, whoever catches the error. */
function countCall(name: string): void {
  if (!running || name === EMPTY) return;
  if (name === UNDO) return void (running = undefined);
  running.calls.push(name);
  if (running.calls.length > running.stopAt) {
    running.stoppedAt ??= name;
    throw STOPPED;
  }
  if (name === CLOSE && !running.stayOpen) running = undefined;
}

/**
 * Replace every function the modules of the calculation export by one that counts the call first. The modules call each
 * other through their exports, so an input can be stopped at the entry of each.
 * @throws Error when a function that is counted another way is not among them.
 */
export async function countCalculationCalls(): Promise<void> {
  const names = new Set<string>();
  const files = readdirSync(CALCULATE, { recursive: true, encoding: 'utf8' });
  for (const file of files) {
    if (!file.endsWith('.ts') || /__(tests|benchmarks)__/.test(file)) continue;
    const module = await import(/* @vite-ignore */ resolve(CALCULATE, file));
    for (const [name, member] of Object.entries(module)) {
      if (typeof member !== 'function' || isClass(member)) continue;
      const counted = function (this: unknown, ...args: unknown[]): unknown {
        countCall(name);
        return member.apply(this, args);
      };
      Object.defineProperty(module, name, {
        configurable: true,
        enumerable: true,
        get: () => counted,
      });
      names.add(name);
    }
  }
  for (const name of [UNDO, EMPTY, CLOSE])
    if (!names.has(name)) throw new Error('not found: ' + name);
}
const isClass = (member: Function): boolean =>
  Function.prototype.toString.call(member).startsWith('class');

/**
 * Run an input and count its calls.
 * @param run - Gives the form the input.
 * @param isFirst - Whether it is the first of its form, which can be given up after it closed as well.
 * @param stopAt - How many calls to let pass before the one to stop at; all by default.
 * @returns The calls and what `run` returned.
 * @throws Any error but the one of the stop.
 */
export function runCounted<Result>(
  run: () => Result,
  isFirst: boolean,
  stopAt = Infinity,
): CountedInput<Result> {
  const input: NonNullable<typeof running> = {
    calls: [],
    stopAt,
    stayOpen: isFirst,
  };
  running = input;
  try {
    const result = run();
    return { calls: input.calls, stoppedAt: input.stoppedAt, result };
  } catch (error) {
    if (error !== STOPPED) throw error;
    return { calls: input.calls, stoppedAt: input.stoppedAt };
  } finally {
    running = undefined;
  }
}
