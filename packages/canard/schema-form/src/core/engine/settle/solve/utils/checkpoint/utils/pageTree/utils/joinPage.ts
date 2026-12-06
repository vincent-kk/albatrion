import { PAGE_WIDTH, countPage } from '../../../pageTree';
import type { Page } from '../../../pageTree';

/**
 * Join disjoint occupied pages at their first differing address digit.
 * @param first - Occupied page already held by the directory
 * @param other - Newly occupied leaf or branch outside the first page
 * @param owner - Current editor's private ownership token
 * @param counted - Whether the store keeps occupancy counts, so the new page counts both children
 * @returns Common ancestor with exactly two occupied entries.
 */
export function joinPage<Value>(first: Page<Value>, other: Page<Value>, owner: object, counted = false): Page<Value> {
  let stride = Math.max(first.stride, other.stride) * PAGE_WIDTH;
  while (Math.floor(first.start / (stride * PAGE_WIDTH)) !== Math.floor(other.start / (stride * PAGE_WIDTH)))
    stride *= PAGE_WIDTH;
  const start = Math.floor(first.start / (stride * PAGE_WIDTH)) * stride * PAGE_WIDTH;
  const children = new Array<Page<Value> | undefined>(PAGE_WIDTH);
  children[Math.floor((first.start - start) / stride)] = first;
  children[Math.floor((other.start - start) / stride)] = other;
  return counted ? { owner, start, stride, children, count: countPage(first) + countPage(other) }
    : { owner, start, stride, children };
}
