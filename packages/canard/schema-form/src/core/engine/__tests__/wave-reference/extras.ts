/** Transcribes `Activity/NestedExtras.lean`, `Input/Partition.lean` and `Input/Calculation.lean`. */
import {
  type Address,
  type Fields,
  NO_FIELDS,
  type Raw,
  type Step,
  fieldsOf,
  hasPosition,
  isArray,
  isObject,
  keyOf,
  mix,
  modify,
  overlay,
  readAt,
  readKey,
  startsWith,
  writeAt,
} from './algebra';
import { type Layout, isLive } from './graph';

/** The child addresses that belong to fields rather than to their parent. */
export interface Names {
  /** Field names below an object address. */
  readonly keys: (path: Address) => readonly string[];
  readonly has: (path: Address, step: Step) => boolean;
}
/** Values that a parent holds at addresses no field owns. */
export interface Extras {
  readonly keys: (path: Address) => Fields;
  readonly slot: (path: Address, index: number) => Raw;
}

/** Remember each lookup, because extras are chained through every operation. */
export function remember(extras: Extras): Extras {
  const keys = new Map<string, Fields>();
  const slots = new Map<string, Raw>();
  return {
    keys: (path) => {
      const id = keyOf(path);
      if (!keys.has(id)) keys.set(id, extras.keys(path));
      return keys.get(id)!;
    },
    slot: (path, index) => {
      const id = keyOf([...path, index]);
      if (!slots.has(id)) slots.set(id, extras.slot(path, index));
      return slots.get(id);
    },
  };
}

/** The live field names of a layout. */
export function liveNames(layout: Layout): Names {
  const keys = new Map<string, string[]>();
  for (const { path } of layout.values()) {
    const name = path[path.length - 1];
    if (typeof name !== 'string') continue;
    const id = keyOf(path.slice(0, -1));
    keys.set(id, [...(keys.get(id) ?? []), name]);
  }
  return {
    keys: (path) => keys.get(keyOf(path)) ?? [],
    has: (path, step) => isLive(layout, [...path, step]),
  };
}

/** Remove the named keys. */
export const without = (fields: Fields, names: readonly string[]): Fields =>
  overlay(
    fields,
    names.map((name) => [name, undefined]),
  );
/** Drop every parent-owned value whose address a field now owns. */
export const prune = (names: Names, extras: Extras): Extras =>
  remember({
    keys: (path) => without(extras.keys(path), names.keys(path)),
    slot: (path, index) =>
      names.has(path, index) ? undefined : extras.slot(path, index),
  });

/** Add the parent-owned values to a field-only reading. */
export function attachExtras(
  names: Names,
  extras: Extras,
  path: Address,
  value: Raw,
): Raw {
  const child = (step: Step, item: Raw) =>
    item === undefined
      ? undefined
      : attachExtras(names, extras, [...path, step], item);
  if (isObject(value))
    return overlay(
      extras.keys(path),
      names.keys(path).map((key) => [key, child(key, readKey(value, key))]),
    );
  if (isArray(value))
    return value.map((item, index) =>
      names.has(path, index) ? child(index, item) : extras.slot(path, index),
    );
  return value;
}

/** Tell whether every step of a path is a field. */
const isInside = (names: Names, base: Address, path: Address): boolean =>
  path.every((step, index) =>
    names.has([...base, ...path.slice(0, index)], step),
  );
/** Keep only what fields own. */
export const stripExtras = (names: Names, base: Address, value: Raw): Raw =>
  mix((path) => isInside(names, base, path), value, undefined);
/** Keep only what parents own. */
export const extrasOf = (names: Names, root: Raw): Extras =>
  prune(names, {
    keys: (path) =>
      isInside(names, [], path) ? fieldsOf(readAt(root, path)) : NO_FIELDS,
    slot: (path, index) =>
      isInside(names, [], path) ? readAt(root, [...path, index]) : undefined,
  });
/** Tell whether some step of a path leaves the fields. */
export const isInsideNames = (names: Names, path: Address): boolean =>
  isInside(names, [], path);

/** A write can keep another container's extras only while the container kind agrees. */
function keepsExtras(
  written: Address,
  owner: Address,
  isKeyed: boolean,
): boolean {
  for (let index = 0; index < written.length; index++) {
    const step = written[index]!;
    if (index === owner.length) return (typeof step === 'string') === isKeyed;
    if (typeof step !== typeof owner[index]) return false;
    if (step !== owner[index]) return true;
  }
  return false;
}

/** One write addressed from the form root. */
export interface Change {
  readonly path: Address;
  readonly value: Raw;
}
/** Field originals beside parent-owned values. */
export interface Parts {
  readonly root: Raw;
  readonly extras: Extras;
}

/** Install one write on the fields and on the extras of the first parent that owns the address. */
export function putChange(names: Names, parts: Parts, change: Change): Parts {
  const { path, value } = change;
  const { root, extras } = parts;
  const cut = path.findIndex(
    (step, index) => !names.has(path.slice(0, index), step),
  );
  if (cut < 0) {
    const incoming = extrasOf(names, writeAt(root, path, value));
    return {
      root: writeAt(root, path, stripExtras(names, path, value)),
      extras: remember({
        keys: (owner) =>
          (keepsExtras(path, owner, true) ? extras : incoming).keys(owner),
        slot: (owner, index) =>
          (keepsExtras(path, owner, false) ? extras : incoming).slot(
            owner,
            index,
          ),
      }),
    };
  }
  const owner = path.slice(0, cut);
  const step = path[cut]!;
  const rest = path.slice(cut + 1);
  const target = [...owner, step];
  const isKept = (other: Address, isKeyed: boolean) =>
    startsWith(other, target) || keepsExtras(target, other, isKeyed);
  const retained: Extras = {
    keys: (other) => (isKept(other, true) ? extras.keys(other) : NO_FIELDS),
    slot: (other, index) =>
      isKept(other, false) ? extras.slot(other, index) : undefined,
  };
  const next = modify(root, target, (current) => current);
  if (!hasPosition(root, target))
    return { root: next, extras: remember(retained) };
  const isOwner = (other: Address) => keyOf(other) === keyOf(owner);
  return {
    root: next,
    extras: remember({
      keys: (other) => {
        const fields = retained.keys(other);
        return typeof step === 'string' && isOwner(other)
          ? overlay(fields, [
              [step, writeAt(readKey(fields, step), rest, value)],
            ])
          : fields;
      },
      slot: (other, index) => {
        const item = retained.slot(other, index);
        return index === step && isOwner(other)
          ? writeAt(item, rest, value)
          : item;
      },
    }),
  };
}
