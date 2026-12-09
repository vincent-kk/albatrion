import type { PropertyDeclaration } from '../../../blueprint';

/** A deciding authored control contribution, including explicit undefined. */
export interface SelectedControl<
  Declaration extends PropertyDeclaration = PropertyDeclaration,
> {
  /** Authored location used for keys, expression lookup and diagnostics. */
  readonly schemaPath: string;
  /** Contribution whose order supplies this control, as the caller's selection typed it. */
  readonly declaration: Declaration;
  /** Literal or original expression syntax. */
  readonly value: unknown;
}
