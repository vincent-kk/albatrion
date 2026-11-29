import { readAddress } from '../readAddress';
import { readFormOutput } from '../readFormOutput';
import type { DeclarationFailure, Expression, Field, State } from '../types';

/**
 * Evaluate the selected unset predicate against the departing lifetime's commit.
 * @param before - Last successful solved state, including the form context.
 * @param field - Field whose current liveness has ended.
 * @param control - Boolean or expression selected in the preceding commit.
 * @param recordFailure - Operation-local declaration diagnostics.
 * @returns Whether the declaration supplies a clear on departure.
 */
export function shouldUnsetOnDeparture(
  before: State | undefined,
  field: Field,
  control: boolean | Expression | undefined,
  recordFailure: (failure: DeclarationFailure) => void,
): boolean {
  if (control === undefined || typeof control === 'boolean')
    return control === true;
  if (!before) return false;
  const { instance } = field.slot;
  const previous = [...before.committed].find(
    ([, value]) => value.instance === instance,
  );
  if (!previous) return false;
  const [path] = previous;
  const root = before.committed.get('')?.output;
  try {
    return Boolean(
      control.run(
        control.paths.map((input) => {
          const address = readAddress(path, input);
          return address === '@'
            ? before.context
            : readFormOutput(root, address);
        }),
      ),
    );
  } catch (cause) {
    recordFailure({
      kind: 'inactive',
      path,
      instance,
      declaration: field.template.order,
      schemaPath:
        control.schemaPath ??
        field.template.schemaPath + '/controls/unsetOnInactive',
      cause,
    });
    return false;
  }
}
