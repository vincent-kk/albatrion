import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintSchema } from '../../../../structures/blueprint';
import {
  type AuthoredPosition,
  readChildPosition,
} from './createAuthoredReader/readChildPosition';

/** Reads an authored schema without the keys whose value is `undefined`. */
export type AuthoredReader = (schema: BlueprintSchema) => BlueprintSchema;

/** An authored object, whatever its position: its keys are read by name only. */
type AuthoredObject = Exclude<BlueprintSchema, boolean>;

/** One authored object at one position, with the references that lead to it. */
interface PlacedObject {
  readonly source: AuthoredObject;
  readonly position: AuthoredPosition;
  /** The source itself, or its copy once a key at or below it is left out. */
  result: AuthoredObject;
  /** Every key of a visited object that holds the source. */
  readonly holders: { readonly holder: PlacedObject; readonly key: string }[];
}

/** A key of a visited object that its copy leaves out, or binds to a child that is already a copy. */
interface KeyChange {
  readonly holder: PlacedObject;
  readonly key: string;
  readonly child?: PlacedObject;
}

/**
 * Create the reader through which one analysis reads authored schemas. A setting authored as `undefined` is one that
 * is not authored, so it is left out here, once, for every reader of the schema. Authored objects are not changed: an
 * object that loses a key and the objects that lead to it are copied, and the rest keeps its reference. The reader
 * remembers what it visited, so a shared or a self-containing schema costs one visit of each object and of each copy,
 * and reading a schema again costs one lookup.
 * @returns The reader. It returns a boolean schema, and a schema that authors no `undefined` setting, as given.
 */
export const createAuthoredReader = (): AuthoredReader => {
  const placed = new Map<AuthoredPosition, Map<AuthoredObject, PlacedObject>>();
  let pending: PlacedObject[] = [];
  let changes: KeyChange[] = [];

  const place = (source: AuthoredObject, position: AuthoredPosition): PlacedObject => {
    let known = placed.get(position);
    if (!known) placed.set(position, (known = new Map()));
    let entry = known.get(source);
    if (entry) return entry;
    entry = { source, position, result: source, holders: [] };
    known.set(source, entry);
    pending.push(entry);
    return entry;
  };

  const visit = (holder: PlacedObject): void => {
    const isList = isArray(holder.source);
    for (const key of Object.keys(holder.source)) {
      const value: unknown = Reflect.get(holder.source, key);
      if (value === undefined && !isList) changes.push({ holder, key });
      if (!isAuthoredObject(value)) continue;
      const position = isList ? holder.position : readChildPosition(holder.position, key);
      if (position === undefined) continue;
      const child = place(value, position);
      child.holders.push({ holder, key });
      if (child.result !== child.source) changes.push({ holder, key, child });
    }
  };

  const copy = (first: PlacedObject): void => {
    if (first.result !== first.source) return;
    first.result = copyObject(first.source);
    const copied = [first];
    for (let entry = copied.pop(); entry; entry = copied.pop())
      for (const { holder, key } of entry.holders) {
        if (holder.result === holder.source) {
          holder.result = copyObject(holder.source);
          copied.push(holder);
        }
        Reflect.set(holder.result, key, entry.result);
      }
  };

  return (schema) => {
    if (!isAuthoredObject(schema)) return schema;
    pending = [];
    changes = [];
    const root = place(schema, 'schema');
    for (let entry = pending.pop(); entry; entry = pending.pop()) visit(entry);
    for (const { holder, key, child } of changes) {
      copy(holder);
      if (child) Reflect.set(holder.result, key, child.result);
      else Reflect.deleteProperty(holder.result, key);
    }
    return root.result;
  };
};

/** Tell an object from the values that hold no key. */
const isAuthoredObject = (value: unknown): value is AuthoredObject =>
  typeof value === 'object' && value !== null;

/** Copy the own keys in their order, a key named `__proto__` included, and keep the prototype. */
const copyObject = (source: AuthoredObject): AuthoredObject =>
  Object.setPrototypeOf(
    isArray(source) ? source.slice() : { ...source },
    Object.getPrototypeOf(source),
  );
