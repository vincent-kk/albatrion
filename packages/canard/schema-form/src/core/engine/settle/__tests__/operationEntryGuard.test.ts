import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { FieldNodeState } from '../../types/state';
import {
  dispatchBatch,
  dispatchClear,
  dispatchClearSubtreeState,
  dispatchContextChange,
  dispatchInsert,
  dispatchMount,
  dispatchPop,
  dispatchPush,
  dispatchRemove,
  dispatchResetForm,
  dispatchResetSubtree,
  dispatchSetState,
  dispatchSetSubtreeState,
  dispatchSetValue,
  dispatchUpdate,
  dispatchWriteInput,
} from '../../write';
import * as oldArray from '../arrangeFieldNodeItems/arrangeFieldNodeItems';
import * as oldMount from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as oldContext from '../utils/context/changeFieldNodeContext';
import { SettlementRecord } from '../utils/modelState/SettlementRecord';
import * as oldFormReset from '../utils/reset/resetFieldNodeForm';
import * as oldSubtreeReset from '../utils/reset/resetFieldNodeSubtree';
import * as oldFinish from '../utils/settlement/finishSettlement';
import * as oldWrite from '../utils/write/writeFieldNode';

/** Members of the settlement state that persist between operations and are written whole. */
const SCALAR_MEMBERS = [
  'context',
  'loadSnapshot',
  'baseline',
  'diagnostic',
  'nextInstance',
  'resolvers',
  'disableAutomaticWrites',
  'unsetOnInactive',
] as const;

/**
 * Name the engine file that performed the write in progress.
 * @returns Engine-relative path of the innermost product frame, or `unknown`
 */
const readWriter = () =>
  new Error().stack
    ?.split('\n')
    .map((line) => line.match(/core\/engine\/([\w/-]+)\.ts/)?.[1])
    .find((path) => path !== undefined && !path.includes('__tests__')) ??
  'unknown';

it('routes every public entry through the commit as the only writer of the settlement state', () => {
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
    const { state } = record;
    const writes: string[] = [];
    const capture = () => writes.push(readWriter());
    const spies = [state.sources, state.memory, state.retired].flatMap(
      (store: Map<unknown, unknown>) => {
        const install = store.set.bind(store);
        const remove = store.delete.bind(store);
        const clear = store.clear.bind(store);
        return [
          vi.spyOn(store, 'set').mockImplementation((key, value) => {
            capture();
            return install(key, value);
          }),
          vi.spyOn(store, 'delete').mockImplementation((key) => {
            capture();
            return remove(key);
          }),
          vi.spyOn(store, 'clear').mockImplementation(() => {
            capture();
            clear();
          }),
        ];
      },
    );
    const held = new Map<string, unknown>(
      SCALAR_MEMBERS.map((name) => [name, state[name]]),
    );
    for (const name of SCALAR_MEMBERS)
      Object.defineProperty(state, name, {
        configurable: true,
        enumerable: true,
        get: () => held.get(name),
        set: (value: unknown) => {
          capture();
          held.set(name, value);
        },
      });
    const valueNode = () => root.__childrenByName__?.value ?? value;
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
            dispatchSetValue(valueNode(), 6);
          }),
        () => dispatchSetState(valueNode(), { [FieldNodeState.Touched]: true }),
        () => dispatchWriteInput(valueNode(), 9),
        () =>
          dispatchSetSubtreeState(root, { [FieldNodeState.Edited]: true }),
        () => dispatchClearSubtreeState(root),
      ]) {
        writes.length = 0;
        run();
        expect(writes.length).toBeGreaterThan(0);
        for (const writer of new Set(writes))
          expect(writer).toMatch(/^settle\/commit\//);
        expect(state.refuseCallbackWrite).toBeUndefined();
      }
      expect(runtime.settlementState).toBe(record);
      for (const spy of legacy) expect(spy).not.toHaveBeenCalled();
    } finally {
      for (const spy of spies) spy.mockRestore();
      for (const name of SCALAR_MEMBERS)
        Object.defineProperty(state, name, {
          configurable: true,
          enumerable: true,
          writable: true,
          value: held.get(name),
        });
    }
  } finally {
    for (const spy of legacy) spy.mockRestore();
  }
});
