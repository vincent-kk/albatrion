import { expect, it } from 'vitest';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { atOrBelow } from '../../../__tests__/step-reference/atOrBelow';
import { defaultDependencies } from '../../../__tests__/step-reference/defaultDependencies';
import { defaultReadinessCases } from '../../../__tests__/step-reference/fixtures/defaultReadinessCases';
import { solve } from '../solve';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';
import { replayReferenceSolve } from './reference/replayReferenceSolve';

const { step } = await import('../../../__tests__/step-reference/step');

it.each(defaultReadinessCases.flat())('$title', ({ schema, load, write }) => {
  const loadOperation = { kind: 'load', value: load ?? {} } as const;
  const state = write
    ? step(schema, undefined, loadOperation).state
    : undefined;
  let compared = false;
  recordFirstReferenceSolves(
    () => step(schema, state, write ?? loadOperation),
    (incoming, facts) => {
      const { input, solution, after } = replayReferenceSolve(
        schema,
        incoming,
        facts,
      );
      expect(solution.error).toBeUndefined();
      const result = solve(input);
      if (result.kind !== 'solved')
        throw new Error('Expected a complete solution');
      const reads = defaultDependencies(
        after,
        after,
        solution,
        facts.loadInitial,
      );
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
      const actual = result.view.defaultDependencies.map(
        ({ waiting, prerequisite }) =>
          JSON.stringify([
            waiting.reduce<string>(appendSegment, ''),
            prerequisite.reduce<string>(appendSegment, ''),
          ]),
      );
      expect(actual.sort()).toEqual(expected.sort());
      compared = true;
    },
  );
  expect(compared).toBe(true);
});
