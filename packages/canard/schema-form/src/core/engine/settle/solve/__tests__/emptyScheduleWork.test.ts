import { expect, it, vi } from 'vitest';

import { StoreOverlay } from '../../utils/sources/StoreOverlay';
import { settleEquations } from '../utils/graph/settleEquations';
import * as settling from '../utils/graph/settleLayout';
import * as resolving from '../utils/graph/settleLayout/resolveLayoutGraph';
import { openRegisterFixture } from './openRegisterFixture';
import { makeSolveInput } from './makeSolveInput';

it('shares the empty relation and leaves equation-free occurrence rows empty', () => {
  const resolve = vi.spyOn(resolving, 'resolveLayoutGraph');
  const settle = vi.spyOn(settling, 'settleLayout');
  try {
    const input = makeSolveInput({ type: 'number' }, 1);
    const before = settleEquations(input, false);
    const after = settleEquations(input, false);
    expect.soft(resolve.mock.results[1].value).toBe(resolve.mock.results[0].value);
    expect(after.computed).toBe(before.computed);
    expect(settle.mock.calls[1][0].decisions).toBe(settle.mock.calls[0][0].decisions);
    expect(Reflect.get(settle.mock.calls[0][0], 'layoutSchedule')).toBeUndefined();
    expect(before.computed.size).toBe(0);
    for (const [state, , , , rows] of settle.mock.calls) {
      expect(state.decisions.size).toBe(0);
      expect(rows?.readRow(0)?.registers).toBeUndefined();
    }
    expect(after.computed.size).toBe(0);
  } finally {
    resolve.mockRestore();
    settle.mockRestore();
  }
});

it('installs a single layout certificate from its existing journal', () => {
  const flush = vi.spyOn(StoreOverlay.prototype, 'flushThrough');
  try {
    const input = makeSolveInput({
      type: 'number',
      controls: { derived: '2' },
    }, 1);
    expect(settleEquations(input, false).root.value).toBe(2);
    expect(flush).not.toHaveBeenCalled();
  } finally {
    flush.mockRestore();
  }
});

it('journals only the first register change after beginning a sweep', () => {
  const registers = openRegisterFixture((value: number, order) => ({ value, order }));
  registers.set('slot', 2);
  registers.beginSweep();
  expect(Reflect.get(registers, '__sweep__')).toBeUndefined();
  registers.delete('slot');
  registers.set('slot', 4);
  expect(registers.finishSweep(true)).toBe(1);
  expect(registers.get('slot')).toBe(2);
});
