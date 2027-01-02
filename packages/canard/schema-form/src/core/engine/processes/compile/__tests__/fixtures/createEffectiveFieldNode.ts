import type {
  BlueprintNode,
  PropertyDeclaration,
} from '../../../../structures/blueprint';
import type { BlueprintSchema } from '../../../../structures/blueprint';

/**
 * Construct a renderer-free node fixture for the effective-schema contract.
 * @param schemas - Contributions ordered by their authored fixture positions.
 * @param overrides - Node metadata needed by a particular contract example.
 * @param declarations - Per-contribution context or gate overrides.
 * @returns A complete structural node without constructing an engine instance.
 */
export const createEffectiveFieldNode = (
  schemas: readonly BlueprintSchema[],
  overrides: Partial<BlueprintNode> = {},
  declarations: readonly Partial<PropertyDeclaration>[] = [],
): BlueprintNode => ({
  id: 0,
  path: '/value',
  schemaPath: '#/properties/value',
  kind: 'string',
  schemaType: 'string',
  isNullable: false,
  strategyCapability: { kind: 'terminal' },
  childEntries: [],
  declarations: schemas.map((schema, id) => ({
    id,
    name: 'value',
    path: '/value',
    schemaPath: `#/allOf/${id}`,
    schema,
    fragmentId: id,
    role: 'declaration',
    context: 'conjunction',
    scope: 'node',
    isValidationOnly: false,
    gates: [],
    order: [id],
    isInherited: false,
    hostPath: '',
    ...declarations[id],
  })),
  ...overrides,
});
