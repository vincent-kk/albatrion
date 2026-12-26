import type { ExpressionInput } from './expressionInput';

/** Presentation controls of one contribution; an expression is evaluated once per host. */
export interface FlagsInput {
  /** `visible` control. */
  readonly visible?: boolean | ExpressionInput;
  /** `readOnly` control. */
  readonly readOnly?: boolean | ExpressionInput;
  /** `disabled` control. */
  readonly disabled?: boolean | ExpressionInput;
}
