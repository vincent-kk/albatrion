import { everyKind } from './everyKind';
import type { Kind, Template } from './types';

/**
 * Read the kinds of an address independently of selection or supplied value.
 * @param template - Declaration evidence scoped to this address.
 * @returns Authored kinds, or the structural kind of an uncompiled reference fixture.
 */
export function readStaticAddressKinds(template: Template): readonly Kind[] {
  if (template.virtualMembers) return everyKind;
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
