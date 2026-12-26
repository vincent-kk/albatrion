/** Transcribes `models/Wave/Schema/Interpretation`, `Field` and `Lifecycle`. */
import {
  KINDS,
  type Kind,
  type Raw,
  isArray,
  isObject,
  kindOf,
  objectFrom,
  positionsOf,
} from './algebra';

/** The conversions a host supplies. They stay fixed while a schema narrows the kinds. */
export interface Conversions {
  /** Text for a value, tried first where text is allowed. */
  readonly asString: (value: Raw) => string | undefined;
  /** Any other reading of a value. */
  readonly fallback: (value: Raw) => Raw;
}
/** How one field reads its stored value. */
export interface Interpretation extends Conversions {
  readonly allows: (kind: Kind) => boolean;
}

/** Read a stored value under the selected kinds. */
export function readField(rule: Interpretation, stored: Raw): Raw {
  if (stored === undefined || rule.allows(kindOf(stored))) return stored;
  const text = rule.allows('string') ? rule.asString(stored) : undefined;
  const read = text === undefined ? rule.fallback(stored) : text;
  return read !== undefined && rule.allows(kindOf(read)) ? read : undefined;
}
/** Read the children of a branch as well. */
export function readBranch(
  rule: Interpretation,
  stored: Raw,
  child: (step: string | number, value: Raw) => Raw,
): Raw {
  const value = readField(rule, stored);
  if (isArray(value))
    return value.map((item, index) =>
      item === undefined ? undefined : child(index, item),
    );
  if (!isObject(value)) return value;
  return objectFrom(
    Object.entries(value).map(([key, item]) => [key, child(key, item)]),
  );
}
/** Give an entering field its default when its original is unreadable. */
export const startField = (
  rule: Interpretation,
  fallback: Raw,
  raw: Raw,
): Raw =>
  readField(rule, raw) === undefined && fallback !== undefined ? fallback : raw;
/** Decide one surviving field across an atomic write. */
export function updateField(
  rule: Interpretation,
  wasActive: boolean,
  isActive: boolean,
  fallback: Raw,
  stored: Raw,
  proposed: Raw,
): Raw {
  if (wasActive) return proposed;
  return isActive ? startField(rule, fallback, proposed) : stored;
}
/** Give a position inserted without a value the empty container its one kind allows. */
export function readInserted(
  rule: Interpretation,
  input: Raw,
  entered: Raw,
): Raw {
  if (input !== undefined || entered !== undefined) return entered;
  const kinds = KINDS.filter(rule.allows);
  if (kinds.length !== 1) return undefined;
  if (kinds[0] === 'object') return {};
  return kinds[0] === 'array' ? [] : undefined;
}
/** Start every position of a supplied array, or of the default array in its absence. */
export const startItems = (
  defaults: Raw,
  supplied: readonly Raw[],
  child: (index: number, fallback: Raw, raw: Raw) => Raw,
): readonly Raw[] =>
  supplied.map((item, index) =>
    child(index, positionsOf(defaults)[index], item),
  );
