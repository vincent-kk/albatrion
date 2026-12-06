/**
 * Count occupied digits below one bitmap bit.
 * @param mask - Node occupancy bitmap
 * @param bit - One bit for the requested digit, possibly the sign bit
 * @returns The packed slot index as an unsigned population count
 */
export function directorySlotIndex(mask: number, bit: number): number {
  let lower = (mask & (bit - 1)) >>> 0;
  lower -= (lower >>> 1) & 0x55555555;
  lower = (lower & 0x33333333) + ((lower >>> 2) & 0x33333333);
  lower = (lower + (lower >>> 4)) & 0x0f0f0f0f;
  return Math.imul(lower, 0x01010101) >>> 24;
}
