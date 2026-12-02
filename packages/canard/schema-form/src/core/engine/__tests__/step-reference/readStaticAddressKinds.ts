import type { Kind, Template } from './types';

/** Every accepted kind at the synthetic address of a virtual group. */
const virtualKinds: readonly Kind[] = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
];

/**
 * Read the kinds of an address independently of selection or supplied value.
 * @param template - Declaration evidence scoped to this address.
 * @param hasTypeConflict - Prefer the fixed conjunction when selection conflicts.
 * @returns Authored kinds, or the structural kind of an uncompiled reference fixture.
 */
export function readStaticAddressKinds(
  template: Template,
  hasTypeConflict = false,
): readonly Kind[] {
  if (template.virtualMembers) return virtualKinds;
  if (hasTypeConflict && template.fixedNodeTypes?.length)
    return template.fixedNodeTypes;
  if (template.staticNodeTypes?.length) return template.staticNodeTypes;
  if (template.base.types?.length) return template.base.types;
  if (
    template.items ||
    template.prefixItems ||
    template.schema.items !== undefined
  )
    return ['array'];
  if (template.properties.size || template.schema.properties !== undefined)
    return ['object'];
  return [];
}
