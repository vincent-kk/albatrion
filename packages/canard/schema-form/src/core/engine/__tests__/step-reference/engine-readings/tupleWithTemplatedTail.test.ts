import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';

import { tupleWithTemplatedTail } from '../fixtures/tupleWithTemplatedTail';

it('moves tail values over a fixed position and detaches the incompatible row on removal', () => {
  const { schema, initial } = tupleWithTemplatedTail;
  const { root, reports, thrownErrors } = startSceneRun({ schema }, initial);
  const rows = root.find('/rows');
  if (!isArrayNode(rows)) throw new Error('Expected array rows');
  const first = root.find('/rows/0');
  const crossed = root.find('/rows/1');
  const last = root.find('/rows/2');
  const crossedNote = root.find('/rows/1/note');
  const lastNote = root.find('/rows/2/note');
  expect(rows.remove(0)).toEqual({ on: true, note: 'n0' });
  expect(root.outputValue).toEqual({ rows: [{ on: false }, { on: true }] });
  expect(root.find('/rows/0')).not.toBe(first);
  expect(root.find('/rows/0')).not.toBe(crossed);
  expect(root.find('/rows/1')).toBe(last);
  expect(crossedNote).toMatchObject({ isDetached: true });
  expect(lastNote).toMatchObject({ isDetached: true });
  expect(thrownErrors).toEqual([]);
  expect(reports).toEqual([]);
});

it('inserts at a fixed position and rebinds its previous value to the tail', () => {
  const { root, reports, thrownErrors } = startSceneRun(
    {
      schema: {
        type: 'array',
        prefixItems: [{ type: 'string' }],
        items: { type: 'number' },
      },
    },
    ['9', 1, 2],
  );
  if (!isArrayNode(root)) throw new Error('Expected root array');
  const first = root.find('/0');
  const second = root.find('/1');
  expect(root.insert(0, '8')).toBe(4);
  expect(root.outputValue).toEqual(['8', 9, 1, 2]);
  expect(root.find('/0')).not.toBe(first);
  expect(root.find('/1')).not.toBe(first);
  expect(root.find('/2')).toBe(second);
  expect(thrownErrors).toEqual([]);
  expect(reports).toEqual([]);
});
