import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type {
  BlueprintNode,
  EffectiveSchema,
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../blueprint';
import { readStructuralTypes } from './readStructuralTypes';
import { readTemplateTypes } from './readTemplateTypes';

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
 * the field's structure decides, with `null` added only by a contributing `nullable: true`. A field with no selected
 * declaration keeps its static types, which its retained source is read by.
 * @param template - Static type anchor for the field
 * @param effective - Immutable selected schema and conflict result
 * @param selected - Declarations selected for the field in this solution
 * @returns Narrowed types, the structural kinds of an untyped field, or the template's static type list on conflict
 */
export const readSelectedTypes = (
  template: BlueprintNode,
  effective: EffectiveSchema,
  selected: readonly TypeContribution[],
): readonly SchemaTypeName[] => {
  if (effective.hasTypeConflict || typeof effective.schema === 'boolean')
    return readTemplateTypes(template);
  const { type, nullable } = effective.schema;
  if (
    selected.length === 0 &&
    (type === undefined || type === 'virtual')
  )
    return readTemplateTypes(template);
  if (
    selected.length > 0 &&
    (type === undefined || type === 'virtual' || !selected.some(givesType))
  ) {
    const structural = readStructuralTypes(template);
    return selected.some(givesNull) && !structural.includes('null')
      ? [...structural, 'null']
      : structural;
  }
  const types = (isArray(type) ? type : [type]).filter(
    (entry): entry is SchemaTypeName => kinds.some((kind) => kind === entry),
  );
  if (nullable === true && !types.includes('null')) types.push('null');
  return types;
};

/**
 * Tell whether a selected declaration contributes a type: its own `type`, or literal kinds inside an alternative.
 * @param declaration - One selected declaration of the field
 * @returns False for an unguarded alternative at the field and for the field's own untyped literals
 */
const givesType = ({ schema, scope, context, gates }: TypeContribution) => {
  if (typeof schema === 'boolean') return false;
  if (scope === 'fragment' && context === 'declaration' && gates.length === 0)
    return false;
  return (
    hasOwnProperty(schema, 'type') ||
    (context === 'declaration' &&
      (hasOwnProperty(schema, 'const') || hasOwnProperty(schema, 'enum')))
  );
};

/**
 * Tell whether a selected declaration that contributes facets declares the field nullable.
 * @param declaration - One selected declaration of the field
 * @returns True for `nullable: true` outside an unguarded alternative at the field
 */
const givesNull = ({ schema, scope, context, gates }: TypeContribution) =>
  typeof schema !== 'boolean' &&
  schema.nullable === true &&
  !(scope === 'fragment' && context === 'declaration' && gates.length === 0);
