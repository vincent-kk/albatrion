import type { Raw } from '../algebra';
import { createWaveForm } from '../waveForm';
import { MODEL_HOST } from './modelHost';
import { toAddress, toInput } from './sceneInput';

/** An executable case of the model with the settled own readings it checks. */
export interface ModelCase {
  /** File under `models/Checks` and the name of its case. */
  readonly source: string;
  readonly schema: Raw;
  readonly initial: Raw;
  readonly watch: readonly (readonly (string | number)[])[];
  readonly steps: readonly Record<string, Raw>[];
  readonly rows: readonly (readonly Raw[])[];
}

/** A plain number field. */
export const number = { type: 'number' };
/** Show a field while its sibling `on` is 1. */
export const whenOn = { active: '../on === 1' };
/** A number field with an `inject` function. */
export const injecting = (inject: (value: any, context: any) => unknown) => ({
  type: 'number',
  controls: { inject },
});
/** Hold while the object has `on` equal to 1. */
export const ifOn = {
  type: 'object',
  required: ['on'],
  properties: { on: { const: 1 } },
};

/**
 * Settle a case in the reference.
 * @param entry - Case to replay; every step must settle.
 * @returns The own readings of the watched fields after the load and after each step.
 */
export function replayModelCase({
  schema,
  initial,
  watch,
  steps,
}: ModelCase): Raw[][] {
  const form = createWaveForm(schema, initial, MODEL_HOST, 6);
  const read = () =>
    watch.map((path) => {
      const { isActive, own } = form.read(toAddress(path));
      return isActive ? own : 'off';
    });
  const settled = [read()];
  for (const step of steps) {
    const outcome = form.submit(toInput(step));
    if ('failure' in outcome) throw new Error(outcome.failure);
    settled.push(read());
  }
  return settled;
}
