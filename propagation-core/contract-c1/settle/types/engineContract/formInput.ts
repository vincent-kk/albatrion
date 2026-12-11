/**
 * The static input of the propagation engine, built once per blueprint by `describeBlueprint`.
 * Every object is frozen and is its own identity. Member names are input vocabulary: prefix-less adjectives.
 * @module
 */
import type { CallbackSite } from './formEngine';

/** A JSON kind the model distinguishes. */
export type Kind =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'null';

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
   * @param values - The values of `reads`, in the same order
   * @returns The expression's result
   */
  evaluate(values: readonly unknown[]): unknown;
  /** True when `reads` lists every value the expression can observe. */
  readonly exhaustive: boolean;
  /** Literals of a whole-expression strict comparison; present on `active` conditions only. */
  readonly literals?: readonly unknown[];
}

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

/** Kinds a contribution states for its target. */
export interface KindsInput {
  /** Accepted kinds in authored order. */
  readonly names: readonly Kind[];
  /** True when `type` is authored; false when the kinds are inferred from structure or literals. An inferred list never narrows kinds already established. */
  readonly explicit: boolean;
  /** True when the row these kinds select can hold children. */
  readonly branchable: boolean;
}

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

/** One authored contribution bound to the edge that carries it. List order on an edge is the model's total order. */
export interface ContributionInput {
  /** The author's address; for a `fields` entry `.../controls/fields/<i>`, for another child-addressed control the address before `controls`. */
  readonly schemaPath: string;
  /** `declaration` admits the field; `overlay` adds facets only. */
  readonly role: 'declaration' | 'overlay';
  /** `conjunction` always joins the facets; `declaration` joins only as the sole shape. */
  readonly declarationContext: 'conjunction' | 'declaration';
  /** Admits the field and supplies no facet. */
  readonly admissionOnly: boolean;
  /** Authored inside a fragment (`allOf`, `then`, `else`, `oneOf`, `anyOf`). */
  readonly inFragment: boolean;
  /** Where its expressions evaluate and report; `{ climbSteps: 0 }` for the field's own declaration. */
  readonly host: HostInput;
  /** Conditions, outermost first. */
  readonly gates: readonly GateInput[];
  /** Kinds, when the contribution states any. */
  readonly kinds?: KindsInput;
  /** The authored schema is `false`: a selected facet ends the type fold with no conflict and the static kinds. */
  readonly forbidding?: true;
  /** Strategy vote. */
  readonly strategy?: 'branch' | 'terminal';
  /** JSON Schema `readOnly: true`; unites with the control and cannot fail. */
  readonly readOnly?: true;
  /** Presentation controls. */
  readonly flags?: FlagsInput;
  /** `{ value }` tells an authored `undefined` default apart from none. */
  readonly default?: { readonly value: unknown };
  /** Formula; `element` selects one entry of a virtual group's tuple result of the stated length. */
  readonly derived?: {
    /** The formula. */
    readonly expression: ExpressionInput;
    /** The member's position in the group's tuple and the tuple's length. */
    readonly element?: { readonly index: number; readonly length: number };
  };
  /** Exit value. */
  readonly inactiveValue?: InactiveValueInput;
  /** Exit policy. */
  readonly unsetOnInactive?: boolean | ExpressionInput;
  /** Output option; the last authored key wins per key. */
  readonly omitEmpty?: boolean;
  /** Output option; the last authored key wins per key. */
  readonly omitTrailingEmpty?: boolean;
  /** Output option; the last authored key wins per key. */
  readonly propertyOrder?: readonly string[];
  /** Child names this contribution requires; unites across contributions. */
  readonly required?: readonly string[];
  /** Watched reads. */
  readonly watch?: readonly ReadInput[];
  /** Interaction reset rule. */
  readonly resetInteraction?: boolean | ExpressionInput;
  /** Handler the engine calls guarded with a copy of the value. */
  readonly injectTo?: {
    /** Authored address of the handler. */
    readonly schemaPath: string;
    /**
     * Ask for writes.
     * @param value - A copy of the field's value
     * @param site - The schema facts of the field and its parent
     * @returns The writes the handler asks for
     */
    handle(value: unknown, site: CallbackSite): unknown;
  };
}

/** Storage facts shared by every edge that binds one schema location. Two edges at one address with the same shape share one stored value. */
export interface ShapeInput {
  /** Authored address. */
  readonly schemaPath: string;
  /** Kinds of the address when no selected contribution states any. */
  readonly kinds: readonly Kind[];
  /** True when a union of kinds has its own container routes. */
  readonly separateUnionRoutes: boolean;
  /**
   * Read the source-only addresses below a terminal shape; absent when it has none.
   * @returns The layout of the shape's root address
   */
  storedLayout?(): StoredLayoutInput;
}

/** Typed addresses inside an opaque stored value. */
export interface StoredLayoutInput {
  /** Some formula targets this address. */
  readonly derived: boolean;
  /**
   * Follow one name or position.
   * @param step - A property name or an array position
   * @returns The address reached, or undefined when the schema declares none there
   */
  descend(step: string | number): StoredLayoutInput | undefined;
}

/** One binding of a child under a host. Several edges with one name are candidates for one address, in fold order. */
export interface EdgeInput {
  /** Property name, item position, or group name. */
  readonly name: string | number;
  /** How the edge joins host and child. */
  readonly kind: 'property' | 'item' | 'prefix' | 'virtual';
  /** Storage identity. */
  readonly shape: ShapeInput;
  /** Everything that can contribute to an occurrence through this edge, in total order: its own declarations, then controls its host addresses to it and group elements, each at its author's position. */
  readonly contributions: readonly ContributionInput[];
  /** Member names of a virtual group, in authored order. */
  readonly members?: readonly string[];
  /** Authored address of the `$ref` this edge enters through; equal strings mean one recursive shape. */
  readonly holder?: string;
  /**
   * Read the children under an occurrence bound through this edge.
   * @returns The same object on every call
   */
  layout(): LayoutInput;
}

/** Children of one edge. */
export interface LayoutInput {
  /** Named children and virtual groups. */
  readonly properties: readonly EdgeInput[];
  /** Tuple positions; each a list of candidates. */
  readonly prefix: readonly (readonly EdgeInput[])[];
  /** Repeated item candidates. */
  readonly items?: readonly EdgeInput[];
}

/** The whole static input. */
export interface FormInput {
  /** The root edge. */
  readonly root: EdgeInput;
  /**
   * Compare two contributions in the model's total order across edges. Pure.
   * @param left - A contribution of this input
   * @param right - A contribution of this input
   * @returns Negative when `left` is authored first, positive when `right` is, 0 for one contribution
   */
  compareContributions(left: ContributionInput, right: ContributionInput): number;
}

/** What the mount supplies beside the input. */
export interface MountServices {
  /** Initial data, already copied. */
  readonly initialData: unknown;
  /** Initial form context. */
  readonly context: unknown;
  /**
   * Decide a validator-backed condition. A throw is reported as a guard failure.
   * @param gate - A gate whose condition is `guarded`
   * @param value - The host's value
   * @returns The decision, or undefined for "no decision"
   */
  guard?(gate: GateInput, value: unknown): boolean | undefined;
}
