import { assert, expect } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';

import { readFieldNodeErrors } from '../../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../../utils/route/routeValidationIssues';
import { runFieldNodeValidation } from '../../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './createRoutingTree';
import type { RouteOracleValidator } from './routeOracle/routeOracleValidators';

/** Expected placement of the false schema verdict for one authored document. */
interface FalseSchemaPlacement {
  /** Name identifying the schema in assertion failures. */
  readonly name: string;
  /** Authored schema and initial value of the form. */
  readonly schema: BlueprintSchema;
  /** Editable shape when the form cannot mount the authored validator schema. */
  readonly mountSchema?: BlueprintSchema;
  /** Expected emitted value when the form reshapes the load input. */
  readonly emitted?: object;
  /** Initial value loaded through the normal mount. */
  readonly value: unknown;
  /** Original data pointer of the false schema verdict. */
  readonly dataPath: string;
  /** Expected receiving node pointer, or null for a hidden issue. */
  readonly owner: string | null;
  /** Whether the receiving node stores the issue in its nested-value list. */
  readonly nested?: boolean;
  /** Name reported by AJV for propertyNames issues only. */
  readonly rejectedKey?: string;
}

/**
 * Checks the verdict and exact receiving list using the built validator plugin and live tree.
 * @param config - Validator configuration for the document.
 * @param scene - Schema, value and expected destination.
 */
export const expectFalseSchemaPlacement = async (
  config: RouteOracleValidator,
  scene: FalseSchemaPlacement,
): Promise<void> => {
  const validator = config.create();
  const root = createRoutingTree({
    jsonSchema: scene.mountSchema ?? scene.schema,
    defaultValue: scene.value,
    validator,
  });
  expect
    .soft(root.__outputValue__, scene.name)
    .toEqual(scene.emitted ?? scene.value);
  const issues =
    scene.mountSchema !== undefined
      ? await validator.compile(scene.schema)(root.__outputValue__)
      : await runFieldNodeValidation(root);
  assert.isDefined(issues);
  assert.isNotNull(issues);
  const verdicts = issues.filter(({ keyword }) => keyword === 'false schema');
  expect
    .soft(
      verdicts.map(({ dataPath, rejectedKey }) => [dataPath, rejectedKey]),
      scene.name,
    )
    .toEqual([[scene.dataPath, scene.rejectedKey]]);

  routeValidationIssues([root], issues);
  const nodes = [root];
  const placements: { path: string; list: string }[] = [];
  for (const node of nodes) {
    nodes.push(...(node.children ?? []));
    if (
      readFieldNodeErrors(node).some(
        ({ keyword }) => keyword === 'false schema',
      )
    )
      placements.push({ path: node.path, list: 'errors' });
    if (
      node.nestedValueErrors?.some(({ keyword }) => keyword === 'false schema')
    )
      placements.push({ path: node.path, list: 'nestedValueErrors' });
  }
  expect.soft(placements, scene.name).toEqual(
    scene.owner === null
      ? []
      : [
          {
            path: scene.owner,
            list: scene.nested ? 'nestedValueErrors' : 'errors',
          },
        ],
  );
};
