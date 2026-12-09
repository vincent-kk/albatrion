import { WriteOption } from '../../../../types/value';
import { mountForm } from '../corpus/mountForm';
import type { CorpusScene, CorpusStep } from '../corpus/types';
import { writeAt } from '../corpus/writeAt';

/** Errors the failing scenes' writes threw, in order; a test empties it before its run. */
export const thrown: string[] = [];

/** A step whose throw is recorded instead of ending the scene. */
export const catchingThrow = ([label, run]: CorpusStep): CorpusStep => [
  label,
  (root) => {
    try {
      run(root);
    } catch (error) {
      thrown.push(`${label} threw ${error instanceof Error ? error.message : String(error)}`);
    }
  },
];

/** A loop that never converges once on: the write that turns it on fails its Solve. */
const failure = (): CorpusScene => ({
  name: 'F a diverging loop turned on, then unrelated writes, then turned off',
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          u: { type: 'string' },
          x: { type: 'number', controls: { derived: '../on ? (../y ?? 0) + 1 : 0' } },
          y: { type: 'number', controls: { derived: '../on ? (../x ?? 0) + 1 : 0' } },
        },
      },
      { on: false, u: '' },
    ),
  steps: [
    catchingThrow(writeAt('/on', true)),
    catchingThrow(writeAt('/u', 'a')),
    catchingThrow(writeAt('/on', false)),
    catchingThrow(writeAt('/u', 'b')),
  ],
});

/** A write whose value makes a loop diverge, an unrelated failing write, then a batch that repairs it and gates g off. */
const transientFailure = (): CorpusScene => ({
  name: 'F2 a value that makes a loop diverge, then a batch that repairs it and gates g off',
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          n: { type: 'number' },
          k: { type: 'number' },
          u: { type: 'string' },
          g: { type: 'string', controls: { active: '../k === 0' } },
          x: { type: 'number', controls: { derived: '../n === 1 ? (../y ?? 0) + 1 : 0' } },
          y: { type: 'number', controls: { derived: '../n === 1 ? (../x ?? 0) + 1 : 0' } },
        },
      },
      { n: 0, k: 0, u: '', g: 'g' },
    ),
  steps: [
    catchingThrow(writeAt('/n', 1)),
    catchingThrow(writeAt('/u', 'a')),
    catchingThrow(['/n <- 0 and /k <- 1 in one batch', (root) =>
      root.batch!(() => {
        root.find('/n')!.setValue(0);
        root.find('/k')!.setValue(1);
      })]),
    catchingThrow(writeAt('/u', 'b')),
  ],
});

/** A mode change in the Solve that gates g off. */
const modeChangeDeparture = (): CorpusScene => ({
  name: 'M a mode change in the Solve that gates g off',
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          src: { type: 'number' },
          d: { type: 'number', controls: { derived: '../src + 1' } },
          g: { type: 'string', controls: { active: '../src < 3' } },
        },
      },
      { src: 1, g: 'g' },
    ),
  steps: [
    writeAt('/src', 2, WriteOption.DisableAutomaticWrites),
    writeAt('/src', 3, WriteOption.EnableAutomaticWrites),
  ],
});

/** The mode-change scene of proposition P13. */
const modeChange = (): CorpusScene => ({
  name: 'P13 automatic writes off, then on',
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          src: { type: 'number' },
          d: { type: 'number', controls: { derived: '../src + 1' } },
        },
      },
      { src: 1 },
    ),
  steps: [
    writeAt('/src', 2, WriteOption.DisableAutomaticWrites),
    writeAt('/src', 3, WriteOption.EnableAutomaticWrites),
    writeAt('/src', 4),
  ],
});

/**
 * Scenes whose Solves hold nothing: two mode changes, and two loops that fail their Solves.
 * @returns The scenes by name
 */
export function createFailureScenes(): Record<'modeChange' | 'modeChangeDeparture' | 'failure' | 'transientFailure', CorpusScene> {
  return {
    modeChange: modeChange(),
    modeChangeDeparture: modeChangeDeparture(),
    failure: failure(),
    transientFailure: transientFailure(),
  };
}
