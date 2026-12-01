import { expect, it, vi } from 'vitest';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { atOrBelow } from '../../../__tests__/step-reference/atOrBelow';
import type { defaultDependencies } from '../../../__tests__/step-reference/defaultDependencies';
import { defaultReadinessCases } from '../../../__tests__/step-reference/fixtures/defaultReadinessCases';
import type { SolveInput } from '../../types/solve';
import { solve } from '../solve';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';
import { replayReferenceSolve } from './reference/replayReferenceSolve';

type ReadDependencies = typeof defaultDependencies;

let compare: ((reads: ReturnType<ReadDependencies>) => void) | undefined;

vi.mock(
  '../../../__tests__/step-reference/defaultDependencies',
  async (original) => {
    const actual = await original<{ defaultDependencies: ReadDependencies }>();
    const record: ReadDependencies = (...args) => {
      const reads = actual.defaultDependencies(...args);
      compare?.(reads);
      return reads;
    };
    return { ...actual, defaultDependencies: record };
  },
);

const { step } = await import('../../../__tests__/step-reference/step');

it.each(defaultReadinessCases.flat())(
  '$title',
  ({ schema, load, write, output }) => {
    const loadOperation = { kind: 'load', value: load ?? {} } as const;
    const state = write
      ? step(schema, undefined, loadOperation).state
      : undefined;
    let checkpoint: SolveInput | undefined;
    const capture: Parameters<typeof recordFirstReferenceSolves>[1] = (
      state,
      facts,
    ) => {
      checkpoint = replayReferenceSolve(schema, state, facts).input;
    };
    compare = (reads) => {
      if (!checkpoint)
        throw new Error('Expected a Solve before default choice');
      const result = solve(checkpoint);
      if (result.kind !== 'solved')
        throw new Error('Expected a complete solution');
      const expected = [...reads].flatMap(([waiting, paths]) =>
        [...reads.keys()].flatMap((prerequisite) =>
          waiting !== prerequisite &&
          [...paths].some(
            (path) =>
              atOrBelow(path, prerequisite) || atOrBelow(prerequisite, path),
          )
            ? [JSON.stringify([waiting, prerequisite])]
            : [],
        ),
      );
      const actual = result.view.defaultDependencies.flatMap(
        ({ waiting, prerequisite }) => {
          const from = waiting.reduce<string>(appendSegment, '');
          const to = prerequisite.reduce<string>(appendSegment, '');
          return reads.has(from) && reads.has(to)
            ? [JSON.stringify([from, to])]
            : [];
        },
      );
      expect(actual.sort()).toEqual(expected.sort());
    };
    try {
      const result = recordFirstReferenceSolves(
        () => step(schema, state, write ?? loadOperation),
        capture,
        undefined,
        capture,
      );
      expect(result.error).toBeUndefined();
      expect(result.readings.get('')?.output).toEqual(output);
    } finally {
      compare = undefined;
    }
  },
);
