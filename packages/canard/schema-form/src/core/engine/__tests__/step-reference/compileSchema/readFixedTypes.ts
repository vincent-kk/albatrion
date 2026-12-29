import type { Kind } from '../types';
import type { SchemaDeclaration } from './compiledTemplate';
import { readExplicitKinds } from './readExplicitKinds';

/**
 * Read the types that the declarations of an address without a condition state together.
 * @param declarations - Every declaration of the address.
 * @returns The kinds that all of them take, or undefined when none states a type.
 */
export function readFixedTypes(
  declarations: readonly SchemaDeclaration[],
): Kind[] | undefined {
  let fixed: Kind[] | undefined;
  for (const { schema, conditions, controlGroup, declarationOnly } of declarations) {
    if (conditions.length || controlGroup || declarationOnly) continue;
    const stated = readExplicitKinds(schema);
    if (!stated) continue;
    fixed = fixed ? fixed.filter((kind) => stated.includes(kind)) : stated;
  }
  return fixed;
}
