import type { SolveResult } from '../../settle/types/solve';
import type { FieldReading } from '../../settle/types/solvedState';

/** One observed fact of a Solve: the field it belongs to (empty for the Solve itself), its name, its value. */
export interface ObservedFact {
  readonly pointer: string;
  readonly fact: string;
  readonly value: unknown;
}

/**
 * Members of a solved view that are not read: the readings (read field by field), a lookup, the
 * input context, and the getters. A getter computes on its first read from the live store and
 * keeps that result, so reading it here would fix what the engine reads later.
 */
const UNOBSERVED_VIEW_MEMBERS: ReadonlySet<string> = new Set(['fields', 'instancesBySlot', 'context']);

/**
 * Read what a Solve hands on as a list of facts: the result kind; every failed evaluation in order;
 * for each live field, keyed by pointer, every member of its reading and its children in view
 * order; the solved view's other members; the memory advances and identities; for a budget result,
 * the failure and the diagnostic readings. Two records of the work a Solve did are not read, since
 * they differ by design between a Solve that keeps nothing and one that reuses: the journal, and
 * the successful evaluations (a reused result is not a call, and the model promises no call count).
 * @param result - A Solve's result; read only, never changed
 * @returns The facts keyed by pointer and fact name, in the order the result presents them
 */
export function readSolveObservation(result: SolveResult): Map<string, ObservedFact> {
  const facts = new Map<string, ObservedFact>();
  const add = (pointer: string, fact: string, value: unknown) =>
    facts.set(`${pointer}\u0000${fact}`, { pointer, fact, value });
  add('', 'kind', result.kind);
  const failures = result.evaluations.filter(({ error }) => error !== undefined);
  add('', 'failures.length', failures.length);
  failures.forEach((failure, index) => add('', `failures[${index}]`, failure));
  if (result.kind === 'budget') {
    add('', 'failure', result.failure);
    add('', 'diagnostic.output', result.diagnostic.output);
    readFields(result.diagnostic.fields, 'diagnostic.', add);
    return facts;
  }
  readFields(result.view.fields, '', add);
  for (const [member, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(result.view)))
    if (!UNOBSERVED_VIEW_MEMBERS.has(member) && 'value' in descriptor)
      add('', `view.${member}`, descriptor.value);
  add('', 'memory.derivedAdvance', result.derivedAdvance);
  add('', 'memory.lineageAdvances', result.lineageAdvances);
  add('', 'memory.nextInstance', result.nextInstance);
  add('', 'memory.budgetLayer', result.budgetLayer);
  return facts;
}

/**
 * Add every live reading's members, keyed by its pointer, and the ordered pointers of its children.
 * A pointer met twice gets an ordinal suffix, so that no reading hides another.
 */
function readFields(
  fields: ReadonlyMap<number, FieldReading>,
  prefix: string,
  add: (pointer: string, fact: string, value: unknown) => void,
): void {
  const pointers = new Map<number, string>();
  const children = new Map<string, string[]>();
  for (const [instance, reading] of fields) {
    const base = reading.path.map((segment) => `/${String(segment).replace(/~/g, '~0').replace(/\//g, '~1')}`).join('');
    let pointer = base;
    for (let ordinal = 2; children.has(pointer); ordinal++) pointer = `${base}#${ordinal}`;
    pointers.set(instance, pointer);
    children.set(pointer, []);
    add(pointer, `${prefix}live`, true);
    for (const member of Object.keys(reading))
      if (member !== 'path') add(pointer, `${prefix}${member}`, Reflect.get(reading, member));
  }
  for (const reading of fields.values()) {
    const parent = reading.parent === undefined ? undefined : pointers.get(reading.parent);
    if (parent !== undefined) children.get(parent)?.push(pointers.get(reading.instance) ?? '?');
  }
  for (const [pointer, list] of children) add(pointer, `${prefix}children`, list);
}
