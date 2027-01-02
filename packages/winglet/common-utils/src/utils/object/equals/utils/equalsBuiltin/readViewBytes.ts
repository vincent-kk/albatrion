/** Prototype that supplies intrinsic accessors for every typed-array kind. */
const typedArrayPrototype: object = Object.getPrototypeOf(Uint8Array.prototype);

/** Intrinsic DataView accessors keyed by the part of the range they read. */
const dataViewRange = ['buffer', 'byteOffset', 'byteLength'].map(
  (key) => Object.getOwnPropertyDescriptor(DataView.prototype, key)!.get!,
);

/** Intrinsic typed-array accessors keyed by the part of the range they read. */
const typedArrayRange = ['buffer', 'byteOffset', 'byteLength'].map(
  (key) => Object.getOwnPropertyDescriptor(typedArrayPrototype, key)!.get!,
);

/**
 * Reads the receiver's actual view range without copying it.
 * @param value - A validated DataView or typed array.
 * @param isDataView - Whether the receiver has DataView slots.
 * @returns A byte window into the same buffer.
 * @throws If the buffer or range is inaccessible.
 */
export function readViewBytes(value: object, isDataView: boolean): Uint8Array {
  const [readBuffer, readOffset, readLength] = isDataView ? dataViewRange : typedArrayRange;
  return new Uint8Array(readBuffer.call(value), readOffset.call(value), readLength.call(value));
}
