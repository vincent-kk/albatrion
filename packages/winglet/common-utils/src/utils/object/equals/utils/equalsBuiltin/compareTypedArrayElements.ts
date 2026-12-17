import { isSameValueZero } from '@/common-utils/libs/isSameValueZero';

/** Reads the actual element count even when the receiver shadows length. */
const readLength = Object.getOwnPropertyDescriptor(
  Object.getPrototypeOf(Uint8Array.prototype),
  'length',
)!.get!;

/**
 * Compares the indexed state of two validated typed arrays.
 * @param left - First typed array with a validated buffer.
 * @param right - Second typed array of the same kind with a validated buffer.
 * @returns The number of matched indices, or false on a mismatch.
 */
export function compareTypedArrayElements(
  left: ArrayLike<number | bigint>,
  right: ArrayLike<number | bigint>,
): number | false {
  const length: number = readLength.call(left);
  if (length !== readLength.call(right)) return false;
  for (let index = 0; index < length; index++)
    if (!isSameValueZero(left[index], right[index])) return false;
  return length;
}
