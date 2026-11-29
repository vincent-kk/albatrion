import { blueprint } from '../../../blueprint';
import type { BlueprintSchema } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { SolveInput } from '../../types/solve';

/**
 * Bind a plain root source to the current blueprint without mounting a form.
 * @param schema - Authored form schema supplied independently to both implementations
 * @param value - Raw caller value, including absence
 * @returns First-solve input with a root store and no preceding solution
 */
export const makeSolveInput = (
  schema: BlueprintSchema,
  value: ModelValue,
): SolveInput => {
  const compiled = blueprint(schema, {
    deferRecursiveShape: true,
    bindUnionChildren: true,
  });
  const rootSlot = 'root';
  return {
    blueprint: compiled,
    context: {},
    sources: new Map([
      [
        rootSlot,
        {
          slot: rootSlot,
          template: compiled.root.id,
          path: [],
          hasSource: value !== undefined,
          value,
        },
      ],
    ]),
    resolveSourceSlot: (path, template, parentSlot) => {
      const name = path.at(-1);
      return name === undefined
        ? rootSlot
        : `${parentSlot}/${JSON.stringify([name, typeof name === 'number' ? template : null])}`;
    },
    memory: new Map(),
    previouslyLiveInstances: new Set(),
    nextInstance: 0,
    invalidatedAncestors: [],
    provenance: [],
    lineage: new Map(),
    disableAutomaticWrites: false,
  };
};
