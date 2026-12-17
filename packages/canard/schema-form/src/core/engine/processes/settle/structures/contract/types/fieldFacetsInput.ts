import type { CallbackSite } from './formEngine';
import type { ExpressionInput } from './expressionInput';

/** Exit value of a field: a literal, or a resolver the engine calls guarded with a copy of the output. */
export type InactiveValueInput =
  | {
      /** The literal exit value. */
      readonly value: unknown;
    }
  | {
      /**
       * Compute the exit value.
       * @param output - A copy of the field's output at the previous commit
       * @param site - The schema facts of the departing field and its parent
       * @returns The exit value
       */
      resolve(output: unknown, site: CallbackSite): unknown;
    };

/** Presentation controls of one contribution; an expression is evaluated once per host. */
export interface FlagsInput {
  /** `visible` control. */
  readonly visible?: boolean | ExpressionInput;
  /** `readOnly` control. */
  readonly readOnly?: boolean | ExpressionInput;
  /** `disabled` control. */
  readonly disabled?: boolean | ExpressionInput;
}
