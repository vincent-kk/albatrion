import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

import {
  DATA_VIEW_TAG,
  DATE_TAG,
  ERROR_TAG,
  MAP_TAG,
  UINT_16_ARRAY_TAG,
  UINT_8_ARRAY_TAG,
} from '@/common-utils/constant/typeTag';

import { hasBuiltinSlots } from '../hasBuiltinSlots';

it('checks actual built-in slots instead of an advertised tag', () => {
  expect(hasBuiltinSlots(new Map(), MAP_TAG)).toBe(true);
  expect(hasBuiltinSlots({ size: 0 }, MAP_TAG)).toBe(false);
  expect(hasBuiltinSlots(new Proxy(new Date(), {}), DATE_TAG)).toBe(false);
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  expect(hasBuiltinSlots(proxy, ERROR_TAG)).toBe(false);
});

it('distinguishes view kinds across realms and subclasses', () => {
  expect(hasBuiltinSlots(runInNewContext('new Uint16Array()'), UINT_16_ARRAY_TAG)).toBe(true);
  expect(hasBuiltinSlots(new Uint8Array(), DATA_VIEW_TAG)).toBe(false);
  expect(hasBuiltinSlots(new DataView(new ArrayBuffer(0)), DATA_VIEW_TAG)).toBe(true);
  expect(hasBuiltinSlots(new (class extends Uint8Array {})(), UINT_8_ARRAY_TAG)).toBe(true);
});

it('requires the Error brand or a native untagged Error', () => {
  expect(hasBuiltinSlots(new Error(), ERROR_TAG)).toBe(true);
  expect(hasBuiltinSlots({ [Symbol.toStringTag]: 'Error' }, ERROR_TAG)).toBe(false);
  expect(hasBuiltinSlots(Object.assign(new Error(), { [Symbol.toStringTag]: 'Date' }), DATE_TAG)).toBe(false);
});

it('uses the conservative Error fallback when Error.isError is unavailable', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(Error, 'isError');
  Object.defineProperty(Error, 'isError', { configurable: true, value: undefined });
  vi.resetModules();
  try {
    const { hasBuiltinSlots: checkSlots } = await import('../hasBuiltinSlots');
    const tagged = Object.assign(new Error(), { [Symbol.toStringTag]: 'Error' });
    const inherited = Object.create({ [Symbol.toStringTag]: 'Error' });
    expect(checkSlots(new Error(), ERROR_TAG)).toBe(true);
    expect(checkSlots(tagged, ERROR_TAG)).toBe(false);
    expect(checkSlots(inherited, ERROR_TAG)).toBe(false);
    expect(checkSlots({}, ERROR_TAG)).toBe(false);
  } finally {
    if (descriptor) Object.defineProperty(Error, 'isError', descriptor);
    else Reflect.deleteProperty(Error, 'isError');
    vi.resetModules();
  }
});
