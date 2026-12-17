import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../structures/record';
import { dispatchMount, dispatchSetValue } from '../../dispatch';
import { countOperationVisits } from './fixtures/countOperationVisits';

// filid:contract settle-write-traversal
describe('settlement traversal', () => {
  const fields = Object.fromEntries(
    Array.from({ length: 50 }, (_, index) => [
      `field${index}`,
      { type: 'string' },
    ]),
  );

  it('SETTLE-047 publishes the full shape for a whole write and keeps an untouched sibling revision', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        left: { type: 'object', properties: fields },
        right: { type: 'object', properties: fields },
      },
    });
    dispatchMount(root, { left: {}, right: {} });
    const { left, right } = root.__childrenByName__ ?? {};
    if (!left || !right) throw Error('Expected both branches');
    const revision = right.__revisionLedger__[FieldNodeEventType.UpdateValue];
    const observed = countOperationVisits(() =>
      dispatchSetValue(left, { field0: 'changed' }),
    );
    expect(right.__revisionLedger__[FieldNodeEventType.UpdateValue]).toBe(
      revision,
    );
    expect(observed).toEqual({ sourceReads: 1, recordVisits: 103 });
  });
});
