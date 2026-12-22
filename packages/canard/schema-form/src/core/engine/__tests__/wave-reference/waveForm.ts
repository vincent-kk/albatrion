/** Transcribes `Form/Settlement` and `Contract/Scenario.lean`: bounded settlement of one form. */
import { type Address, type Fields, type Raw, readAt } from './algebra';
import { type Host, compileBlueprint } from './blueprint';
import type { Change } from './extras';
import { isLive } from './graph';
import {
  type ArrayEdit,
  editArray,
  editIndexed,
  editObject,
  loadState,
} from './inputs';
import { assembleOutput } from './output';
import {
  type Program,
  type State,
  advanceState,
  optionsAt,
  publishRoot,
  readState,
  requestWrites,
  viewRoot,
} from './program';
import { isSettled } from './program';

/** One caller input. */
export type FormInput =
  | { readonly type: 'reset' }
  | { readonly type: 'merge' | 'overwrite'; readonly value: Fields }
  | { readonly type: 'set'; readonly path: Address; readonly value: Raw }
  | {
      readonly type: 'array';
      readonly path: Address;
      readonly edit: ArrayEdit;
    };
/** One wave as a trace shows it. */
export interface Wave {
  readonly state: State;
  readonly derived: readonly Change[];
  readonly injected: readonly Change[];
  readonly isSettled: boolean;
}
/** Why an input was discarded. */
export type Failure = 'structure limit' | 'wave limit';
/** What an input did. A failed input leaves the form as it was. */
export type Outcome =
  | { readonly waves: readonly Wave[] }
  | { readonly failure: Failure };
/** How a field reads. */
export interface FieldReading {
  readonly isActive: boolean;
  /** What an input component reads. */
  readonly own: Raw;
  /** What expressions and the form output read. */
  readonly published: Raw;
}

/** Repeat waves until one changes nothing. */
function settle(
  program: Program,
  start: State | undefined,
  limit: number,
): Outcome {
  if (start === undefined) return { failure: 'structure limit' };
  const waves: Wave[] = [];
  let state = start;
  for (;;) {
    const reading = readState(program, state);
    const requests = requestWrites(program, state, reading);
    const isDone = isSettled(program, state, reading);
    waves.push({ state, ...requests, isSettled: isDone });
    if (isDone) return { waves };
    if (waves.length > limit) return { failure: 'wave limit' };
    const next = advanceState(program, state, reading, requests);
    if (next === undefined) return { failure: 'structure limit' };
    state = next;
  }
}

/** A form that follows the model. */
export interface WaveForm {
  /** Present when the initial load failed; the form then has no state. */
  readonly loaded: Outcome;
  readonly submit: (input: FormInput) => Outcome;
  readonly read: (path: Address, state?: State) => FieldReading;
  readonly output: () => Raw;
}
/**
 * Load a form in the reference.
 * @param document - Schema with functions in `controls.inject`.
 * @param initial - Initial data, kept for reset.
 * @param host - Conversions, validator and context.
 * @param limit - Most waves one input may take.
 */
export function createWaveForm(
  document: Raw,
  initial: Raw,
  host: Host,
  limit: number,
): WaveForm {
  const program = compileBlueprint(document, host);
  let current: State | undefined;
  const accept = (start: State | undefined): Outcome => {
    const outcome = settle(program, start, limit);
    if ('waves' in outcome)
      current = outcome.waves[outcome.waves.length - 1]!.state;
    return outcome;
  };
  const loaded = accept(loadState(program, initial));
  const present = (): State => {
    if (current === undefined) throw new Error('wave reference: no form');
    return current;
  };
  return {
    loaded,
    submit: (input) => {
      const state = present();
      if (input.type === 'reset') return accept(loadState(program, initial));
      if (input.type === 'array')
        return accept(editArray(program, state, input.path, input.edit));
      if (input.type !== 'set')
        return accept(
          editObject(program, state, {
            isMerge: input.type === 'merge',
            input: input.value,
          }),
        );
      if (input.path.some((step) => typeof step === 'number'))
        return accept(editIndexed(program, state, input.path, input.value));
      const value = input.path.reduceRight<Raw>(
        (child, step) => ({ [step]: child }),
        input.value,
      );
      return accept(
        editObject(program, state, { isMerge: true, input: value as Fields }),
      );
    },
    read: (path, state = present()) => {
      const { layout, extras, root } = state;
      const local = viewRoot(program, layout, extras, root);
      const isActive = isLive(layout, path);
      const source = isActive ? readAt(local, path) : undefined;
      return {
        isActive,
        own: assembleOutput(optionsAt(program, layout), path, source),
        published:
          source === undefined
            ? undefined
            : readAt(publishRoot(program, layout, local), path),
      };
    },
    output: () => {
      const { layout, extras, root } = present();
      const local = viewRoot(program, layout, extras, root);
      return publishRoot(program, layout, local);
    },
  };
}
