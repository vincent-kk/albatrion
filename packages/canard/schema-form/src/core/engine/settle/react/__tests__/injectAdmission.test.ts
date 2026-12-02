import { expect, it, vi } from 'vitest';

import * as callerInput from '../../utils/writes/copyCallerInput';
import { normalizeInjectWrites } from '../utils/injects/normalizeInjectWrites';

it('copies an injection result once and leaves cycle refusal for application', () => {
  const copy = vi.spyOn(callerInput, 'copyCallerInput');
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

    expect(writes.map(({ value }) => value)).toEqual([
      accepted,
      callerInput.CYCLIC_INPUT,
    ]);
    expect(writes[0]?.value).not.toBe(accepted);
    expect(copy).toHaveBeenCalledTimes(2);
    expect(copy.mock.calls[0]?.[0]).toBe(accepted);
    expect(copy.mock.calls[1]?.[0]).toBe(cyclic);
  } finally {
    copy.mockRestore();
  }
});
