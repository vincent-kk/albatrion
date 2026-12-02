import type { JSONSchema } from '../../../../src';
import type { CellFixture, FieldHandle, InputKind, Step } from '../types';

/** Root composition keywords used by the typing scenarios. */
type RootSettings = Pick<
  JSONSchema,
  'if' | 'then' | 'else' | 'oneOf' | 'anyOf' | 'allOf' | 'required'
> & {
  controls?: { discriminator: string };
};

/**
 * Give each input kind an independent URL and initial form.
 * @param kind - Input implementation selected for this fixture.
 * @param id - Scenario identifier without the kind suffix.
 * @param title - Human-readable scenario name.
 * @param handles - Every leaf the drivers or checkpoints address.
 * @param properties - Root fields, including fields involved in a branch selection.
 * @param defaultValue - Original input to the Form.
 * @param steps - Ordered real interactions and checkpoints.
 * @param rootSettings - Fragments or controls configured on the root.
 * @returns One browser fixture and its serializable cell.
 */
export function cellFixture(
  kind: InputKind,
  id: string,
  title: string,
  handles: readonly FieldHandle[],
  properties: NonNullable<JSONSchema['properties']>,
  defaultValue: Record<string, unknown>,
  steps: readonly Step[],
  rootSettings: RootSettings = {},
): CellFixture {
  return {
    cell: {
      id: `${id}-${kind}`,
      title: `${title} (${kind})`,
      kind,
      handles,
      steps,
    },
    schema: { type: 'object', properties, ...rootSettings },
    defaultValue,
  };
}
