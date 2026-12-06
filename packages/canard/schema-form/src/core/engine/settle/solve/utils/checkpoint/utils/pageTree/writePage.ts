import { PAGE_WIDTH, countPage } from '../../pageTree';
import type { Page, PageCursor } from '../../pageTree';
import { clonePageCells } from './utils/clonePageCells';
import { joinPage } from './utils/joinPage';
import { writeLeafPage } from './utils/writeLeafPage';

/**
 * Copy the affected address path, preserving compressed occupied children.
 * @param page - Current page whose address may enclose the write
 * @param owner - Current editor's private ownership token
 * @param address - Absolute cell ordinal
 * @param value - Replacement value or undefined to remove a cell
 * @param cursor - Current editor's last reached leaf
 * @param counted - Whether the store keeps occupancy counts; a counted store copies every page it changes
 * @returns The replacement subtree, or absence when it has no occupied cells.
 */
export function writePage<Value>(
  page: Page<Value> | undefined, owner: object, address: number,
  value: Value | undefined, cursor: PageCursor<Value>, counted = false,
): Page<Value> | undefined {
  const digit = page ? Math.floor((address - page.start) / page.stride) : -1;
  if (!page || digit < 0 || digit >= PAGE_WIDTH) {
    const inserted = writeLeafPage(undefined, owner, address, value, cursor, counted);
    return page && inserted ? joinPage(page, inserted, owner, counted) : inserted ?? page;
  }
  if ('values' in page) return writeLeafPage(page, owner, address, value, cursor, counted);
  const before = page.children[digit];
  const next = writePage(before, owner, address, value, cursor, counted);
  if (next === before) return page;
  const children = !counted && page.owner === owner ? page.children : clonePageCells(page.children);
  children[digit] = next;
  if (!next) {
    const first = children.findIndex((child) => child !== undefined);
    if (first < 0) return undefined;
    if (!children.some((child, index) => index !== first && child !== undefined))
      return children[first];
  }
  if (!counted && page.owner === owner) return page;
  return counted ? { ...page, owner, children, count: countPage(page) - countPage(before) + countPage(next) }
    : { ...page, owner, children };
}
