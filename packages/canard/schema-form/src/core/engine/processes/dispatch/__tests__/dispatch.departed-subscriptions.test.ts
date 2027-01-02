import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { ArrayNode, FieldNode } from '@/schema-form/core';

const open = () =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: { type: 'object', properties: { k: { type: 'number' } } },
        },
      },
    },
    defaultValue: { rows: [] },
  });
/** Nodes the form keeps subscriptions for. */
const countObserved = (root: FieldNode): number =>
  Reflect.get(root, 'runtime').listeners?.size ?? 0;

// filid:contract subscription-registration
it('keeps no subscription of a node that left', () => {
  const root = open() as unknown as FieldNode;
  const rows = root.find('/rows') as ArrayNode;
  const cleanups = [];
  for (let count = 0; count < 5; count++) {
    rows.push({ k: count });
    const row = rows.children![0];
    cleanups.push(
      row.subscribe(() => {}),
      row.find('./k')!.subscribe(() => {}),
    );
    rows.remove(0);
  }
  expect(countObserved(root)).toBe(0);

  rows.push({ k: 1 });
  let events = 0;
  root.find('/rows/0/k')!.subscribe(() => events++);
  for (const cleanup of cleanups) cleanup();
  expect(countObserved(root)).toBe(1);
  (root.find('/rows/0/k') as FieldNode & { type: 'number' }).setValue(2);
  expect(events).toBe(1);
});

it('registers no subscription on a node that left', () => {
  const root = open() as unknown as FieldNode;
  const rows = root.find('/rows') as ArrayNode;
  rows.push({ k: 1 });
  const row = rows.children![0];
  rows.remove(0);
  row.subscribe(() => {})();
  row.subscribe(() => {});
  expect(countObserved(root)).toBe(0);
});

it('keeps each registration of one listener until its own cleanup', () => {
  const root = open() as unknown as FieldNode;
  const rows = root.find('/rows') as ArrayNode;
  let events = 0;
  const listener = () => {
    events++;
  };
  const cleanups = [rows.subscribe(listener), rows.subscribe(listener)];
  const countEvents = () => {
    events = 0;
    rows.push({ k: 1 });
    return events;
  };
  expect(countEvents()).toBe(2);
  cleanups[0]();
  cleanups[0]();
  expect(countEvents()).toBe(1);
  cleanups[1]();
  expect(countEvents()).toBe(0);
});
