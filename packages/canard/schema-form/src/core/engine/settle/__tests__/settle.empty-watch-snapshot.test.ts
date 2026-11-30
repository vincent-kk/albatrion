import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { WriteOption } from '../../types/value';
import * as derived from '../../utils/cache/derivedRecords';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import { readFieldNodeWatchValues } from '../utils/controls/readFieldNodeWatchValues';
import { captureDetachedFieldNodeReads } from '../utils/detached/captureDetachedFieldNodeReads';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-empty-watch-snapshot
describe('watch-free exit snapshots', () => {
  it('does not create a watch witness or value memo when the whole blueprint has no watch', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: { field: { type: 'string' } },
    });
    loadFieldNodeAtMount(root, { field: 'kept' }, WriteOption.Overwrite);
    const field = root.__childrenByName__!.field;
    expect(root.runtime.blueprint.capabilities.hasWatch).toBe(false);
    const lookup = vi.spyOn(derived, 'getHostDerived');
    captureDetachedFieldNodeReads(field, {
      schema: field.__schema__.schema,
      outputValue: root.__outputValue__,
    });
    expect(lookup.mock.calls.filter(([owner]) => owner === field)).toHaveLength(
      0,
    );
    expect(field.__watchValues__).toBeUndefined();
    expect(field.__detachedReads__).toBeDefined();
    field.isDetached = true;
    const empty = readFieldNodeWatchValues(field);
    expect(empty).toEqual([]);
    expect(Object.isFrozen(empty)).toBe(true);
  });

  it('leaves an existing empty watch memo unchanged on a watch-free exit', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: { field: { type: 'string' } },
    });
    loadFieldNodeAtMount(root, { field: 'kept' }, WriteOption.Overwrite);
    const field = root.__childrenByName__!.field;
    const empty = readFieldNodeWatchValues(field, {
      schema: field.__schema__.schema,
      outputValue: root.__outputValue__,
    });
    const memo = field.__watchValues__;
    expect(memo?.values).toBe(empty);
    captureDetachedFieldNodeReads(field, {
      schema: field.__schema__.schema,
      outputValue: root.__outputValue__,
    });
    expect(field.__watchValues__).toBe(memo);
    field.isDetached = true;
    expect(readFieldNodeWatchValues(field)).toBe(empty);
  });

  it('replaces a previous nonempty memo when the committed snapshot watch list is empty', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'number' },
        field: { type: 'string', controls: { watch: ['../source'] } },
      },
    });
    loadFieldNodeAtMount(
      root,
      { source: 7, field: 'kept' },
      WriteOption.Overwrite,
    );
    const field = root.__childrenByName__!.field;
    const previous = readFieldNodeWatchValues(field);
    expect(previous).toEqual([7]);
    expect(root.runtime.blueprint.capabilities.hasWatch).toBe(true);
    captureDetachedFieldNodeReads(field, {
      schema: { type: 'string', controls: { watch: [] } },
      outputValue: root.__outputValue__,
    });
    field.isDetached = true;
    expect(readFieldNodeWatchValues(field)).toEqual([]);
    expect(previous).toEqual([7]);
  });

  it('retains nonempty snapshot values after the live source changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'number' },
        field: { type: 'string', controls: { watch: ['../source'] } },
      },
    });
    loadFieldNodeAtMount(
      root,
      { source: 7, field: 'kept' },
      WriteOption.Overwrite,
    );
    const field = root.__childrenByName__!.field;
    captureDetachedFieldNodeReads(field, {
      schema: field.__schema__.schema,
      outputValue: root.__outputValue__,
    });
    field.isDetached = true;
    const captured = readFieldNodeWatchValues(field);
    root.__outputValue__ = { source: 19, field: 'next' };
    expect(readFieldNodeWatchValues(field)).toBe(captured);
    expect(captured).toEqual([7]);
    expect(Object.isFrozen(captured)).toBe(true);
  });
});
