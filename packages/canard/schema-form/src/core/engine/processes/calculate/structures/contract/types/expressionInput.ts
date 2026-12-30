/** The occurrence a rule evaluates at and reports at, relative to the occurrence its contribution targets. */
export interface HostInput {
  /** Edges to climb from the target; 0 is the target itself. */
  readonly climbSteps: number;
  /** The virtual group of this name under the occurrence reached by the climb, when the rule is hosted at a group. */
  readonly group?: string;
}

/** One argument of an expression. */
export type ReadInput =
  | {
      /** The whole form context object is the argument. */
      readonly context: true;
    }
  | {
      /** Edges to climb from the rule's host before descending. */
      readonly climbSteps: number;
      /** Names and positions to descend after the climb. */
      readonly steps: readonly (string | number)[];
    }
  | {
      /** The read starts at the root, whatever the host's depth. */
      readonly fromRoot: true;
      /** Names and positions to descend from the root. */
      readonly steps: readonly (string | number)[];
    };

/** A compiled authored expression. The same object on several contributions or gates is one rule. */
export interface ExpressionInput {
  /** Authored address of the expression, used in reports. */
  readonly schemaPath: string;
  /** Arguments in call order. */
  readonly reads: readonly ReadInput[];
  /**
   * Pure call of the authored expression; a throw is reported by the engine at the host.
   * @param values - The values of `reads`, in the same order, in an array made for this call. Where the
   *   author's code can change a list or an object among them, the call copies it first
   * @returns The expression's result
   */
  evaluate(values: unknown[]): unknown;
  /** Literals of a whole-expression strict comparison; present on `active` conditions only. */
  readonly literals?: readonly unknown[];
  /** The one value for which the expression fails, where it says `!==` and nothing else; present on `active` conditions only. */
  readonly differsFrom?: readonly unknown[];
}
