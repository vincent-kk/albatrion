import type { ExpressionInput, HostInput, ReadInput } from './expressionInput';
import type { FlagsInput, InactiveValueInput } from './fieldFacetsInput';
import type { GateInput } from './gateInput';
import type { KindsInput } from './kindInput';
import type { CallbackSite } from './formEngine';

/** Precedence of a plain setting within a reference chain. */
export interface ReferenceSettingPriority {
  /** Authored address at which the first reference enters. */
  readonly holder: string;
  /** Field rank with named-property positions within the chain aligned. */
  readonly rank: readonly number[];
  /** Number of reference hops since entering the current fragment. */
  readonly referenceDepth: number;
}

/** One authored contribution bound to the edge that carries it. List order on an edge is the model's total order. */
export interface ContributionInput {
  /** The author's address; for a `fields` entry `.../controls/fields/<i>`, for another child-addressed control the address before `controls`. */
  readonly schemaPath: string;
  /** Single-valued setting precedence when a reference chain authored this contribution. */
  readonly referencePriority?: ReferenceSettingPriority;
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
  /** An authored gate applies even when its literal condition adds no runtime predicate. */
  readonly authoredGate?: true;
  /** The innermost `oneOf` branch containing this contribution, when one of its gates is authored inside that branch. */
  readonly gatedBranch?: {
    /** Authored address of the `oneOf` array. */
    readonly schemaPath: string;
    /** Authored position of the branch in the array. */
    readonly position: number;
  };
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
  readonly default?: {
    readonly value: unknown;
    /** Authored address of the selected default when it is not the keyword at `schemaPath/default`. */
    readonly schemaPath?: string;
  };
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
