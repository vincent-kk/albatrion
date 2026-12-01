import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type {
  BlueprintNode,
  EffectiveSchema,
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../blueprint';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import { isTypeless } from './isTypeless';
import { readStaticAddressTypes } from './readStaticAddressTypes';

/** Valid serialized kinds, including null preserved separately by the runtime metadata. */
const kinds: readonly SchemaTypeName[] = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
];

/** The parts of a selected declaration that decide whether it contributes a type. */
type TypeContribution = Pick<
  PropertyDeclaration,
  'schema' | 'scope' | 'context' | 'gates'
>;

/**
 * Read the accepted types serialized by the engine's effective-schema intersection.
 * The effective schema also carries kinds the model does not count as type contributions: an unguarded
 * `oneOf`/`anyOf` alternative at the field contributes no type, and the field's own `const` or `enum` gives none
 * (literals inside an alternative stay type hints). When declarations are selected and none contributes a type,
 * the field's structure decides. A field with no selected declaration keeps its static types,
 * which its retained source is read by.
 * @param templates - Every layout at the address, including inactive routes
 * @param declarations - All declarations that can reach the address
 * @param effective - Immutable selected schema and conflict result
 * @param selected - Declarations selected for the field in this solution
 * @returns Selected types, or the static address types if none apply or they conflict
 */
export const readSelectedTypes = (
  templates: readonly BlueprintNode[],
  declarations: readonly BoundDeclaration[],
  effective: EffectiveSchema,
  selected: readonly TypeContribution[],
): readonly SchemaTypeName[] => {
  if (
    effective.hasTypeConflict ||
    typeof effective.schema === 'boolean' ||
    selected.length === 0
  )
    return readStaticAddressTypes(templates, declarations);
  const { type, nullable } = effective.schema;
  const hasConjunctionShape = declarations.some(
    ({ role, scope, context }) =>
      role === 'declaration' && scope === 'node' && context === 'conjunction',
  );
  if (
    type === undefined ||
    type === 'virtual' ||
    !selected.some((entry) => givesType(entry, hasConjunctionShape))
  )
    return readStaticAddressTypes(templates, declarations);
  const types = (isArray(type) ? type : [type]).filter(
    (entry): entry is SchemaTypeName => kinds.some((kind) => kind === entry),
  );
  if (nullable === true && !types.includes('null')) types.push('null');
  return types;
};

/**
 * Tell whether a selected declaration contributes a type: its own `type`, or literal kinds inside an alternative.
 * @param declaration - One selected declaration of the field
 * @param hasConjunctionShape - Whether the field's template has a node-scope conjunction declaration
 * @returns False for a typeless declaration (see `isTypeless`) and for the field's own untyped literals
 */
const givesType = (
  declaration: TypeContribution,
  hasConjunctionShape: boolean,
) => {
  const { schema, context } = declaration;
  if (
    typeof schema === 'boolean' ||
    isTypeless(declaration, hasConjunctionShape)
  )
    return false;
  return (
    hasOwnProperty(schema, 'type') ||
    (context === 'declaration' &&
      (hasOwnProperty(schema, 'const') || hasOwnProperty(schema, 'enum')))
  );
};
