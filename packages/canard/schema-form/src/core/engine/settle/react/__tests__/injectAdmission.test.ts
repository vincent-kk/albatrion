import { expect, it, vi } from 'vitest';

import * as modelValue from '../../utils/readings/isModelValue';
import { CYCLIC_INPUT } from '../../utils/writes/copyCallerInput';
import { normalizeInjectWrites } from '../utils/injects/normalizeInjectWrites';

it('copies an injection result once and leaves cycle refusal for application', () => {
  const check = vi.spyOn(modelValue, 'isModelValue');
  try {
    const cyclic: Record<string, unknown> = {};
    cyclic.back = cyclic;
    const callback = () => undefined;
    const accepted = { callback };
    const { writes } = normalizeInjectWrites(
      { '/kept': accepted, '/cycle': cyclic },
      '/source',
      { instance: 1, declaration: 'inject', schemaPath: '#/inject' },
      undefined,
    );

    expect(writes.map(({ value }) => value)).toEqual([accepted, CYCLIC_INPUT]);
    expect(writes[0]?.value).not.toBe(accepted);
    expect(check).not.toHaveBeenCalled();
  } finally {
    check.mockRestore();
  }
});
