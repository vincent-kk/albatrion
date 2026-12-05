import { append } from '../append';
import type { ConditionProvider } from '../compileCondition';
import type { Expression, Value } from '../types';
import { conditionReadNames } from './conditionReadNames';

/**
 * Bind a provider's predicate to the complete view it can inspect.
 * @param schema - Authored condition received by the provider.
 * @param provider - Provider independent of the runtime engine.
 * @returns Predicate expression and ordered projected paths.
 */
export function conditionExpression(
  schema: Value,
  provider: ConditionProvider,
): Expression {
  const predicate = provider(schema);
  const names = conditionReadNames(schema);
  return names === undefined
    ? { paths: ['.'], wholeHostInputs: [0], run: ([view]) => predicate?.(view) }
    : {
        paths: names.map((name) => append('.', name)),
        run: (values) =>
          predicate?.(
            Object.fromEntries(
              names.flatMap((name, index) =>
                values[index] === undefined ? [] : [[name, values[index]]],
              ),
            ),
          ),
      };
}
