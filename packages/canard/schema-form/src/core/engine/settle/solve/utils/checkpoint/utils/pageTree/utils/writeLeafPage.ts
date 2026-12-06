import { PAGE_WIDTH } from '../../../pageTree';
import type { Page, PageCursor } from '../../../pageTree';
import { clonePageCells } from './clonePageCells';

type Leaf<Value> = Extract<Page<Value>, { values: unknown }>;

/**
 * Set one leaf cell, dropping the page when all its offsets are free.
 * @param page - The occupied leaf at this aligned block, if any
 * @param owner - Editor permitted to write private arrays in place
 * @param address - Absolute address of the edited leaf cell
 * @param value - Replacement value or undefined to remove the cell
 * @param cursor - Editor's cache of the last occupied leaf
 * @param counted - Whether the store keeps occupancy counts; a counted store never writes a leaf in place
 * @returns The written leaf or absence when it became empty.
 */
export function writeLeafPage<Value>(
  page: Leaf<Value> | undefined, owner: object, address: number,
  value: Value | undefined, cursor: PageCursor<Value>, counted = false,
): Leaf<Value> | undefined {
  const offset = address % PAGE_WIDTH;
  const bit = 1 << offset;
  const mask = value === undefined ? (page?.mask ?? 0) & ~bit : (page?.mask ?? 0) | bit;
  if (!mask) return undefined;
  const leaf = !counted && page?.owner === owner ? page : {
    owner, start: address - offset, stride: 1,
    values: page ? clonePageCells(page.values) : new Array<Value | undefined>(PAGE_WIDTH),
    mask,
  } satisfies Leaf<Value>;
  leaf.values[offset] = value;
  leaf.mask = mask;
  cursor.block = leaf.start;
  cursor.leaf = leaf;
  return leaf;
}
