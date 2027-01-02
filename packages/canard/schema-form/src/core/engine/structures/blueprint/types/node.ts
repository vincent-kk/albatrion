import type {
  AlternativeGroup,
  BranchWay,
  OpenAlternative,
} from './alternatives';
import type {
  BOUND_RANKS,
  BoundRanks,
} from '../../../foundations/utils/ranks/boundRanks';
import type {
  REFERENCE_SETTING_PRIORITY,
  ReferenceSettingPriority,
} from '../../../foundations/utils/selection/referenceSettingPriority';
import type { Standing } from '../../../foundations/utils/ranks/standing';
import type { Optional } from '@aileron/declare';

import type { NodeStrategy } from '../../../foundations/types/strategy';
import type {
  BlueprintNodeKind,
  BlueprintSchema,
  BlueprintSchemaType,
  SchemaTypeName,
} from './schema';

/** Kind of frame edge traversed from a target toward its gate host. */
export type BlueprintGateEdge =
  | 'property'
  | 'item'
  | 'prefix'
  | 'virtual'
  | 'virtual-member';

/** Location and ownership metadata shared by every declarative gate. */
interface BlueprintGateBase {
  /** Authored location of the condition. */
  readonly schemaPath: string;
  /** Ordered edges from the target frame up to the frame supplying the host. */
  readonly hostEdges: readonly BlueprintGateEdge[];
  /** Select the complementary if branch without executing it. */
  readonly isNegated?: boolean;
  /** A `controls.fields` rule applies only while its owning declaration is active. */
  readonly appliesWhen?: readonly BlueprintGate[];
  /** Present on the `active` of a `controls.fields` entry: it belongs to the targeted child, not to its owner. */
  readonly isFieldsEntry?: true;
  /** Present on a condition the place of a template answers: it stands for the authored conditions around the template. */
  readonly answer?: {
    /** The index of the question among those the template asks. */
    readonly index: number;
    /** Whether the answer is yes whenever the field that uses the template shows. */
    readonly isImplied: boolean;
    /** The authored addresses of those conditions. */
    readonly authoredPaths: readonly string[];
  };
  /** Present on the `active` of a fragment: it decides whether the fragment applies, not whether a field shows. */
  readonly isFragmentActive?: true;
  /**
   * It counts as passed while no condition is decided: it only asks what a piece allows that is not chosen then. Several in one
   * list are asked side by side.
   */
  readonly isAssumed?: true;
  /**
   * Present in a joined condition, on the condition of a piece that must not apply: it holds unless the condition chooses the
   * piece. While the condition throws it chooses none, so this is not the other side of an `if` (`isNegated`), which is off then.
   */
  readonly isRefused?: true;
}

/** Validated tag metadata produced from explicit discriminator branches. */
type DiscriminatorCondition = {
  /** Property whose value selects the branch. */
  readonly propertyName: string;
  /** Authored tag values retained without coercion. */
  readonly values: readonly unknown[];
  /** The host states the property itself, so it has no empty field of that name (`PropertyDeclaration.isUnstatedTag`). */
  readonly isTagStated?: true;
  /** The types the host states for the tag take no value of this branch, so its tag declares no child and is not lifted. */
  readonly isKindUnreachable?: true;
};

/** Lists of conditions of which one has to hold. */
export interface GateWays {
  /** Equal for two that ask the same (`joinGates`). */
  readonly id: number;
  /** One list for each way, told from the host of the condition. A way is open while its whole list holds; none is empty. */
  readonly lists: readonly (readonly BlueprintGate[])[];
  /**
   * What the lists are asked behind, when that is not what stands in front of the condition. The condition says nothing about
   * those in front of it then, so what follows it waits for them as well.
   */
  readonly after?: readonly BlueprintGate[];
}

/** Declarative gate; analysis stores kind-specific conditions but never evaluates them. */
export type BlueprintGate = BlueprintGateBase &
  (
    | {
        /** Schema condition that the settlement engine must interpret. */
        readonly kind: 'if';
        /** Original condition schema remains opaque to analysis. */
        readonly condition: unknown;
      }
    | {
        /** Expression condition that the settlement engine must interpret. */
        readonly kind: 'active';
        /** Original control expression remains opaque to analysis. */
        readonly condition: unknown;
      }
    | {
        /** Explicit tag condition that the settlement engine must interpret. */
        readonly kind: 'discriminator';
        /** Validated property name and authored branch tag values. */
        readonly condition: DiscriminatorCondition;
      }
    | {
        /** It holds while all conditions of one list do. */
        readonly kind: 'ways';
        /** The lists. */
        readonly condition: GateWays;
      }
  );

/** One authored contribution to a property's existence or effective schema. */
export interface PropertyDeclaration {
  /** Root-local identity used for active declaration selection. */
  readonly id: number;
  /** Direct child name, or the empty string for the root. */
  readonly name: string;
  /** Data path of this contribution's host property. */
  readonly path: string;
  /** Authored schema location retained in diagnostics. */
  readonly schemaPath: string;
  /** Original immutable-by-contract authored object. */
  readonly schema: BlueprintSchema;
  /**
   * Types supplied by this declaration alone, absent for settings-only contributions and for implied ones that a type which
   * always applies excludes.
   */
  readonly ownTypes?: readonly SchemaTypeName[];
  /** The open alternatives that a shape, or a piece that a condition chooses in one, states with its reference and `allOf`. */
  readonly alternatives?: readonly AlternativeGroup[];
  /**
   * The open alternatives around a piece that a condition chooses, one for each way that differs in it; undefined for a way that no
   * alternative holds. The type of the piece narrows the alternative that such a way lies in, and not the field.
   */
  readonly within?: readonly (OpenAlternative | undefined)[];
  /** What it says about types as an open alternative of the field, for the pieces that conditions choose in it. */
  readonly opens?: OpenAlternative;
  /**
   * For each way to the declaration, what the open alternatives around it mean there; present when one leads through such an
   * alternative. On that way it gives the children of a container only while the alternative takes the container.
   */
  readonly branch?: readonly BranchWay[];
  /**
   * The `$ref` that leads to the last definition, where the one this declaration states leads to another reference. The field shows
   * it with the settings of this declaration.
   */
  readonly lastReference?: string;
  /** Strategy stated by this declaration, absent when it abstains. */
  readonly strategyVote?: NodeStrategy;
  /** Present where a type hides the rows or names it writes as long as the field shows; no part of a value is theirs. */
  readonly isAlwaysHidden?: true;
  /** Owning fragment identity; every declaration belongs to an explicit fragment. */
  readonly fragmentId: number;
  /** Separate shape declarations from constraint-only overlays. */
  readonly role: 'declaration' | 'overlay';
  /** Whether the field itself or a fragment inside it states this; the controls of either govern the field. */
  readonly scope: 'node' | 'fragment';
  /** A fragment that the shape states with `allOf`, at any depth, and that therefore gives settings whenever the shape does. */
  readonly isShapePart?: true;
  /** Its property was declared directly by a fragment of the owning field. */
  readonly isDeclaredInFragment?: true;
  /** Primitive/union disjunctive constraints remain validator-only schema data. */
  readonly isValidationOnly: boolean;
  /** A discriminator tag lift, or a piece of one, that admits its address without giving facets. */
  readonly isAdmissionOnly?: true;
  /**
   * A tag lift whose host does not state the property itself. The host then has an empty field of that name: a shape that gives
   * no facets, beside which an open alternative is not the only one.
   */
  readonly isUnstatedTag?: true;
  /** Disjunctive declarations do not constrain shared nodes. */
  readonly context: 'conjunction' | 'declaration';
  /** All conditions that must hold for this contribution. Empty means always active. */
  readonly gates: readonly BlueprintGate[];
  /** Active controls addressed by fields-group index and relative to this owner. */
  readonly childActiveGates?: readonly (BlueprintGate | undefined)[];
  /** Lexicographic keyword-rank/index path of its first way, independent of object key order. */
  readonly order: readonly number[];
  /** Several ways bring it, or a declaration around it, so where it stands follows from the ones that are open. */
  readonly isMovable?: true;
  /** Its ways in the terms of a template, on a copy made for one (`rebind`); those of its fragment without them. */
  readonly ways?: readonly FragmentWay[];
  /** Precedence for a single-valued setting within a reference chain. */
  readonly [REFERENCE_SETTING_PRIORITY]?: ReferenceSettingPriority;
}

/** One way a fragment comes to its field. */
export interface FragmentWay {
  /** The fragment that holds it as a piece, declares its field, or refers to it. */
  readonly holderId: number;
  /** The `$ref` of that fragment leads here, so both have one rank. */
  readonly isTarget?: true;
  /**
   * Its place in that fragment: the rank of the keyword and the position under it. The keyword of a property or of a row is 0, and
   * the fragment then belongs to the field around. Absent for a target.
   */
  readonly place?: readonly [keyword: number, index: number];
  /** The conditions this way has beside those of that fragment; all of them for a property or a row. */
  readonly gates: readonly BlueprintGate[];
  /** Where a property or a row stands this way. */
  readonly standing?: Standing;
}

/** A finite authored fragment with its declaration and overlay ownership. */
export interface SchemaFragment {
  /** Root-local fragment identity. */
  readonly id: number;
  /** Referring data host retaining inherited-overlay ownership. */
  readonly hostPath: string;
  /** Original schema location. */
  readonly schemaPath: string;
  /** Authored fragment object. */
  readonly schema: BlueprintSchema;
  /** Total-order keyword rank and position path. */
  readonly order: readonly number[];
  /** Conditions inherited from outer fragments and local active controls. */
  readonly gates: readonly BlueprintGate[];
  /** Property declaration IDs created directly by this fragment. */
  readonly declares: readonly number[];
  /** Constraint-only declaration IDs contributed by this fragment. */
  readonly overlays: readonly number[];
  /** The ways it comes to its field; none for the root. A copy that is made after publication names them as well. */
  readonly ways: readonly FragmentWay[];
  /** Nested fragments made before publication, by ID; references never recursively copy the target graph. */
  readonly children: readonly number[];
}

/** Strategies the template's authored evidence permits when it admits a field. */
export type StrategyCapability =
  | { readonly kind: 'branch' | 'switchable' }
  | { readonly kind: 'terminal'; readonly requiresSoleLayout?: true };

/** A schema-location template, shared rather than expanded through recursive references. */
export interface BlueprintNode {
  /** Root-local template identity. */
  readonly id: number;
  /** Data path of the first occurrence; array templates use an asterisk segment. */
  readonly path: string;
  /** Authored location used to share reference templates. */
  readonly schemaPath: string;
  /** Stable dispatch kind independent of gate state. */
  readonly kind: BlueprintNodeKind;
  /** JSON types of this row, with null represented by `isNullable`; absent on virtual nodes. */
  readonly schemaType: Optional<BlueprintSchemaType>;
  /** Whether the accepted set of this row contains null: the static one on a template, the one of the types that apply on the row of a live field. */
  readonly isNullable: boolean;
  /** Ordered authored kinds represented by this structural route. */
  readonly authoredTypes?: readonly SchemaTypeName[];
  /**
   * The kinds of the form itself while nothing that applies states any, where only a condition gives its one node the other kinds. Absent
   * where those are all kinds of the node.
   */
  readonly staticTypes?: readonly SchemaTypeName[];
  /**
   * The fragments of the shapes that have the kinds of this node, themselves or by a piece with a condition. A shape without a type is
   * at every node of its address, and this tells which one it has while no type applies. Absent where the address has one node.
   */
  readonly kindGivers?: readonly number[];
  /** Possible strategies independently of the values supplied at an occurrence. */
  readonly strategyCapability: StrategyCapability;
  /** Whether this union row has its own authored container routes. */
  readonly hasUnionLayoutChildren?: boolean;
  /** Behavior rows that differ from the canonical storage and shape template. */
  readonly declarationRows?: ReadonlyMap<number, BlueprintNode>;
  /** All authored contributions in total order. */
  readonly declarations: readonly PropertyDeclaration[];
  /** Canonical named edges; host bindings stay separate from reusable templates. */
  readonly childEntries: readonly BlueprintChildEntry[];
  /** Construct descendant templates when a recursive occurrence reaches this node. */
  readonly materializeChildren?: () => void;
  /**
   * Make this template again for its declarations with other gates or in another order, which its children inherit. The new template
   * and what is built below it are ordinary members of the blueprint. Absent where the template has no child layout.
   */
  readonly rebind?: (
    declarations: readonly PropertyDeclaration[],
  ) => BlueprintNode;
  /**
   * Read the place at which each declaration lays out its fields, by id. Absent where the template has no child layout, and
   * undefined where the declarations lay out in their own order.
   */
  readonly readLayoutPlaces?: () => ReadonlyMap<number, number> | undefined;
  /**
   * For each declaration in an open alternative that gives its children settings (`controls.fields`), the conditions under which it gives
   * named children at all, by id; undefined where it never does. Every other declaration gives them under its own conditions.
   */
  readonly childGates?: ReadonlyMap<number, readonly BlueprintGate[] | undefined>;
  /** At least one named property binds multiple candidate templates. */
  readonly hasPropertyCandidates?: boolean;
  /**
   * First repeated item candidate, retained for single-candidate consumers.
   * First candidate; paths that distinguish folds use the candidate list (itemCandidates / prefixItemCandidates / getItemEntries).
   */
  readonly item?: BlueprintNode;
  /** Repeated candidates in authored fold order, present only for multiple folds. */
  readonly itemCandidates?: readonly BlueprintNode[];
  /**
   * First tuple candidate at each position; undefined at one that no declaration offers, which the repeated item does not cover.
   * First candidate; paths that distinguish folds use the candidate list (itemCandidates / prefixItemCandidates / getItemEntries).
   */
  readonly prefixItems?: readonly (BlueprintNode | undefined)[];
  /** Tuple candidates in authored fold order, present when any position has multiple folds. */
  readonly prefixItemCandidates?: readonly (readonly BlueprintNode[])[];
  /** Ordered real-field names backing a virtual node. */
  readonly fields?: readonly string[];
  /** The ranks of item templates that another place built; absent while this node built all of them. */
  readonly [BOUND_RANKS]?: {
    /** For the repeated item. */
    readonly item?: BoundRanks;
    /** By tuple position. */
    readonly prefix?: readonly Optional<BoundRanks>[];
  };
}

/** One data-host binding of a child template, including recursive references. */
export interface BlueprintChildEntry {
  /** Direct property name, preserved even when several edges share one template. */
  readonly name: string;
  /** Reusable schema-location template; its path is an origin, not this edge's address. */
  readonly node: BlueprintNode;
  /** Referring host's authored contributions aligned with the template's declarations, with the gates entering through a property or virtual edge. */
  readonly declarations: readonly PropertyDeclaration[];
  /** The ranks of a template that another place built. */
  readonly [BOUND_RANKS]?: BoundRanks;
}
