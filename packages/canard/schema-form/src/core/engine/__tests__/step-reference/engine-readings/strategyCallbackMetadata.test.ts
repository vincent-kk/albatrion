import { expect, it } from 'vitest';

import { createEngine } from '../../differential-probe/engine/createEngine';
import { runBoundary } from '../../differential-probe/engine/runBoundary';
import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { readPublicStrategySchema } from './fixtures/strategy/readPublicStrategySchema';
import type { StrategyHistory } from './fixtures/strategy/types';

/** The force write leaves a branch view while the successful callback retains Opaque. */
const form: StrategyHistory = {
  name: 'failed solve callback schema',
  schema: {
    type: 'object',
    properties: {
      force: { type: 'boolean' },
      loop: { type: 'boolean' },
      p: {
        type: 'object',
        title: 'Branch',
        properties: { x: { type: 'number' } },
      },
    },
    allOf: [
      {
        controls: { active: './force || (./loop && ./p/x === 2)' },
        properties: { p: { title: 'Opaque', options: { terminal: true } } },
      },
    ],
  },
  data: { force: true, loop: true, p: { x: '2' } },
  operations: [{ path: '/force', value: false }],
  boundaries: 2,
};

it.each(['/p', { terminalOptionAt: '/p' }])(
  'compares the successful callback metadata of %j after a failed solve',
  (address) => {
    const observed = compareStrategyHistory({
      ...form,
      metadataPaths: [address],
    });
    expect(observed.comparedCount).toBe(2);
    expect(
      observed.differences.filter(
        ({ channel }) =>
          channel === 'callbackSchema' || channel === 'terminalOption',
      ),
    ).toStrictEqual([]);
  },
);

it('publishes the diagnostic field schema after a failed solve', () => {
  const engine = createEngine(form);
  runBoundary(engine, { kind: 'load', value: form.data }, true, undefined);
  const node = engine.root.find('/p');
  if (!node) throw Error('Expected /p to mount');
  expect(readPublicStrategySchema(node)).toMatchObject({ title: 'Opaque' });
  const failed = runBoundary(
    engine,
    { path: '/force', value: false },
    false,
    undefined,
  );
  expect(failed.exit.threw).toBe(true);
  expect(readPublicStrategySchema(node)).toMatchObject({ title: 'Branch' });
});
