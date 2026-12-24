import type { ExpressionInput } from '../../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../../types/buildScope';
import { buildExpression } from '../buildExpression';
import { getControlPath } from './getControlPath';

/**
 * Read one control of a contribution: a literal boolean, else the compiled expression at its address. The blueprint
 * compiles an expression only for a control authored as a string, so the address is looked up only then.
 * @param scope - The build's caches
 * @param controls - The controls that count for the contribution (empty for a fragment's)
 * @param authored - The controls authored at the contribution's address, whatever their scope
 * @param schemaPath - The contribution's authored address
 * @param key - The control's name
 * @returns The boolean, the expression input, or undefined when neither is authored
 */
export function readControl(
  scope: BuildScope,
  controls: Readonly<Record<string, unknown>>,
  authored: Readonly<Record<string, unknown>>,
  schemaPath: string,
  key: string,
): boolean | ExpressionInput | undefined {
  const value = controls[key];
  if (typeof value === 'boolean') return value;
  if (typeof authored[key] !== 'string') return undefined;
  const expression = scope.expressionsByPath.get(getControlPath(schemaPath, key));
  return expression && buildExpression(scope, expression);
}
