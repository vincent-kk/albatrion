import type {
  AlternativeGroup,
  ContainerKind,
  OpenAlternative,
} from '../../../../../structures/blueprint';
import type { Standing } from '../../../../../foundations/utils/ranks/standing';
import type { ReferenceSettingPriority } from '../../../../../foundations/utils/selection/referenceSettingPriority';

import type { AuthoredContribution } from './authoredFacts';
import type { ExpressionInput, HostInput, ReadInput } from './expressionInput';
import type { FlagsInput } from './fieldFacetsInput';
import type { GateInput } from './gateInput';
import type { KindsInput } from './kindInput';
import type { CallbackSite } from './calculator';

/** One way that brings a contribution to its address. */
export interface ContributionWay {
  /** The declaration that brought it: the one whose `$ref` leads to it, whose piece it is or that gives the field. */
  readonly parentId: number;
  /** It is the target of the `$ref` of its parent. */
  readonly isTarget?: true;
  /** Its place in its parent: the rank of the keyword, 0 for a field, and the position under it. Absent for a target. */
  readonly place?: readonly [keyword: number, index: number];
  /** The conditions this way has beside those of its parent; all of them for a declaration of the field itself. */
  readonly gates: readonly GateInput[];
  /** Where a declaration of the field itself stands this way. */
  readonly standing?: Standing;
}

/** One authored contribution bound to the edge that carries it. List order on an edge is the model's total order. */
export interface ContributionInput {
  /** The declaration behind the contribution; the calculation never reads it itself. */
  readonly authored: AuthoredContribution;
  /** The author's address; for a `fields` entry `.../controls/fields/<i>`, for another child-addressed control the address before `controls`. */
  readonly schemaPath: string;
  /** Single-valued setting precedence when a reference chain authored this contribution. */
  readonly referencePriority?: ReferenceSettingPriority;
  /** Tells it from the other declarations of the edge (`ContributionWay.parentId`). */
  readonly id: number;
  /** What brought it, in the order it was met. None for the root and for what a parent addresses to the field. */
  readonly ways: readonly ContributionWay[];
  /**
   * Read what an open alternative asks before it lets anything in it give children of a container: nothing where the list is empty,
   * and undefined where it never does. Absent on every other declaration.
   */
  readonly readGiving?: (
    kind: ContainerKind,
  ) => readonly GateInput[] | undefined;
  /** The schema says nothing but `$ref`. */
  readonly isBareReference?: true;
  /** `declaration` admits the field; `overlay` adds facets only. */
  readonly role: 'declaration' | 'overlay';
  /** `conjunction` always joins the facets; `declaration` joins only with the sole shape. */
  readonly declarationContext: 'conjunction' | 'declaration';
  /** `node` is the field's declaration or the target of its reference; `fragment` is a fragment inside either. */
  readonly scope: 'node' | 'fragment';
  /** A fragment that the shape states with `allOf`, at any depth, and that joins the facets whenever the shape does. */
  readonly isShapePart?: true;
  /** Admits the field and supplies no facet. */
  readonly admissionOnly: boolean;
  /** It admits a tag whose host does not state the field: the empty field of the host, a shape that supplies no facet. */
  readonly isUnstatedTag?: true;
  /** Authored as or inside a fragment (`allOf`, `then`, `else`, `oneOf`, `anyOf`). */
  readonly inFragment: boolean;
  /**
   * Where its author stands, and where the gates of a group element evaluate; `{ climbSteps: 0 }` for the field's own declaration. What
   * its settings read starts at the field all the same (`liftReads`), except for a group element.
   */
  readonly host: HostInput;
  /** One element of the tuple a virtual group states for its members. The engine does not calculate it yet. */
  readonly isGroupElement?: true;
  /** Conditions, outermost first. */
  readonly gates: readonly GateInput[];
  /** The innermost `oneOf` branch containing this contribution, when one of its gates is authored inside that branch. */
  readonly gatedBranch?: {
    /** Authored address of the `oneOf` array. */
    readonly schemaPath: string;
    /** Authored position of the branch in the array. */
    readonly position: number;
  };
  /** Kinds, when the contribution states any. */
  readonly kinds?: KindsInput;
  /** What children its own keywords give the field: rows, names, or both, also where its `type` hides them. Absent for none. */
  readonly children?: { readonly hasRows: boolean; readonly hasNames: boolean };
  /** The open alternatives that it states, on a shape and on a piece that a condition chooses. */
  readonly alternatives?: readonly AlternativeGroup[];
  /** The open alternatives around a piece that a condition chooses (`PropertyDeclaration.within`). */
  readonly within?: readonly (OpenAlternative | undefined)[];
  /** What it says about types as an open alternative of the field (`PropertyDeclaration.opens`). */
  readonly opens?: OpenAlternative;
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
    /** A blank formula supplies an observation identity but can never request a write. */
    readonly isBlank?: true;
    /** The formula. */
    readonly expression: ExpressionInput;
    /** The member's position in the group's tuple and the tuple's length. */
    readonly element?: { readonly index: number; readonly length: number };
  };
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
  /** A fragment of the field or the field around it states `unsetValue`, which would clear the field. The engine does not calculate this yet. */
  readonly shouldUnsetHost?: true;
  /** Handler the engine calls guarded with a copy of the value. */
  readonly inject?: {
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
