import type { BlueprintSchema } from '../../../../structures/blueprint';
import { mountPublicTree } from './mountPublicTree';

/** Readings of one settled load that a declaration order must not change. */
export interface SettledReadings {
  /** The root value after the load. */
  value: unknown;
  /** Effective type list of each requested path, or `(absent)` without a node there. */
  types: Record<string, unknown>;
  /** Root diagnostics status after the load. */
  status: unknown;
  /** Code or message of an error the load threw, if any. */
  thrown?: string;
}

/**
 * Load a form once and read what its gates decided.
 * @param schema - Authored schema to mount with the shipping engine
 * @param load - First-load snapshot
 * @param typePaths - Paths whose effective type list is read
 * @returns The root value, the type lists, the status, and a thrown error's code
 */
export const readSettledForm = (
  schema: BlueprintSchema,
  load: unknown,
  typePaths: readonly string[] = [],
): SettledReadings => {
  let mounted: ReturnType<typeof mountPublicTree>;
  try {
    mounted = mountPublicTree(schema, load);
  } catch (error) {
    const code = Reflect.get(Object(error), 'code');
    return {
      value: undefined,
      types: {},
      status: 'thrown',
      thrown: typeof code === 'string' ? code : String(error),
    };
  }
  const { root } = mounted;
  const types: Record<string, unknown> = {};
  for (const path of typePaths) {
    const node = root.find(path);
    types[path] = node
      ? [Reflect.get(Object(node.jsonSchema), 'type')].flat()
      : '(absent)';
  }
  return { value: root.value, types, status: root.diagnostics.status };
};
