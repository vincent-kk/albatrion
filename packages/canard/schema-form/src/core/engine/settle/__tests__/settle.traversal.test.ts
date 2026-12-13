import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../record';
import { FieldNodeWriteKind } from '../../types/value';
import { dispatchMount, dispatchSetValue } from '../../write';
import { countOperationVisits } from './fixtures/countOperationVisits';

// filid:contract settle-write-traversal
describe('settlement traversal', () => {
  const fields = Object.fromEntries(
    Array.from({ length: 50 }, (_, index) => [
      `field${index}`,
      { type: 'string' },
    ]),
  );

  it('SETTLE-047 solves and publishes the active shape after a leaf write', () => {
    const { root } = createDispatchTree({ type: 'object', properties: fields });
    dispatchMount(root, {});
    const leaf = root.__childrenByName__?.field0;
    if (!leaf) throw Error('Expected the written field');
    const observed = countOperationVisits(() =>
      dispatchSetValue(leaf, 'changed', undefined, FieldNodeWriteKind.Input),
    );
    expect(root.__outputValue__).toEqual({ field0: 'changed' });
    expect(observed).toEqual({ sourceReads: 1, recordVisits: 51 });
  });

  it('SETTLE-047 includes the gate layout beside 50 unrelated leaf declarations', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        ...fields,
        flag: { type: 'boolean' },
        guarded: { type: 'string', controls: { active: '../flag' } },
      },
    });
    dispatchMount(root, { flag: false });
    const leaf = root.__childrenByName__?.field49;
    if (!leaf) throw Error('Expected the written field');
    const observed = countOperationVisits(() =>
      dispatchSetValue(leaf, 'changed', undefined, FieldNodeWriteKind.Input),
    );
    expect(root.__outputValue__).toEqual({ flag: false, field49: 'changed' });
    // Gate repair shares the installed bindings and reads only the written source.
    expect(observed).toEqual({ sourceReads: 1, recordVisits: 52 });
  });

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
