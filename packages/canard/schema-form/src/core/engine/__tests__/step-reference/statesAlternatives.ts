import type { CompiledTemplate } from './compileSchema/compiledTemplate';
import type { Template } from './types';

/**
 * Tell whether a declaration of an address has a `oneOf` or an `anyOf`, whose branches restrict the value together.
 * @param template - The address.
 */
export const statesAlternatives = (
  template: Template | CompiledTemplate,
): boolean =>
  'declarations' in template &&
  template.declarations.some(
    ({ schema }) => Array.isArray(schema.oneOf) || Array.isArray(schema.anyOf),
  );
