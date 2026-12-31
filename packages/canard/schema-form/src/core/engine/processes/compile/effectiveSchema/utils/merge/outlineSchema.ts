import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { EffectiveSchema } from '../../../../../structures/blueprint';

/**
 * Outline a merged schema so that two equal ones have one outline: its keywords with their simple values, and one level into its
 * lists and groups. Deeper content is not in it, so two of one outline still have to be compared.
 * @param effective - The merged schema.
 */
export function outlineSchema({
  schema,
  hasTypeConflict,
  typeConflictDeclaration,
}: EffectiveSchema): string {
  const outline = [String(hasTypeConflict), String(typeConflictDeclaration)];
  if (!isPlainObject<Record<string, unknown>>(schema))
    return [...outline, String(schema)].join();
  for (const [key, value] of Object.entries(schema)) {
    outline.push(key);
    if (isArray(value)) outline.push('[', ...value.map(outlineValue));
    else if (isPlainObject<Record<string, unknown>>(value))
      for (const [name, member] of Object.entries(value))
        outline.push(name, outlineValue(member));
    else outline.push(outlineValue(value));
  }
  return outline.join();
}

/** Name a simple value. Every object has one name, because deeper content is left out. */
const outlineValue = (value: unknown): string =>
  typeof value === 'object' && value !== null ? 'object' : String(value);
