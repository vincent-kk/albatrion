import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { CompiledGraph } from '../../structures/graph/types/compiledGraph';

/** An object of a definition, with the members it had when the definition was first met. */
type KeptObject = readonly [
  path: string,
  object: object,
  members: ReadonlyMap<unknown, unknown>,
];

const known = new WeakSet<object>();
const kept = new WeakMap<CompiledGraph, readonly KeptObject[]>();

const readMembers = (value: object): Map<unknown, unknown> =>
  value instanceof Map
    ? new Map(value)
    : new Map(
        value instanceof Set
          ? [...value].map((entry) => [entry, entry])
          : Object.entries(value),
      );

/**
 * Tell a frozen object of a compiled form that `keepDefinitions` has met: an edge, a declaration or a blueprint. A copy
 * of a form refers to it, and `listDefinitionDifferences` compares what it holds.
 * @param value - Any object.
 * @returns Whether it is part of such a definition.
 */
export const isDefinition = (value: object): boolean => known.has(value);

/**
 * Keep what the definitions of a compiled form hold, the first time the form is met. Only their outside is frozen: the
 * authored schema, the defaults and the reads of an expression below them can change in place.
 * @param compiled - The compiled form.
 */
export function keepDefinitions(compiled: CompiledGraph): void {
  if (kept.has(compiled)) return;
  const objects: KeptObject[] = [];
  const met = new Set<object>();
  const open: [path: string, value: object, isInside: boolean][] = [
    ['compiled', compiled, false],
  ];
  // What is reached through a definition comes first, so that nothing below one is taken for a part of the graph alone.
  const inside: typeof open = [];
  for (let next = open.pop(); next; next = inside.pop() ?? open.pop()) {
    const [path, value, isInside] = next;
    if (met.has(value)) continue;
    met.add(value);
    const isFrozen =
      Object.isFrozen(value) && !(value instanceof Map || value instanceof Set);
    if (isFrozen) known.add(value);
    const members = readMembers(value);
    if (isFrozen || isInside) objects.push([path, value, members]);
    for (const [name, member] of members)
      if (typeof member === 'object' && member !== null)
        (isFrozen || isInside ? inside : open).push([
          path + '.' + String(typeof name === 'object' ? '' : name),
          member,
          isFrozen || isInside,
        ]);
  }
  kept.set(compiled, objects);
}

/**
 * List the objects of the definitions that changed in place since they were first met.
 * @param compiled - A compiled form given to `keepDefinitions` before.
 * @returns The path of each.
 */
export function listDefinitionDifferences(compiled: CompiledGraph): string[] {
  return kept
    .get(compiled)!
    .flatMap(([path, value, members]) =>
      holdsMembers(value, members) ? [] : [path],
    );
}

/** Compare an object with the members it had, without another copy: a stopped form is compared thousands of times. */
function holdsMembers(
  value: object,
  members: ReadonlyMap<unknown, unknown>,
): boolean {
  const isKeyed = value instanceof Map || value instanceof Set;
  const size = isKeyed ? value.size : Object.keys(value).length;
  if (size !== members.size) return false;
  for (const [name, member] of members)
    if (isKeyed ? !value.has(name) : !hasOwnProperty(value, name as string))
      return false;
    else if (
      !(value instanceof Set) &&
      !Object.is(readMember(value, name), member)
    )
      return false;
  return true;
}
const readMember = (value: object, name: unknown): unknown =>
  value instanceof Map ? value.get(name) : value[name as keyof object];
