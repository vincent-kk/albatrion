import type { Optional } from '@aileron/declare';

import type { AnalysisContext } from '../../../types/analysis';
import type { PropertyDeclaration } from '../../../types/node';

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
    (types && !types.includes('object') && !types.includes('array'))
  )
    return undefined;
  const verdicts = (context.terminalVerdicts ??= new Map());
  const { schemaPath, schema } = declaration;
  if (!verdicts.has(schemaPath)) verdicts.set(schemaPath, predicate(schema));
  return verdicts.get(schemaPath);
}
