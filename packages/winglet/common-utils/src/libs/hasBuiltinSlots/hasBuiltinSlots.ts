import {
  ARRAY_BUFFER_TAG,
  BOOLEAN_TAG,
  DATA_VIEW_TAG,
  DATE_TAG,
  ERROR_TAG,
  MAP_TAG,
  NUMBER_TAG,
  REGEXP_TAG,
  SET_TAG,
  STRING_TAG,
} from '@/common-utils/constant/typeTag';

import { takeGetter } from './utils/takeGetter';

/** Slot readers that reject receivers of the wrong built-in kind. */
const slotReaders = new Map<string, () => unknown>([
  [DATE_TAG, Date.prototype.getTime],
  [REGEXP_TAG, takeGetter(RegExp.prototype, 'source')],
  [MAP_TAG, takeGetter(Map.prototype, 'size')],
  [SET_TAG, takeGetter(Set.prototype, 'size')],
  [NUMBER_TAG, Number.prototype.valueOf],
  [STRING_TAG, String.prototype.valueOf],
  [BOOLEAN_TAG, Boolean.prototype.valueOf],
  [ARRAY_BUFFER_TAG, takeGetter(ArrayBuffer.prototype, 'byteLength')],
  [DATA_VIEW_TAG, takeGetter(DataView.prototype, 'buffer')],
]);

/** Intrinsic name of a typed array, independent of its tag overrides. */
const readTypedArrayKind = takeGetter(Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag);

/** Runtime Error brand check, absent from older engines and TypeScript libraries. */
const isError: unknown = Reflect.get(Error, 'isError');

/**
 * Checks whether the receiver has the built-in slots named by its tag.
 * @param value - Object to check without calling its overridden methods.
 * @param tag - The object's type tag, including the brackets.
 * @returns Whether the tag identifies supported state that can be read.
 */
export function hasBuiltinSlots(value: object, tag: string): boolean {
  if (value === null || typeof value !== 'object') return false;
  try {
    if (tag === ERROR_TAG)
      return typeof isError === 'function'
        ? isError(value)
        : !(Symbol.toStringTag in value) && Object.prototype.toString.call(value) === tag;

    if (value === RegExp.prototype) return false;
    const readSlot = slotReaders.get(tag);
    if (readSlot) {
      readSlot.call(value);
      return true;
    }

    const kind = readTypedArrayKind.call(value);
    return typeof kind === 'string' && tag === `[object ${kind}]`;
  } catch {
    return false;
  }
}
