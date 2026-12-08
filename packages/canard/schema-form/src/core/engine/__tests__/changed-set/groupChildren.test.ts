// Design 4 section 5 scene f: a virtual group's children. A member that holds no value leaves:
// the group's tuple keeps its content while its `children` list shrinks, so the group's record
// changes through the edge design 4 sentence 9 adds.
import { expect, it, vi } from 'vitest';

import { mountForm } from './fixtures/corpus/mountForm';
import { requireAt } from './fixtures/corpus/writeAt';
import { readPointer } from './fixtures/journal/observeJournal';
import { disarmEngineProbe, engineProbe } from './fixtures/probe/engineProbe';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

it('pins the tuple, the children and the records when an empty member leaves its group', async () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
  const root = mountForm(
    {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        a: { type: 'string', controls: { active: '../on' } },
        b: { type: 'string' },
      },
      options: { virtual: { pair: { fields: ['a', 'b'] } } },
    },
    { on: true, b: 'y' },
  );
  await tick();
  const pair = requireAt(root, '/pair');
  const before = {
    value: pair.value,
    children: (pair.children ?? []).map(({ name }) => String(name)),
  };
  const delivered: string[][] = [];
  const recorded: string[] = [];
  engineProbe.onDelivery = (paths) => delivered.push([...paths]);
  engineProbe.onSolve = ({ result, computed }) => {
    if (result.kind !== 'solved') return;
    for (const reading of result.view.fields.values())
      if (readPointer(reading) === '/pair')
        recorded.push(computed.has('/pair') ? 'computed' : 'not computed');
  };
  try {
    requireAt(root, '/on').setValue(false);
    await tick();
  } finally {
    disarmEngineProbe();
  }
  expect({
    before,
    after: {
      value: pair.value,
      isSameValue: Object.is(pair.value, before.value),
      children: (pair.children ?? []).map(({ name }) => String(name)),
    },
    recorded,
    delivered,
  }).toEqual({
    before: { value: [undefined, 'y'], children: ['a', 'b'] },
    // The published tuple is the same object; only the children list tells the change.
    after: { value: [undefined, 'y'], isSameValue: true, children: ['b'] },
    recorded: ['computed'],
    delivered: [['', '/on', '/pair']],
  });
});
