import type { SchemaFormError } from '@/schema-form/errors';

import type { PropertyDeclaration } from '../../../blueprint';
import type { DeclarationKey } from '../../types/address';

/** Latest attempted evaluation of one authored occurrence in this calculation. */
export interface EquationFact {
  /** Authored target sequence used to order emitted facts. */
  readonly reportingDeclaration: PropertyDeclaration;
  /** Authored condition or expression identity. */
  readonly declaration: DeclarationKey;
  /** Data occurrence that owns the invocation. */
  readonly pointer: string;
  /** Exact type target when the condition ran separately for that field. */
  readonly target?: string;
  /** Provider or expression failure, when the invocation threw. */
  readonly error?: SchemaFormError;
  /** Refused result's data address when the value copy detected a back edge. */
  readonly refusedValuePath?: string;
}
