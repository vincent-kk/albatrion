import type {
  BlueprintExpression,
  BlueprintGate,
  PropertyDeclaration,
} from '../../../blueprint';

/** One independent condition invocation at a bound data occurrence. */
export interface BoundGate {
  /** Stable register key, shared by complementary branches. */
  readonly key: string;
  /** Condition as authored, with prerequisites and branch polarity. */
  readonly gate: BlueprintGate;
  /** Concrete pointer where relative reads begin. */
  readonly host: string;
  /** Blueprint expression for a string condition. */
  readonly expression?: BlueprintExpression;
  /** Published or context addresses passed in expression order. */
  readonly reads: readonly string[];
  /** Selected declaration that establishes the gate's authored rank. */
  readonly declaration: PropertyDeclaration;
  /** Other clauses necessary before this condition can apply. */
  readonly prerequisites: readonly BoundGate[];
}
