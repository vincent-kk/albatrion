import { hasOwnProperty } from '@winglet/common-utils/lib';
import { cloneLite } from '@winglet/common-utils/object';

import { arrayItemTemplate } from './arrayItemTemplate';
import { isArrayTemplate } from './isArrayTemplate';
import { isRecord } from './isRecord';
import type { Template, Value } from './types';
import { decodeToken } from './decodeToken';

/** A mutable comparison view for successive writes in one step. */
interface WorkingOutput {
  /** Read a canonical path from the output overlaid with earlier writes. */
  read: (path: string) => Value;
  /** Put the value as written into the overlay. */
  write: (path: string, value: Value) => void;
}

/**
 * Overlay raw writes on the step's starting output without projecting liveness or types.
 * @param template - Structure used when a write creates container ancestors.
 * @param output - Step's starting solved output.
 * @returns Comparison view owned by this step.
 */
export function workingOutput(
  template: Template,
  output: Value,
): WorkingOutput {
  let root = cloneLite(output);
  return {
    read: (path) => tokens(path).reduce(childValue, root),
    write(path, value) {
      const parts = tokens(path);
      if (parts.length === 0) {
        root = cloneLite(value);
        return;
      }
      root = container(root, template);
      let parent = root;
      let schema: Template | undefined = template;
      for (const key of parts.slice(0, -1)) {
        schema =
          schema &&
          (schema.properties.get(key) ??
            arrayItemTemplate(schema, Number(key)));
        const next = container(childValue(parent, key), schema);
        Object.defineProperty(parent, key, entry(next));
        parent = next;
      }
      const key = parts[parts.length - 1];
      if (value === undefined && isRecord(parent))
        Reflect.deleteProperty(parent, key);
      else Object.defineProperty(parent, key, entry(cloneLite(value)));
    },
  };
}

/** Decode an absolute pointer into its property and index names. */
function tokens(path: string): string[] {
  return path === ''
    ? []
    : path
        .slice(1)
        .split('/')
        .map(decodeToken);
}

/** Read only an existing own output entry. */
function childValue(value: Value, key: string): Value {
  return (isRecord(value) || Array.isArray(value)) && hasOwnProperty(value, key)
    ? Reflect.get(value, key)
    : undefined;
}

/** Reuse a comparison container or create the kind declared at its path. */
function container(value: Value, schema: Template | undefined) {
  if (isRecord(value) || Array.isArray(value)) return value;
  return isArrayTemplate(schema) ? [] : {};
}

/** Add one ordinary enumerable JSON entry without invoking a prototype setter. */
function entry(value: Value): PropertyDescriptor {
  return { value, enumerable: true, configurable: true, writable: true };
}
