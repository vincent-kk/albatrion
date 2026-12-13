import type {
  BlueprintExpression,
  PropertyDeclaration,
} from '../../../blueprint';
import type { BoundGate } from './boundGate';

/** One presentation flag expression bound at its host: a sink equation of the relation. */
export interface BoundFlag {
  /** Decision register key, one per host and authored flag control. */
  readonly key: string;
  /** Concrete pointer where relative reads begin: the field, or the owner declaring it through `fields`. */
  readonly host: string;
  /** Compiled `visible`, `readOnly` or `disabled` expression. */
  readonly expression: BlueprintExpression;
  /** Published or context addresses passed in expression order. */
  readonly reads: readonly string[];
  /** First target's contribution: the authored rank and the declaration a failure reports. */
  readonly declaration: PropertyDeclaration;
  /** Conditions of the declarations carrying the control, whose decisions select it at a target. */
  readonly prerequisites: readonly BoundGate[];
  /** A flag is admitted per target by selection, never through shared gate alternatives. */
  readonly admission?: never;
  /** A flag reads published output only, never a type target's raw source. */
  readonly rawTarget?: never;
  /** A flag reads published output only, never a stored host. */
  readonly readsStoredHost?: never;
  /** A flag passes its reads in expression order, never as a named-property view. */
  readonly ifNames?: never;
}
