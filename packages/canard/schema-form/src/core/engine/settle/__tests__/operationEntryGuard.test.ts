import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import {
  dispatchBatch,
  dispatchClear,
  dispatchContextChange,
  dispatchInsert,
  dispatchMount,
  dispatchPop,
  dispatchPush,
  dispatchRemove,
  dispatchResetForm,
  dispatchResetSubtree,
  dispatchSetValue,
  dispatchUpdate,
} from '../../write';
import * as oldArray from '../arrangeFieldNodeItems/arrangeFieldNodeItems';
import * as oldMount from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as oldContext from '../utils/context/changeFieldNodeContext';
import { SettlementRecord } from '../publish/utils/record/SettlementRecord';
import * as oldFormReset from '../utils/reset/resetFieldNodeForm';
import * as oldSubtreeReset from '../utils/reset/resetFieldNodeSubtree';
import * as oldFinish from '../utils/settlement/finishSettlement';
import * as oldWrite from '../utils/write/writeFieldNode';

it('routes every public settlement family to exactly one writer of installed sources', () => {
  const { root, runtime } = createDispatchTree({
    type: 'object',
    properties: {
      rows: { type: 'array', items: { type: 'number' } },
      value: { type: 'number', controls: { derived: '@.value' } },
    },
  });
  const legacy = [
    vi.spyOn(oldArray, 'arrangeFieldNodeItems'),
    vi.spyOn(oldContext, 'changeFieldNodeContext'),
    vi.spyOn(oldMount, 'loadFieldNodeAtMount'),
    vi.spyOn(oldFormReset, 'resetFieldNodeForm'),
    vi.spyOn(oldSubtreeReset, 'resetFieldNodeSubtree'),
    vi.spyOn(oldFinish, 'finishSettlement'),
    vi.spyOn(oldWrite, 'writeFieldNode'),
  ];
  try {
    dispatchMount(root, { rows: [1], value: 0 });
    const rows = root.__childrenByName__?.rows;
    const value = root.__childrenByName__?.value;
    const record = runtime.settlementState;
    if (!rows || !value || !(record instanceof SettlementRecord))
      throw Error('Expected the public mount to create the semantic store');
    const { sources } = record.state;
    const writes: string[] = [];
    const install = sources.set.bind(sources);
    const remove = sources.delete.bind(sources);
    const capture = () =>
      writes.push(
        new Error().stack
          ?.split('\n')
          .find((line) => /commit\/utils\/state\/[\w-]+\.ts/.test(line))
          ?.match(/commit\/utils\/state\/([\w-]+)\.ts/)?.[1] ?? 'unknown',
      );
    const set = vi.spyOn(sources, 'set').mockImplementation((slot, source) => {
      capture();
      return install(slot, source);
    });
    const del = vi.spyOn(sources, 'delete').mockImplementation((slot) => {
      capture();
      return remove(slot);
    });
    try {
      for (const run of [
        () => dispatchSetValue(value, 1),
        () =>
          dispatchSetValue(value, (previous: unknown) => Number(previous) + 1),
        () => dispatchPush(rows, 2),
        () => dispatchInsert(rows, 0, 3),
        () => dispatchUpdate(rows, 1, 4),
        () => dispatchRemove(rows, 0),
        () => dispatchPop(rows),
        () => dispatchClear(rows),
        () => dispatchContextChange(root, { value: 5 }),
        () => dispatchResetSubtree(rows),
        () => dispatchResetForm(root, { rows: [6], value: 7 }),
        () =>
          dispatchBatch(root, () => {
            dispatchSetValue(rows, [8, 9]);
            dispatchSetValue(root.__childrenByName__?.value ?? value, 6);
          }),
      ]) {
        writes.length = 0;
        run();
        expect(new Set(writes)).toEqual(new Set(['closeSettlement']));
      }
      expect(runtime.settlementState).toBe(record);
      for (const spy of legacy) expect(spy).not.toHaveBeenCalled();
    } finally {
      set.mockRestore();
      del.mockRestore();
    }
  } finally {
    for (const spy of legacy) spy.mockRestore();
  }
});
