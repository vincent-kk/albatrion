import { OutsideReferenceError } from '../OutsideReferenceError';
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
  const options = declarations.flatMap(
    ({ schema, conditions, controlGroup, declarationOnly }) =>
      !controlGroup &&
      !declarationOnly &&
      isRecord(schema.options) &&
      typeof schema.options.terminal === 'boolean'
        ? [{ isTerminal: schema.options.terminal, conditions }]
        : [],
  );
  const terminals = options.filter(({ isTerminal }) => isTerminal);
  if (!terminals.length) return undefined;
  if (
    options.some(({ isTerminal }) => !isTerminal) ||
    declarations.some(
      ({ conditions, fragment, reference, controlGroup, declarationOnly }) =>
        !fragment &&
        !reference &&
        !controlGroup &&
        !declarationOnly &&
        !terminals.some((entry) =>
          entry.conditions.every((condition) => conditions.includes(condition)),
        ),
    )
  )
    throw new OutsideReferenceError('options.terminal: conflicting strategies');
  return true;
}
