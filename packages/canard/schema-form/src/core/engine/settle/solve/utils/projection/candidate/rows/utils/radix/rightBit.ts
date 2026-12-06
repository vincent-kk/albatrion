/**
 * Distinguish a UTF-16 digit from the end marker.
 * @param key - Exact typed slot or ordinal key
 * @param bit - Zero-based bit in the 17-bit digit encoding
 * @returns Whether the specified bit routes right.
 */
export function rightBit(key: string, bit: number): boolean {
  const unit = Math.floor(bit / 17);
  const digit = unit < key.length ? key.charCodeAt(unit) + 1 : 0;
  return (digit & (1 << (16 - (bit % 17)))) !== 0;
}
