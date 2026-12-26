import { expect, it, vi } from 'vitest';

import * as edge from './engine/readEdge';
import { spySettlement } from './engine/spySettlement';
import { runForm } from './runForm';

it('compares a reference value edge with its own subscriptions', () => {
  const spies = spySettlement();
  const readEdge = vi.spyOn(edge, 'readEdge');
  try {
    const observed = runForm(
      {
        name: 'subscribed string write',
        schema: { type: 'object', properties: { x: { type: 'string' } } },
        data: { x: 'a' },
        operations: [{ path: '/x', value: 'b' }],
      },
      spies,
    );
    expect(
      observed.differences.filter(
        ({ channel, path }) => channel === 'edge values' && path === '/x',
      ),
    ).toStrictEqual([]);
    expect(readEdge.mock.results[1]?.value.values.has('/x')).toBe(true);
  } finally {
    readEdge.mockRestore();
    spies.restore();
  }
});

it('replays each saved output and compares the engine fixed point', () => {
  const spies = spySettlement();
  try {
    const observed = runForm({
      name: 'reload own saved output',
      schema: { type: 'object', properties: { x: { type: 'string' } } },
      data: { x: 'a' },
      operations: [{ kind: 'reload-output' }],
    }, spies);
    expect(observed.operations).toBe(2);
    expect(observed.differences.filter(({ channel }) => channel === 'saved output')).toStrictEqual([]);
  } finally {
    spies.restore();
  }
});
