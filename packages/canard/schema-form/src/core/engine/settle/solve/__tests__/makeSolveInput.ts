import { blueprint } from '../../../blueprint';
import type { BlueprintOptions, BlueprintSchema } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { SolveInput } from '../../types/solve';

/**
 * Bind a plain root source to the current blueprint without mounting a form.
 * @param schema - Authored form schema supplied independently to both implementations
 * @param value - Raw caller value, including absence
 * @param options - Internal blueprint options used by this Solve witness
 * @returns First-solve input with a root store and no preceding solution
 */
export const makeSolveInput = (
  schema: BlueprintSchema,
  value: ModelValue,
  options?: BlueprintOptions,
): SolveInput => {
  const compiled = blueprint(schema, options);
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
          value,
        },
      ],
    ]),
    resolveSourceSlot: (path, _template, parentSlot) => {
      const name = path.at(-1);
      return name === undefined
        ? rootSlot
        : `${parentSlot}/${JSON.stringify(name)}`;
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
