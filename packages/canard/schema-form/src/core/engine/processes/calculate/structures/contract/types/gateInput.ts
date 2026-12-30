import type { ExpressionInput, HostInput } from './expressionInput';

/**
 * One condition a contribution must pass, bound for that contribution. Its evaluation identity is the
 * authored address, condition shape, resolved host and chain of prerequisites.
 */
export interface GateInput {
  /** Authored address of the condition. */
  readonly schemaPath: string;
  /** True when the contribution holds while the condition fails (`else`). */
  readonly negated: boolean;
  /** Where the condition evaluates. */
  readonly host: HostInput;
  /**
   * Present on an `active` that shows or hides the whole field: the field's own, one of a schema its `$ref` reaches, or
   * one an entry of the parent's `controls.fields` gives it. A field shows only while every such condition of its
   * applied contributions holds. Every other gate decides whether its contribution applies.
   */
  readonly decidesField?: {
    /** Conditions of the declaration that authored the `controls.fields` entry. The entry counts only while they hold. */
    readonly appliesWhen: readonly GateInput[];
  };
  /**
   * True for the `active` of a field, the target or one around it. The first reading of loaded data looks past such a
   * condition; any other one belongs to a fragment, which takes no part before it is chosen.
   */
  readonly isOfField: boolean;
  /** It counts as passed while no condition is decided (`BlueprintGate.isAssumed`). */
  readonly isAssumed?: true;
  /** It holds unless the condition does with its polarity, so also while there is no decision (`BlueprintGate.isRefused`). */
  readonly isRefused?: true;
  /** Gates that must hold before this one is evaluated, bound for the same contribution. */
  readonly prerequisites: readonly GateInput[];
  /** What decides the gate. */
  readonly condition: GateConditionInput;
}

/** The shapes of what decides a gate. */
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
    }
  | {
      /**
       * The place that uses the template answers, by the index of the question: whether the conditions around the template
       * let a declaration of its root apply, or whether one that a recursive property states itself holds.
       */
      readonly answer: number;
      /** Whether the answer is yes whenever the field that uses the template shows. */
      readonly isImplied: boolean;
      /** The authored addresses of those conditions. */
      readonly authoredPaths: readonly string[];
    }
  | {
      /** One of several lists of conditions has to hold. Equal for conditions that ask the same lists. */
      readonly ways: string;
      /** An open alternative asks it before it gives children (`GateWays.after`), so it chooses no declaration. */
      readonly isAdmission?: true;
      /** The conditions of each list, told from the host of this one. */
      readonly lists: readonly (readonly GateInput[])[];
    };
