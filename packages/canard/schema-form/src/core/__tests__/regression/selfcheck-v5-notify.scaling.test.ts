import { describe, expect, it } from 'vitest';

import { FieldNodeEventType } from '@/schema-form/core/engine';

import { makeFieldNodeTree } from '../makeFieldNodeTree';
import { requireNode } from './fixtures/selfcheck-v5-notify.setup';

// filid:contract factory-single-path
describe('selfcheck-v5 notification ports', () => {

  it('selfcheck-v5.mjs:712 batches 1000 writes into one commit and one delivery wave', () => {
    const properties = Object.fromEntries(
      Array.from({ length: 1000 }, (_, index) => [`f${index}`, { type: 'string' }]),
    );
    const { root, runtime } = makeFieldNodeTree({
      type: 'object',
      properties,
    });
    root.setValue({});
    let changes = 0;
    let deliveries = 0;
    Reflect.set(runtime, 'onChange', () => {
      changes += 1;
    });
    for (let index = 0; index < 1000; index += 1)
      requireNode(root, `/f${index}`).subscribe(() => {
        deliveries += 1;
      });
    const revision = root.revision(FieldNodeEventType.UpdateValue);
    root.batch(() => {
      for (let index = 0; index < 1000; index += 1)
        requireNode(root, `/f${index}`).setValue(`v${index}`);
    });
    expect(root.revision(FieldNodeEventType.UpdateValue)).toBe(revision + 1);
    expect([changes, deliveries]).toEqual([1, 1000]);
    root.batch(() => {
      root.batch(() => {
        for (let index = 0; index < 500; index += 1)
          requireNode(root, `/f${index}`).setValue(`w${index}`);
      });
      root.batch(() => {
        for (let index = 500; index < 1000; index += 1)
          requireNode(root, `/f${index}`).setValue(`w${index}`);
      });
    });
    expect([changes, deliveries]).toEqual([2, 2000]);
  });
});
