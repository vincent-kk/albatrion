import type { SchemaTypeName } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { HandlerContext } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';

/** An admitted field and the results of reading its subtree. */
export interface ProjectedField {
  /** Existing or provisional store slot, including its raw source. */
  readonly source: FieldSource;
  /** Authored location of the template for this occurrence. */
  readonly schemaPath: string;
  /** Selected schema metadata for the field and its reactions. */
  readonly schema: HandlerContext['jsonSchema'];
  /** Allowed JSON kinds after selection. */
  readonly types: readonly SchemaTypeName[];
  /** Interpreted value before applying the field's projection options. */
  readonly value: ModelValue;
  /** Value supplied to the parent, including absence. */
  readonly output: ModelValue;
  /** Admitted direct children in authored order. */
  readonly children: readonly ProjectedField[];
}
