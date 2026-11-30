import type {
  BlueprintExpression,
  PropertyDeclaration,
} from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';

/** An authored formula bound to one candidate slot. */
export interface BoundDerived {
  /** Occurrence key shared by passes over the same current layout. */
  readonly key: string;
  /** Stable slot for the addressed field. */
  readonly source: FieldSource;
  /** Current pointer used to resolve relative reads. */
  readonly pointer: string;
  /** Authored contribution establishing the formula's order. */
  readonly declaration: PropertyDeclaration;
  /** Compiled expression and immutable authored identity. */
  readonly expression: BlueprintExpression;
  /** Published and context paths passed as expression arguments. */
  readonly arguments: readonly string[];
  /** Key dependencies: expression reads, then every array-valued watch on the target, de-duplicated by authored text. */
  readonly reads: readonly string[];
}
