import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  K_ARRAY,
  K_OBJECT,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import {
  ARRAY,
  CONTEXT,
  KEY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';

type Step = string | number;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));

/**
 * Take one member of a written value: a position of a list, a name of a record. The position of a row is never a name, and a name is a
 * position only as JSON Pointer spells one, so `01` is none.
 */
function take(value: unknown, step: Step): unknown {
  if (Array.isArray(value))
    return /^(0|[1-9]\d*)$/.test(String(step)) ? value[Number(step)] : undefined;
  return typeof step === 'string' && isRecord(value) && hasOwnProperty(value, step)
    ? value[step]
    : undefined;
}

/** The occurrences that take turns at one address. */
function listTypes(form: FormReading, id: number): number[] {
  const plan = form.selectionAt[id];
  return plan ? plan.twins.map((local) => form.instanceMap[id]![local]!) : [id];
}

/** What was chosen for an address; undefined where nothing is chosen. */
function readFacts(form: FormReading, id: number) {
  const plan = form.selectionAt[id];
  if (!plan) return undefined;
  const facts = form.solved[form.instanceMap[id]![plan.occurrence]!];
  return isRecord(facts) && Array.isArray(facts.selections)
    ? (facts as unknown as typeof plan.initial)
    : plan.initial;
}

/** Whether a field that shows can have something below it: its declarations leave it a value of its own kind. */
function opens(form: FormReading, id: number): boolean {
  const facts = readFacts(form, id);
  if (!facts) return true;
  const kind = form.kind[id] === ARRAY ? K_ARRAY : K_OBJECT;
  return !facts.hasTypeConflict && (facts.accept & kind) !== 0;
}

/**
 * Read what a live field shows as one value, into which a path below the field leads: the value of a leaf, or the list an
 * object holds and the record a list holds, while its types take that kind. The source is asked, because the value of a
 * container is only kept up for the rules that read it.
 * @returns The value in a box; undefined for a container that shows its fields or rows.
 */
function readAsOne(
  form: FormReading,
  live: number,
): { readonly value: unknown } | undefined {
  const kind = form.kind[live];
  if (kind !== OBJECT && kind !== ARRAY) return { value: form.solved[live] };
  const source = form.stored[form.slot[live]!];
  if (!(kind === OBJECT ? Array.isArray(source) : isRecord(source)))
    return undefined;
  const facts = readFacts(form, live);
  const accept = facts ? facts.accept : form.acceptAt[live]!;
  const isTaken =
    !facts?.hasTypeConflict &&
    (accept & (kind === OBJECT ? K_ARRAY : K_OBJECT)) !== 0;
  return { value: isTaken ? source : undefined };
}

/** Whether a value has nothing in it: an empty text, record or list. */
const isBlank = (value: unknown): boolean =>
  value === '' ||
  (Array.isArray(value)
    ? value.length === 0
    : isRecord(value) && Object.keys(value).length === 0);

/** Whether a trimming list drops an entry at its end. */
const isEmptyEnd = (value: unknown): boolean =>
  value === undefined || value === null || isBlank(value);

/**
 * Read the value of a live field as the output of the form has it (rule T): a list without its empty end where it trims,
 * and nothing for an empty value outside a list, unless the field says otherwise. The root stays.
 */
function readPublic(form: FormReading, id: number): unknown {
  const facts = readFacts(form, id);
  const template = form.template[id]!;
  const local = form.local[id]!;
  let value = form.solved[id];
  const trims = facts
    ? facts.omitTrailingEmpty === true
    : template.omitTrailingEmpty?.has(local) === true;
  if (trims && Array.isArray(value)) {
    const items: unknown[] = value;
    let end = items.length;
    while (end > 0 && isEmptyEnd(items[end - 1])) end--;
    value = items.slice(0, end);
  }
  const parent = form.parent[id]!;
  const omits =
    (facts ? facts.omitEmpty : template.omitEmpty?.get(local)) ??
    (parent >= 0 && form.kind[parent] !== ARRAY);
  return parent >= 0 && omits && isBlank(value) ? undefined : value;
}

/**
 * Read a name an object holds without a field. A record nobody has divided yet holds the values of the fields too, and
 * a field its own `active` hides keeps its value to itself.
 */
function readHeldName(
  form: FormReading,
  object: number,
  name: string,
): unknown {
  const record = form.stored[form.slot[object]!];
  if (!isRecord(record)) return undefined;
  const local =
    form.template[object]!.childByKey[form.local[object]!]?.get(name)?.[0];
  if (local === undefined || form.ownRecords.has(record))
    return take(record, name);
  const child = form.instanceMap[object]![local]!;
  const facts = readFacts(form, child);
  const isHidden = facts
    ? facts.selections.some(({ gates }) =>
        gates.some((gate) => gate.decidesField !== undefined),
      )
    : form.template[child]!.ownGate[local]! >= 0;
  return isHidden ? undefined : take(record, name);
}

/** Read the value a list has itself at a row. */
function readHeldRow(form: FormReading, row: number): unknown {
  return form.ownRows[form.slot[row]!];
}

/**
 * Read what a form shows at an address (rule A): the value of the field that is live there, or else the part of the
 * value that the nearest live field above shows as one value or holds without a field.
 * @param form - The form.
 * @param id - An occurrence at the address.
 * @returns The value; undefined where the form shows none.
 */
function readShown(form: FormReading, id: number): unknown {
  const steps: Step[] = [];
  let at = id;
  for (;;) {
    const live = listTypes(form, at).find((type) => form.live[type]);
    if (live !== undefined)
      return at === id ? readPublic(form, live) : undefined;
    const parent = form.parent[at]!;
    if (parent < 0) return undefined;
    const holder = listTypes(form, parent).find((type) => form.live[type]);
    const isRow = form.kind[parent] === ARRAY;
    const step = isRow
      ? form.pos[form.slot[at]!]!
      : form.template[at]!.key[form.local[at]!]!;
    if (holder === undefined) {
      steps.unshift(step);
      at = parent;
      continue;
    }
    const whole = readAsOne(form, holder);
    if (whole) return [step, ...steps].reduce<unknown>(take, whole.value);
    if (holder !== parent || !opens(form, holder)) return undefined;
    const held = isRow
      ? readHeldRow(form, at)
      : readHeldName(form, holder, String(step));
    return steps.reduce<unknown>(take, held);
  }
}

/** Read a name no declaration offers, from the object that holds it or from what stands at a hidden address. */
function readKey(form: FormReading, id: number): unknown {
  const { holder, steps } = form.template[id]!.keyAddresses!.get(
    form.local[id]!,
  )!;
  const object = form.instanceMap[id]![holder]!;
  const live = listTypes(form, object).find((type) => form.live[type]);
  if (live === undefined)
    return steps.reduce<unknown>(take, readShown(form, object));
  const whole = readAsOne(form, live);
  if (whole) return steps.reduce<unknown>(take, whole.value);
  if (form.kind[live] !== OBJECT || !opens(form, live)) return undefined;
  const record = form.stored[form.slot[live]!];
  return isRecord(record) ? steps.reduce<unknown>(take, record) : undefined;
}

/**
 * Read an argument of a rule as a form shows it. Written from rule A, without the readers of the engine.
 * @param form - The form, or the snapshot the conditions read.
 * @param id - What the argument is bound to.
 * @returns Its value. A position cell and the context answer with the value they hold.
 */
export function readShownArgument(form: FormReading, id: number): unknown {
  const kind = form.kind[id]!;
  if (kind === KEY) return readKey(form, id);
  return kind <= ARRAY ? readShown(form, id) : form.solved[id];
}

/** Tell whether a kind of occurrence has a value a form shows: a field, a key, a position cell or the context. */
export const isShownKind = (kind: number): boolean =>
  kind <= ARRAY || kind === KEY || kind === CONTEXT || kind === 7;
