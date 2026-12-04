import type {
  BlueprintExpression,
  PropertyDeclaration,
} from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import type { TupleElement } from './boundDeclaration';

/** An authored formula bound to one candidate slot. */
export interface BoundDerived {
  /** Occurrence key shared by passes over the same current layout. */
  readonly key: string;
  /** Stable slot for the addressed field. */
  readonly source: Pick<FieldSource, 'slot' | 'path'>;
  /** Current pointer used to resolve relative reads. */
  readonly pointer: string;
  /** Address a failure of this formula is reported at: the field, or the virtual group whose formula it is. */
  readonly reportPointer: string;
  /** Authored contribution establishing the formula's order. */
  readonly declaration: PropertyDeclaration;
  /** Compiled expression and immutable authored identity. */
  readonly expression: BlueprintExpression;
  /** Present for a virtual group's formula: the expression yields the group's tuple and this field takes one element. */
  readonly element?: TupleElement;
  /** Published and context paths passed as expression arguments. */
  readonly arguments: readonly string[];
  /** Key dependencies: expression reads, then every array-valued watch on the target, de-duplicated by authored text. */
  readonly reads: readonly string[];
}
