import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type {
  Blueprint,
  BlueprintNode,
} from '../../../../structures/blueprint';
import type { CompiledGraph } from '../../structures/graph/types/compiledGraph';
import type { Graph } from '../../structures/graph/types/graph';
import type { SelectionPlan } from '../../structures/graph/types/selection';

/** An object of a compiled form, with a copy of what it held when it was first met. */
type KeptObject = readonly [path: string, object: object, copy: object];
/** What is kept of one compiled form. */
interface KeptForm {
  readonly objects: KeptObject[];
  readonly met: Set<object>;
}

const known = new WeakSet<object>();
const growing = new WeakSet<object>();
const kept = new WeakMap<CompiledGraph, KeptForm>();

/** Copy the outside of an object. */
const copyMembers = (value: object): object => {
  if (isArray(value)) return value.slice();
  if (value instanceof Map) return new Map(value);
  if (value instanceof Set) return new Set(value);
  return { ...value };
};
/** List what an object holds, each with its name. */
const listMembers = (value: object): Iterable<[unknown, unknown]> =>
  value instanceof Map || value instanceof Set || isArray(value)
    ? value.entries()
    : Object.entries(value);

/**
 * Tell an object of a compiled form that `keepDefinitions` has met: a graph, one of its tables, an edge, a declaration or
 * a blueprint. A copy of a form refers to it, and `listDefinitionDifferences` compares what it holds.
 * @param value - Any object.
 * @returns Whether it is part of a compiled form.
 */
export const isDefinition = (value: object): boolean => known.has(value);

/**
 * List the selection plans a graph holds; each keeps every selection an input reaches for all forms of the graph. The
 * place tells a plan, not its members: a schema can have fields of any name, but it holds no `Map`. A plan forgets selections
 * between inputs once it holds more than the limit (`InputMemo`), which none of the forms compared here comes near.
 */
const listSelectionPlans = (value: object): Iterable<SelectionPlan> => {
  const { selections }: Partial<Graph> = value;
  return selections instanceof Map ? selections.values() : [];
};

/** Tell the note which input used a kept answer last. No field of the forms compared here has exactly these names. */
const isUse = (value: object): value is { answer: unknown } =>
  Object.keys(value).join() === 'answer,usedAt';

/** List the tables a blueprint adds to when a value first reaches below a recursion. */
const listLateTables = (value: object): readonly object[] => {
  const { nodes, fragments }: Partial<Blueprint> = value;
  return isArray(nodes) && isArray(fragments) && nodes[0]?.childEntries
    ? [nodes, fragments]
    : [];
};

/** Take over the children a node of a recursion lists since a value first reached it. */
function keepLateChildren(
  node: Partial<BlueprintNode>,
  copy: { childEntries?: unknown },
): object[] {
  const { childEntries } = node;
  if (!node.materializeChildren || copy.childEntries === childEntries)
    return [];
  copy.childEntries = childEntries;
  return [childEntries!];
}

/**
 * Keep what a compiled form holds, the graph and its tables included, the first time each object is met. No input
 * changes any of it, whether it is frozen or not, but for the count of inputs and the note which of them used a selection last.
 * Only two things grow, and the calls after the first keep what was added since: the selections a plan keeps (`facts`, `keys`), and the nodes of a recursion, which the blueprint builds
 * when a value first reaches them. A node built between two calls is no difference; one built after the last call is.
 * @param compiled - The compiled form.
 */
export function keepDefinitions(compiled: CompiledGraph): void {
  const form: KeptForm = kept.get(compiled) ?? { objects: [], met: new Set() };
  const { objects, met } = form;
  const open: [path: string, value: unknown][] = [];
  if (!kept.has(compiled)) open.push(['compiled', compiled]);
  if (compiled.graph.inputs) met.add(compiled.graph.inputs);
  for (const [path, table, copy] of objects) {
    for (const children of keepLateChildren(table, copy))
      open.push([path + '.childEntries', children]);
    if (!growing.has(table)) continue;
    for (const [name, member] of listMembers(table)) {
      if (
        copy instanceof Map
          ? copy.has(name)
          : hasOwnProperty(copy, name as number)
      )
        continue;
      if (copy instanceof Map) copy.set(name, member);
      else if (isArray(copy)) copy.push(member);
      open.push([path + '.' + String(name), member]);
    }
  }
  kept.set(compiled, form);
  for (let next = open.pop(); next; next = open.pop()) {
    const [path, value] = next;
    if (typeof value !== 'object' || value === null || met.has(value)) continue;
    met.add(value);
    if (isUse(value)) {
      open.push([path, value.answer]);
      continue;
    }
    known.add(value);
    for (const { facts, keys } of listSelectionPlans(value))
      for (const { entries } of [facts, keys]) growing.add(entries);
    for (const table of listLateTables(value)) growing.add(table);
    objects.push([path, value, copyMembers(value)]);
    for (const [name, member] of listMembers(value))
      open.push([
        path + '.' + (typeof name === 'object' ? '' : String(name)),
        member,
      ]);
  }
}

/**
 * List the objects of a compiled form that changed in place since they were first met.
 * @param compiled - A compiled form given to `keepDefinitions` before.
 * @returns The path of each.
 */
export function listDefinitionDifferences(compiled: CompiledGraph): string[] {
  return kept
    .get(compiled)!
    .objects.flatMap(([path, value, copy]) =>
      holdsMembers(value, copy) ? [] : [path],
    );
}

/** Compare an object with its copy, without another one: a stopped form is compared thousands of times. */
function holdsMembers(value: object, copy: object): boolean {
  if (isArray(value) && isArray(copy))
    return (
      value.length === copy.length &&
      copy.every((entry, at) => Object.is(value[at], entry))
    );
  if (value instanceof Map && copy instanceof Map) {
    if (growing.has(value) ? value.size < copy.size : value.size !== copy.size)
      return false;
    for (const [name, member] of copy)
      if (!value.has(name) || !Object.is(value.get(name), member)) return false;
    return true;
  }
  if (value instanceof Set && copy instanceof Set) {
    if (value.size !== copy.size) return false;
    for (const member of copy) if (!value.has(member)) return false;
    return true;
  }
  const names = Object.keys(copy) as (keyof object)[];
  return (
    Object.keys(value).length === names.length &&
    names.every(
      (name) =>
        hasOwnProperty(value, name) && Object.is(value[name], copy[name]),
    )
  );
}
