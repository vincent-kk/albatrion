import type { SchemaFormError } from '@/schema-form/errors';

import type { PropertyDeclaration } from '../../blueprint';

import type {
  DeclarationKey,
  FieldPath,
  InstanceId,
  RuleInstance,
} from './address';
import type { CausalOrigin } from './budget';

/** Occurrence identity shared by successful and failed evaluations. */
interface EvaluationOccurrence {
  /** Authored declaration or condition-clause key. */
  readonly declaration: DeclarationKey;
  /** The field or host lifetime that owns the evaluation. */
  readonly instance: InstanceId;
  /** Target when the condition is evaluated separately for each target. */
  readonly target?: {
    /** Bound address of the separately evaluated target. */
    readonly path: FieldPath;
    /** Stable slot distinguishes target folds sharing one path. */
    readonly slot: string;
    /** Live target identity, when one is installed. */
    readonly instance?: InstanceId;
  };
  /** Data pointer of a declaration result refused by the shared copy. */
  readonly refusedValuePath?: string;
}

/** One evaluation occurrence. A later success clears only the same key's error. */
export type DeclarationEvaluation = EvaluationOccurrence &
  (
    | {
        readonly error?: undefined;
      }
    | {
        /** Latest failure, if this evaluation threw or was refused. */
        readonly error: SchemaFormError;
        /** Authored position common to the clauses of this declaration. */
        readonly reportingDeclaration: Pick<PropertyDeclaration, 'id' | 'order'>;
        /** Typed address at the time of evaluation. */
        readonly occurrence: FieldPath;
      }
  );

/** Exhaustion before an attempted action. Published error vocabulary is mapped at the edge. */
export type BudgetFailure =
  | {
      /** The first changed evaluation that exceeds a loop member's allowance. */
      readonly kind: 'loop';
      /** Changed evaluations each exhausted member completed before the refused one: the loop's cap. */
      readonly iterations: number;
      /** Members of the exhausted component in authored order. */
      readonly members: readonly (RuleInstance & {
        /** Bound address even if the diagnostic sweep leaves this occurrence inactive. */
        readonly dataPath: string;
      })[];
    }
  | {
      /** The first expansion that exceeds an array occurrence's allowance. */
      readonly kind: 'arrayExpansion';
      /** Supplying formula, bound to the occurrence that reached the limit. */
      readonly formula: RuleInstance;
      /** Array occurrence whose position discovery exhausted the limit. */
      readonly path: FieldPath;
    }
  | {
      /** A layer whose path count or per-origin volume exceeds its allowance. */
      readonly kind: 'lineage';
      /** Repeated authored declaration and the involved lifetimes. */
      readonly members: readonly (RuleInstance & {
        /** Requested address when a recursive materialization would exceed the budget. */
        readonly materializedPath?: FieldPath;
        /** First charging lifetime when this member belongs to an exhausted origin. */
        readonly origin?: CausalOrigin;
      })[];
    };
