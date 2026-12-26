import {
  ABSENT,
  type BoundaryScene,
  type Observation,
  type SceneMode,
  type SceneStep,
} from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import { type ChainKind, createChainForm } from './createChainForm';
import type { RequirementEntry } from './types';

/** The chain lengths every kind is checked at. */
export const CHAIN_LENGTHS = [26, 65];

/** The chain kinds, in sheet order. */
export const CHAIN_KINDS: readonly ChainKind[] = [
  'gate',
  'default',
  'derived',
  'mixed',
];

/** The head write after the load and what it leaves at the last link; `default` has none, since a default fills once. */
const HEAD_WRITES: Readonly<
  Record<
    ChainKind,
    { step: SceneStep; last: (length: number) => unknown } | undefined
  >
> = {
  gate: { step: { set: '/g0', value: undefined }, last: () => ABSENT },
  default: undefined,
  derived: { step: { set: '/f0', value: 5 }, last: (length) => 5 + length },
  mixed: { step: { set: '/q0', value: undefined }, last: () => 'v' },
};

/** The head write and a fresh load of the resulting mixed chain sources. */
const MIXED_MODES: readonly SceneMode[] = ['sequential', 'fresh'];

/** Chain scenes that read only their own load and head write. */
const SEQUENTIAL_ONLY: readonly SceneMode[] = ['sequential'];

/** The readings of a settlement that does not end in the budget error. */
const SETTLED = { thrown: [], budget: undefined, iterations: undefined };

/**
 * The chain scene of one kind and length: the load, then the head write, each read for the budget error, the first link and the last link.
 * @param kind - The declaration kind of every link
 * @param length - The number of dependent steps
 * @returns Required load and head-write readings, with the mixed chain also loaded fresh from its final sources
 */
export const createChainScene = (
  kind: ChainKind,
  length: number,
): BoundaryScene => {
  const form = createChainForm(kind, length);
  const firstLink = createChainForm(kind, 1);
  const write = HEAD_WRITES[kind];
  const probes = [
    'thrown',
    'budget',
    'iterations',
    `value ${firstLink.last}`,
    `value ${form.last}`,
  ];
  const base = {
    id: `requirements/chain-${kind}-${length}`,
    origin: `A ${kind} chain of ${length} dependent steps settles`,
    schema: form.schema,
    load: form.load,
    steps: write ? [{ note: 'load' }, write.step] : [],
    probes,
    modes: kind === 'mixed' ? MIXED_MODES : SEQUENTIAL_ONLY,
  };
  const expected: Observation = write
    ? {
        'load: thrown': [],
        'load: budget': undefined,
        'load: iterations': undefined,
        [`load: value ${firstLink.last}`]: firstLink.settled,
        [`load: value ${form.last}`]: form.settled,
        ...SETTLED,
        [`value ${firstLink.last}`]: write.last(1),
        [`value ${form.last}`]: write.last(length),
      }
    : {
        ...SETTLED,
        [`value ${firstLink.last}`]: firstLink.settled,
        [`value ${form.last}`]: form.settled,
      };
  return {
    ...base,
    state: 'expected',
    expected,
    // A default is given once, when its field appears, so no later default starts the next link.
    ...(kind === 'default' && {
      decided: {
        sequential: {
          ...SETTLED,
          [`value ${firstLink.last}`]: undefined,
          [`value ${form.last}`]: undefined,
        },
      },
    }),
  };
};

/** Family 3 of the settlement requirement sheet: chains of every kind and length (frame invariants S1 and S4). */
export const chainLengthEntries: readonly RequirementEntry[] =
  CHAIN_KINDS.flatMap((kind) =>
    CHAIN_LENGTHS.map((length) => ({
      line: `chain-lengths/${kind}-${length}-settles`,
      scene: createChainScene(kind, length),
    })),
  );
