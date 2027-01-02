/**
 * Transcribes `models/Wave/Algebra`: stored values, paths, inputs and protection.
 * One module per Lean directory, so the two can be read side by side.
 */

/** A stored value, or `undefined` for the absent reading. Arrays hold `undefined` at a vacant position. */
export type Raw = unknown;
/** An object key or an array index. The two never match, even for a numeric name. */
export type Step = string | number;
/** Steps from the form root. */
export type Address = readonly Step[];
/** The positions, relative to a claimed value, that keep their data. */
export type Mask = (path: Address) => boolean;
/** An object of stored values. */
export type Fields = Readonly<Record<string, Raw>>;
/** The six stored kinds. */
export type Kind =
  | 'number'
  | 'string'
  | 'boolean'
  | 'null'
  | 'array'
  | 'object';

/** Every kind, in the model's order. */
export const KINDS: readonly Kind[] = [
  'number',
  'string',
  'boolean',
  'null',
  'array',
  'object',
];
/** The object with no bindings. */
export const NO_FIELDS: Fields = Object.freeze({});

/** Tell whether a value is a stored object. */
export const isObject = (value: Raw): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** Tell whether a value is a stored array. */
export const isArray = (value: Raw): value is readonly Raw[] =>
  Array.isArray(value);

/** The kind of a present value. */
export function kindOf(value: Raw): Kind {
  if (value === null) return 'null';
  if (isArray(value)) return 'array';
  const type = typeof value;
  if (
    type === 'number' ||
    type === 'string' ||
    type === 'boolean' ||
    type === 'object'
  )
    return type;
  throw new Error('wave reference: value outside the model: ' + type);
}

/** Own bindings of an object; any other value has none. */
export const fieldsOf = (value: Raw): Fields =>
  isObject(value) ? value : NO_FIELDS;
/** Positions of an array; any other value has none. */
export const positionsOf = (value: Raw): readonly Raw[] =>
  isArray(value) ? value : [];
/** Own binding at a key. */
export const readKey = (fields: Fields, key: string): Raw =>
  Object.prototype.hasOwnProperty.call(fields, key) ? fields[key] : undefined;

/** Build an object from key readings, leaving out the absent ones. */
export function objectFrom(entries: Iterable<readonly [string, Raw]>): Fields {
  const result: Record<string, Raw> = {};
  for (const [key, value] of entries) {
    if (value === undefined) delete result[key];
    else
      Object.defineProperty(result, key, {
        value,
        configurable: true,
        enumerable: true,
        writable: true,
      });
  }
  return result;
}
/** Replace the readings at the named keys. A named absence removes the key. */
export const overlay = (
  base: Fields,
  changes: Iterable<readonly [string, Raw]>,
): Fields => objectFrom([...Object.entries(base), ...changes]);

/** Tell whether a path exists. Only an array index beyond the length does not. */
export function hasPosition(root: Raw, path: Address): boolean {
  let value = root;
  for (const step of path) {
    if (typeof step === 'number' && step >= positionsOf(value).length)
      return false;
    value = readStep(value, step);
  }
  return true;
}
/** Read one child. */
export const readStep = (value: Raw, step: Step): Raw =>
  typeof step === 'number'
    ? positionsOf(value)[step]
    : readKey(fieldsOf(value), step);
/** Read a path; a missing binding, a vacancy and a missing position are all absent. */
export const readAt = (root: Raw, path: Address): Raw =>
  path.reduce(readStep, root);

/** Update a path, forming each required container. An index beyond the length changes nothing. */
export function modify(
  root: Raw,
  path: Address,
  update: (value: Raw) => Raw,
): Raw {
  if (path.length === 0) return update(root);
  const [step, ...rest] = path as [Step, ...Step[]];
  if (typeof step === 'string') {
    const fields = fieldsOf(root);
    return overlay(fields, [
      [step, modify(readKey(fields, step), rest, update)],
    ]);
  }
  const items = positionsOf(root);
  return items.map((item, index) =>
    index === step ? modify(item, rest, update) : item,
  );
}
/** Replace the value at a path. */
export const writeAt = (root: Raw, path: Address, value: Raw): Raw =>
  modify(root, path, () => value);

/** Resolve an input against the old reading. A key bound to `undefined` clears it. */
export function mergeInput(input: Raw, base: Raw): Raw {
  if (!isObject(input)) return input;
  const old = fieldsOf(base);
  return overlay(
    old,
    Object.entries(input).map(([key, child]) => [
      key,
      mergeInput(child, readKey(old, key)),
    ]),
  );
}

/** Keep the marked positions of a claim over a proposal. */
export function mix(mark: Mask, claim: Raw, proposal: Raw): Raw {
  if (claim === undefined) return proposal;
  if (!mark([])) return proposal;
  const child = (step: Step) =>
    mix(
      (path) => mark([step, ...path]),
      readStep(claim, step),
      readStep(proposal, step),
    );
  if (isObject(claim))
    return overlay(
      fieldsOf(proposal),
      Object.keys(claim).map((key) => [key, child(key)]),
    );
  if (isArray(claim)) return claim.map((_, index) => child(index));
  return claim;
}
/** Use the received bindings over a fallback. */
export const fill = (received: Raw, fallback: Raw): Raw =>
  mix(() => true, received, fallback);
/** The positions at which a value holds data. */
export const supportOf =
  (value: Raw): Mask =>
  (path) =>
    readAt(value, path) !== undefined;

/** Change the lengths of the arrays that only lead to protected data. */
export function adaptClaim(locked: Mask, claim: Raw, proposal: Raw): Raw {
  const child = (step: Step) =>
    adaptClaim(
      (path) => locked([step, ...path]),
      readStep(claim, step),
      readStep(proposal, step),
    );
  if (isObject(claim))
    return objectFrom(Object.keys(claim).map((key) => [key, child(key)]));
  if (!isArray(claim)) return claim;
  const items = claim.map((item, index) =>
    item === undefined ? undefined : child(index),
  );
  const needed = claim.reduce<number>(
    (length, item, index) =>
      item === undefined ? length : Math.max(length, index + 1),
    positionsOf(proposal).length,
  );
  const length = locked([]) ? claim.length : needed;
  return Array.from({ length }, (_, index) => items[index]);
}

/** Compare stored values. Key order is not part of a value. */
export function isSameValue(left: Raw, right: Raw): boolean {
  if (left === right) return true;
  if (isArray(left) && isArray(right))
    return (
      left.length === right.length &&
      left.every((item, index) => isSameValue(item, right[index]))
    );
  if (!isObject(left) || !isObject(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(right, key) &&
        isSameValue(left[key], right[key]),
    )
  );
}

/** Spell an address so that a key and an index stay distinct. */
export const keyOf = (path: Address): string => JSON.stringify(path);
/** Read an address back from its spelling. */
export const addressOf = (key: string): Address => JSON.parse(key) as Address;
/** Tell whether a path starts with a prefix. */
export const startsWith = (path: Address, prefix: Address): boolean =>
  prefix.length <= path.length &&
  prefix.every((step, index) => path[index] === step);
/** Order two number lists as a dictionary does. */
export function compareLists(
  left: readonly number[],
  right: readonly number[],
): number {
  const shared = Math.min(left.length, right.length);
  for (let index = 0; index < shared; index++)
    if (left[index] !== right[index]) return left[index]! - right[index]!;
  return left.length - right.length;
}
