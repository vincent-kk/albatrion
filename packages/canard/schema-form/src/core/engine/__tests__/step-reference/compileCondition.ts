import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { isRecord } from './isRecord';
import { same } from './same';
import type { Expression, Value } from './types';

/**
 * Compile the JSON Schema predicate keywords used by requirement fixtures.
 * @param schema - The condition schema, typed as data until checked.
 * @returns The exact predicate over the host's solved output.
 */
export function compileCondition(schema: Value): Expression {
  const paths: string[] = [];
  const run = decode(schema, '.', paths);
  return { paths, run };
}

/** Predicate evaluated over the ordered tuple collected during compilation. */
type Predicate = (inputs: Value[]) => boolean;

/**
 * Decode one condition node and append the outputs that it needs.
 * @param schema - Condition at the current relative path.
 * @param path - Address inside the gate's host.
 * @param paths - Output dependency list being constructed.
 * @returns Predicate on the same dependency tuple.
 */
function decode(schema: Value, path: string, paths: string[]): Predicate {
  if (typeof schema === 'boolean') return () => schema;
  if (!isRecord(schema)) throw new OutsideReferenceError('if');
  const predicates = Object.entries(schema).map(([keyword, value]) => {
    if (keyword === 'properties') {
      if (!isRecord(value)) throw new OutsideReferenceError(keyword);
      const children = Object.entries(value).map(([name, child]) => {
        const childPath = append(path, name);
        const index = paths.push(childPath) - 1;
        const run = decode(child, childPath, paths);
        return (inputs: Value[]) => inputs[index] === undefined || run(inputs);
      });
      return (inputs: Value[]) => children.every((child) => child(inputs));
    }
    const index = paths.push(path) - 1;
    if (keyword === 'const')
      return (inputs: Value[]) => same(inputs[index], value);
    if (keyword === 'enum' && Array.isArray(value))
      return (inputs: Value[]) =>
        value.some((candidate) => same(inputs[index], candidate));
    if (
      keyword === 'required' &&
      Array.isArray(value) &&
      value.every((key) => typeof key === 'string')
    )
      return (inputs: Value[]) => {
        const host = inputs[index];
        return (
          !isRecord(host) || value.every((key) => hasOwnProperty(host, key))
        );
      };
    throw new OutsideReferenceError(keyword);
  });
  return (inputs) => predicates.every((run) => run(inputs));
}
