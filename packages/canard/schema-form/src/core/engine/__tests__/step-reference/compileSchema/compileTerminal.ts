import { FormErrorCode, JSONSchemaError } from '@/schema-form/errors';

import { comparePosition } from '../comparePosition';
import { isRecord } from '../isRecord';
import type { SchemaDeclaration } from './compiledTemplate';

/**
 * Resolve a fixed terminal strategy before allocating the field's children.
 * @param declarations - Field contributions and their static admission scopes.
 * @returns Whether every admitting scope fixes this field as terminal.
 */
export function compileTerminal(
  declarations: readonly SchemaDeclaration[],
): true | undefined {
  const relevant = declarations.filter(
    ({ controlGroup, declarationOnly }) => !controlGroup && !declarationOnly,
  );
  const options = relevant
    .flatMap(({ schema, conditions, rank }) =>
      isRecord(schema.options) && typeof schema.options.terminal === 'boolean'
        ? [{ terminal: schema.options.terminal, conditions, rank }]
        : [],
    )
    .sort((left, right) => comparePosition(left.rank, right.rank))
    .reverse();
  if (!options.some(({ terminal }) => terminal)) return undefined;
  const shapes = relevant.filter(
    ({ fragment, reference }) => !fragment && !reference,
  );
  let strategy: boolean | undefined;
  for (const { conditions, schemaPath, schema } of relevant) {
    if (
      !shapes.some((shape) =>
        shape.conditions.every((condition) => conditions.includes(condition)),
      )
    )
      continue;
    const last = options.find((option) =>
      option.conditions.every((condition) => conditions.includes(condition)),
    );
    const terminal = last?.terminal ?? false;
    if (strategy !== undefined && strategy !== terminal)
      throw new JSONSchemaError(
        FormErrorCode.TerminalStrategyMismatch,
        'TERMINAL_STRATEGY_MISMATCH at ' +
          schemaPath +
          '; check the authored schema',
        { schemaPath, type: schema.type },
      );
    strategy = terminal;
  }
  return strategy || undefined;
}
