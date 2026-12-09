import type { PropertyDeclaration } from '../../../../../blueprint';
import type { BoundGate } from '../../../types/boundGate';

/** A gate's ordered local registration before several fields share its register. */
export interface FieldGateTargets {
  /** First scope binding at this field. */
  occurrence: BoundGate;
  /** All local enclosing scopes in authored order. */
  enclosingScopes: BoundGate[];
  /** Addresses whose projected conditions can change. */
  targets: Set<string>;
  /** A virtual or metadata facet can change outside the tracked value targets. */
  hasUnlistedProjectionTargets?: true;
  /** Targets supplying a raw type-selecting input. */
  rawTargets: Set<string>;
  /** Targets whose effective type can change descendant admission. */
  typeTargets: Set<string>;
  /** Targets whose strategy selection can change descendants. */
  strategyTargets?: Set<string>;
  /** Targets whose value, output or presence can change. */
  readingTargets: Set<string>;
  /** Targets whose active default contribution can change. */
  defaultTargets: Set<string>;
  /** Earliest affected target declaration for failure ordering. */
  reportingDeclaration?: PropertyDeclaration;
}
