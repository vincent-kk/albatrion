import { ARRAY_BUFFER_TAG, BOOLEAN_TAG, DATA_VIEW_TAG, DATE_TAG, ERROR_TAG, MAP_TAG, NUMBER_TAG, REGEXP_TAG, SET_TAG, STRING_TAG } from '@/common-utils/constant/typeTag';
import { hasBuiltinSlots } from '@/common-utils/libs/hasBuiltinSlots';
import { isSameValueZero } from '@/common-utils/libs/isSameValueZero';

import { compareTypedArrayElements } from './equalsBuiltin/compareTypedArrayElements';
import { readViewBytes } from './equalsBuiltin/readViewBytes';

/** Intrinsic slot readers independent of receiver methods and properties. */
const readMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!;
const readSetSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!;
const readDateTime = Date.prototype.getTime;
const readRegExpSource = Object.getOwnPropertyDescriptor(RegExp.prototype, 'source')!.get!;
const readRegExpFlags = ['hasIndices', 'global', 'ignoreCase', 'multiline', 'dotAll', 'unicode', 'unicodeSets', 'sticky']
  .map((key) => Object.getOwnPropertyDescriptor(RegExp.prototype, key)?.get);

const setValues = Set.prototype.values;
const setHas = Set.prototype.has;
const numberValueOf = Number.prototype.valueOf;
const booleanValueOf = Boolean.prototype.valueOf;
const stringValueOf = String.prototype.valueOf;

/**
 * Compares intrinsic state before the graph cursor reads properties or Map values.
 * @param left - First built-in.
 * @param right - Second object with the same advertised tag.
 * @param tag - Shared type tag.
 * @param stable - Whether views require the same constructor and bytes.
 * @returns A final verdict, the number of typed-array indices already compared,
 *   or undefined when graph edges still need comparison.
 */
export function equalsBuiltin(left: object, right: object, tag: string, stable: boolean): boolean | number | undefined {
  if (!hasBuiltinSlots(left, tag) || !hasBuiltinSlots(right, tag)) return false;
  switch (tag) {
    case DATE_TAG:
      return isSameValueZero(readDateTime.call(left), readDateTime.call(right));
    case REGEXP_TAG:
      if (readRegExpSource.call(left) !== readRegExpSource.call(right)) return false;
      for (const readFlag of readRegExpFlags)
        if (readFlag && readFlag.call(left) !== readFlag.call(right)) return false;
      return true;
    case SET_TAG:
      if (readSetSize.call(left) !== readSetSize.call(right)) return false;
      for (const value of setValues.call(left as Set<unknown>))
        if (!setHas.call(right as Set<unknown>, value)) return false;
      return true;
    case MAP_TAG:
      return readMapSize.call(left) === readMapSize.call(right) ? undefined : false;
    case NUMBER_TAG:
      return isSameValueZero(numberValueOf.call(left), numberValueOf.call(right)) ? undefined : false;
    case BOOLEAN_TAG:
      return booleanValueOf.call(left) === booleanValueOf.call(right) ? undefined : false;
    case STRING_TAG:
      return stringValueOf.call(left) === stringValueOf.call(right) ? undefined : false;
    case ERROR_TAG:
      return (left as Error).name === (right as Error).name && (left as Error).message === (right as Error).message
        ? undefined : false;
  }

  const isBuffer = tag === ARRAY_BUFFER_TAG;
  const isDataView = tag === DATA_VIEW_TAG;
  if (stable && !isBuffer && left.constructor !== right.constructor) return false;
  try {
    const leftBytes = isBuffer ? new Uint8Array(left as ArrayBuffer) : readViewBytes(left, isDataView);
    const rightBytes = isBuffer ? new Uint8Array(right as ArrayBuffer) : readViewBytes(right, isDataView);
    if (!stable && !isBuffer && !isDataView)
      return compareTypedArrayElements(
        left as ArrayLike<number | bigint>,
        right as ArrayLike<number | bigint>,
      );
    if (!equalsBytes(leftBytes, rightBytes)) return false;
  } catch {
    // A detached or out-of-bounds range has no comparable bytes.
    return false;
  }
  return stable && !isBuffer ? true : undefined;
}

/** Compares an already validated byte range without reading receiver properties. */
function equalsBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++)
    if (left[index] !== right[index]) return false;
  return true;
}
