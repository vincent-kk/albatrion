import type { Optional } from '@aileron/declare';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { AnalysisContext } from '../../../types/analysis';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';

/**
 * Read the injected renderer decision once for this authored position.
 * @param context - Blueprint-local storage and the pure renderer predicate.
 * @param declaration - Authored contribution, before schema merging.
 * @returns The renderer decision, including an abstention.
 */
export function readDeclarationTerminalVerdict(
  context: AnalysisContext,
  declaration: PropertyDeclaration,
): Optional<boolean> {
  const predicate = context.options.isTerminal;
  const types = declaration.ownTypes;
  if (
    !predicate ||
    (types && !types.includes(SCHEMA_TYPE_OBJECT) && !types.includes(SCHEMA_TYPE_ARRAY))
  )
    return undefined;
  const verdicts = (context.terminalVerdicts ??= new Map());
  const { schemaPath, schema } = declaration;
  if (!verdicts.has(schemaPath)) verdicts.set(schemaPath, predicate(schema));
  return verdicts.get(schemaPath);
}
