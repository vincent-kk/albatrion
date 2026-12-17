import { isDeepStrictEqual as equal } from 'node:util';

type Reading = { value: unknown; output: unknown; isLive: boolean; nodeType: string };
type Entry = readonly [string, unknown];
interface PublicNode {
  path: string;
  value: unknown;
  outputValue: unknown;
  type: string;
  isActive: boolean;
  children?: readonly PublicNode[] | null;
  inactiveValues?: readonly { path: string; value: unknown }[];
  find(path: string): PublicNode | null | undefined;
}

function keyOrder(value: unknown): unknown {
  if (!value || typeof value !== 'object') return null;
  return Object.entries(value).map(([key, child]) => [key, keyOrder(child)]);
}

export function compareGate(
  root: PublicNode,
  readings: ReadonlyMap<string, Reading>,
  listing: readonly Entry[],
  check: (kind: string, path: string, actual: unknown, expected: unknown) => void,
) {
  // Compare the settled values and addresses. This leaves out node lifetime/identity, value
  // sharing, suspended node readings, sibling and ordinary object key order, other getters
  // (schema, source, defaults, presentation, interaction and validation), events and revisions,
  // diagnostics and action return values. Kept value key order is part of the listing contract.
  check('rootOutput', '', root.outputValue, readings.get('')?.output);
  for (const [path, reading] of readings) {
    if (!reading.isLive) continue;
    const node = path === '' ? root : root.find(path);
    check('found', path, Boolean(node), true);
    if (!node) continue;
    check('value', path, node.value, reading.value);
    check('outputValue', path, node.outputValue, reading.output);
    check('type', path, node.type, reading.nodeType);
    check('isActive', path, node.isActive, true);
    const actual = (node.inactiveValues ?? []).map(entry => [entry.path, entry.value]);
    const expected = listing.filter(([address]) => address.startsWith(path + '/'));
    check('inactiveValues', path, actual, expected);
    if (equal(actual, expected)) check('inactiveKeyOrder', path, keyOrder(actual), keyOrder(expected));
  }
  const pending = [root];
  while (pending.length) {
    const node = pending.pop()!;
    if (node.isActive)
      check('activeAddress', node.path, true, readings.get(node.path)?.isLive === true);
    for (const child of node.children ?? []) pending.push(child);
  }
}
