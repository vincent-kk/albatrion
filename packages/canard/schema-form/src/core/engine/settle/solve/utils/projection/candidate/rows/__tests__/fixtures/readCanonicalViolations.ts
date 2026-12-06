import type { Contribution, PreorderContributors } from '../../PreorderContributors';
import { walkPages } from './utils/walkPages';

/** A rope node, read structurally so the check does not depend on the branch's key fields. */
type Node = number | { readonly gap: number } | { readonly left: Node; readonly right: Node };

/** A link store, read structurally: the parent recorded for one key and slot. */
interface Links {
  read(key: number, slot: unknown): unknown;
}

/**
 * Compare one sealed version's stores with its sequence (S1 and S2 of the steady-state design) and
 * the position of every handle.
 * @param version - A sealed contributor version
 * @returns One line per violation; empty when the version is canonical.
 */
export function readCanonicalViolations<Value>(version: PreorderContributors<Value>): string[] {
  const field = (name: string): unknown => Reflect.get(version, name);
  const links = field('__links__') as Links;
  const handles = field('__handles__') as { read(id: number): Contribution<Value> | undefined };
  const violations: string[] = [];
  const leaves: (number | undefined)[] = [];
  let expectedRecords = 0;
  const visit = (node: Node, parent: object | undefined, position: number): number => {
    if (typeof node === 'number') {
      leaves.push(node);
      if (parent) expectedRecords++;
      // Slot 0 is the leaf link both with a branch flag (Number(0)) and with three slots per key.
      const parentRecord = links.read(node, 0);
      if (parentRecord !== parent) violations.push(`handle ${node}: leaf link is not its parent`);
      const claim = handles.read(node);
      if (!claim) violations.push(`handle ${node}: no handle record`);
      else if (version.readPosition(claim) !== position)
        violations.push(`handle ${node}: position ${version.readPosition(claim)}, expected ${position}`);
      return 1;
    }
    if ('gap' in node) {
      leaves.push(undefined);
      return node.gap;
    }
    if (parent) expectedRecords++;
    // A branch is keyed by its own id, or by the handle and slot of the pair it separates.
    const recorded = 'id' in node ? links.read(Reflect.get(node, 'id') as number, true)
      : links.read(Reflect.get(node, 'key') as number, Reflect.get(node, 'slot'));
    if (recorded !== parent) violations.push(`branch at ${position}: link is not its parent`);
    const width = visit(node.left, node, position);
    return width + visit(node.right, node, position + width);
  };
  const sequence = field('__sequence__') as Node | undefined;
  if (sequence !== undefined) visit(sequence, undefined, 0);
  leaves.forEach((leaf, index) => {
    if (leaf === undefined && index > 0 && leaves[index - 1] === undefined)
      violations.push(`gap leaves ${index - 1} and ${index} are adjacent`);
  });
  const handleIds = leaves.filter((leaf) => leaf !== undefined);
  const handleRecords = countValues(field('__handles__'));
  if (handleRecords !== handleIds.length)
    violations.push(`handle records ${handleRecords}, handle leaves ${handleIds.length}`);
  const linkRecords = countLinkBits(Reflect.get(links, '__pages__'));
  if (linkRecords !== expectedRecords) violations.push(`link records ${linkRecords}, non-root keyed nodes ${expectedRecords}`);
  if (!field('__positional__')) {
    const buckets = new Map<string, number[]>();
    for (const id of handleIds) {
      const key = handles.read(id)?.key ?? '';
      buckets.set(key, [...buckets.get(key) ?? [], id]);
    }
    const directory = field('__keys__') as { entries(): Iterable<readonly [string, readonly number[]]> };
    const stored = new Map([...directory.entries()].map(([key, ids]) => [key, [...ids]]));
    if (JSON.stringify([...stored].sort()) !== JSON.stringify([...buckets].sort()))
      violations.push(`key directory ${JSON.stringify([...stored])}, handles by key ${JSON.stringify([...buckets])}`);
    const multiple = field('__multiple__') as { entries(): Iterable<readonly [string, true]> };
    const expectedMultiple = [...buckets].filter(([, ids]) => ids.length > 1).map(([key]) => [key, true]);
    if (JSON.stringify([...multiple.entries()].sort()) !== JSON.stringify(expectedMultiple.sort()))
      violations.push('multi-handle directory differs from the buckets with two or more ids');
  }
  return violations;
}

/** @param version - A page version @returns Its defined values. */
function countValues(version: unknown): number {
  let count = 0;
  walkPages(Reflect.get(version as object, '__root__'), (value) => { if (value !== undefined) count++; });
  return count;
}

/** @param version - The link store's page version @returns The occupied (key, slot) bits. */
function countLinkBits(version: unknown): number {
  let count = 0;
  walkPages(Reflect.get(version as object, '__root__'), (page) => {
    for (let rest = (page as { mask: number }).mask >>> 0; rest; rest &= rest - 1) count++;
  });
  return count;
}
