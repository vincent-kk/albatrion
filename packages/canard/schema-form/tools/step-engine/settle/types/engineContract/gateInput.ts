import type { ExpressionInput, HostInput } from './expressionInput';

/**
 * One condition a contribution must pass, bound for that contribution. Its evaluation identity is the
 * authored address, the condition shape, the resolved host, and the target occurrence when `perTarget`
 * holds and the condition reads the target.
 */
export interface GateInput {
  /** Authored address of the condition. */
  readonly schemaPath: string;
  /** True when the contribution holds while the condition fails (`else`). */
  readonly negated: boolean;
  /** Where the condition evaluates. */
  readonly host: HostInput;
  /** True when the bound contribution can change the target's kinds, so a read of the target is a read per target. */
  readonly perTarget: boolean;
  /** Gates that must hold before this one is evaluated, bound for the same contribution. */
  readonly prerequisites: readonly GateInput[];
  /** What decides the gate. */
  readonly condition: GateConditionInput;
}

/** The four shapes of what decides a gate. */
export type GateConditionInput =
  | {
      /** An authored expression decides; its truthiness is the decision. */
      readonly expression: ExpressionInput;
    }
  | {
      /** An authored literal decides. */
      readonly literal: boolean;
    }
  | {
      /** `MountServices.guard` decides with the host's value. */
      readonly guarded: true;
      /** Property names the guarded schema reads, when they are known statically. */
      readonly names?: readonly string[];
    }
  | {
      /** Tag property of the host whose value selects the branch. */
      readonly property: string;
      /** Authored tag values, kept without coercion. */
      readonly values: readonly unknown[];
      /** True when the host's declared tag kinds make every value unreachable. */
      readonly unreachable: boolean;
    };
