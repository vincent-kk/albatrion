// Design 4 section 4 slice 1: a handler context is built when a handler or a resolver asks, so on
// leaf-write and commit the number built does not grow with the form; it equals the handler and
// resolver calls of the measured operation.
import { expect, it } from 'vitest';

import { handlerContextCounts } from '../scale-table/fixtures/counts/countHandlerContexts';
import { measureScenario } from '../scale-table/fixtures/measureScenario';
import { requireNode } from '../scale-table/fixtures/scenarios/requireNode';
import type { Scenario } from '../scale-table/fixtures/scenarios/types';

/**
 * One write of `/b` fires its injection, which turns `/on` off, so `/a` departs in the same
 * operation through its authored resolver: one handler call and one resolver call.
 */
const handlerAndResolver: Scenario = {
  description:
    'one injectTo call and one departure resolver call in the measured write',
  schema: {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      a: {
        type: 'number',
        controls: { active: '../on', inactiveValue: (value: unknown) => value },
      },
      b: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) => (value === 1 ? { '../on': false } : {}),
        },
      },
    },
  },
  initialValue: { on: true, a: 1, b: 0 },
  prepare(root) {
    const b = requireNode(root, '/b');
    return () => b.setValue(1);
  },
};

it('builds one handler context per call when the operation calls a handler and a resolver', () => {
  handlerContextCounts.built = 0;
  handlerContextCounts.calls = 0;
  const counts = measureScenario(handlerAndResolver);
  if (counts === 'over the time cap') throw new Error(counts);
  expect(handlerContextCounts).toEqual({ built: 2, calls: 2 });
});
