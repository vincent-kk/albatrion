import type {
  BlueprintChildEntry,
  BlueprintExpression,
  BlueprintNode,
  EffectiveSchema,
  PropertyDeclaration,
  SchemaTypeName,
} from '../../blueprint';
import type { InjectToContext } from '../../types/controls';
import type { StaticChoices } from '../../types/staticChoices';
import type { NodeStrategy } from '../../types/strategy';
import type {
  DeclarationKey,
  FieldPath,
  InstanceId,
  RuleInstance,
} from './address';
import type { FormContext, ModelData, ModelValue } from './modelData';
import type { LoadProtection, StrategyOpening } from './sourceState';

/** Boolean schema or acyclic authored keywords with immutable values. */
type ModelSchema = boolean | Readonly<Record<string, ModelData>>;

/** Read-only context of this exact solved observation, including effective metadata. */
export type HandlerContext = Omit<
  Readonly<InjectToContext<ModelSchema>>,
  'context' | 'parentValue' | 'rootValue'
> & {
  /** Emitted parent reading, or null at the root. */
  readonly parentValue: ModelValue;
  /** Emitted root reading of the same completed solution. */
  readonly rootValue: ModelValue;
  /** Form context of the same solution, detached before a user call. */
  readonly context: FormContext;
};

/**
 * Own coordinates of one occurrence: the part of a handler context that depends on nothing but
 * the occurrence. The rest is read from a sealed view when a handler or resolver asks
 * (`readHandlerContext`), so a reading never holds a copy of its parent, its root or the form
 * context.
 */
export type ReadingCoordinates = Pick<
  HandlerContext,
  'dataPath' | 'schemaPath' | 'jsonSchema'
>;

/** One attached authored handler with its declaration order and snapped argument metadata. */
export interface InjectAttachment {
  /** Instance and authored declaration that identify this firing. */
  readonly rule: RuleInstance;
  /** Lexicographic authored rank rebound to the occurrence. */
  readonly order: PropertyDeclaration['order'];
  /** Collection preorder breaks ties in authored rank. */
  readonly preorder: PropertyDeclaration['id'];
  /** Nested array positions break ties for repeated instances of an authored rule. */
  readonly arrayPositions: readonly number[];
  /** Synchronous pure handler. Pass an isolated snapshot of every data argument. */
  readonly handler: (value: ModelValue, context: HandlerContext) => unknown;
  /** Own coordinates of the attached field; the handler's context is read from the firing view. */
  readonly context: ReadingCoordinates;
}

/** Compiled predicate and the reads needed to evaluate it from its bound frame. */
export type CommitExpression = Pick<
  BlueprintExpression,
  'dependencies' | 'evaluate' | 'schemaPath'
>;

/** Settings chosen for a field in the corresponding solved state. */
export interface DepartureSettings {
  /** Own setting exists even if it supplies neither a clear nor a replacement. */
  readonly hasOwnSetting: boolean;
  /** Authored contribution identifying this setting, or the base anchor when absent. */
  readonly declaration: DeclarationKey;
  /** Selected unset control with reads expressed relative to the departing field. */
  readonly unsetOnInactive?: boolean | CommitExpression;
  /** Selected replacement value or compiled resolver. */
  readonly inactiveValue?: unknown;
  /** Authored replacement key when its selected contribution differs from the setting anchor. */
  readonly inactiveValueDeclaration?: DeclarationKey;
  /** Authored position shared by the departure policy and its resolver clauses. */
  readonly reportingDeclaration: Pick<PropertyDeclaration, 'id' | 'order'>;
}

/**
 * Derived flags outside the value, read by the renderer and never by an output.
 * Selected declarations combine `visible` by and, `readOnly` and `disabled` by or.
 */
export interface PresentationFlags {
  /** False when any selected `visible` declaration of the solution is false. */
  readonly visible: boolean;
  /** True when the effective schema or any selected `readOnly` declaration locks the field. */
  readonly readOnly: boolean;
  /** True when any selected `disabled` declaration of the solution is true. */
  readonly disabled: boolean;
}

/** Per-lifetime reading sufficient for delivery, reaction comparison and departures. */
export interface FieldReading {
  /** Stable lookup key within this mount, even if the path changed. */
  readonly instance: InstanceId;
  /** Installed source binding, including unbound input still held at a diagnostic endpoint. */
  readonly slot?: string;
  /**
   * Template of the alternative this solution selects at the address. Alternatives of one field
   * share the lifetime and slot, so the slot's installed template does not name the selected one.
   */
  readonly template: BlueprintNode['id'];
  /** Declaration-specific behavior row when it differs from the template's default. */
  readonly selectedTemplate?: BlueprintNode;
  /** Behavior strategy chosen by the solved declaration votes. */
  readonly strategy: NodeStrategy;
  /** Exact opaque payload to install if this terminal representation commits. */
  readonly terminalSource?: { readonly value: ModelValue };
  /** Solved child binding used to construct a record, absent at the root. */
  readonly entry?: BlueprintChildEntry;
  /** Renderer metadata computed from this solution's complete field selection. */
  readonly effectiveSchema?: EffectiveSchema;
  /** Parent lifetime in this observation, used for inherited departures. */
  readonly parent?: InstanceId;
  /** Absolute data address in this observation. */
  readonly path: FieldPath;
  /**
   * Authored layout position of this occurrence from the root: per step, the index among the
   * parent's declared children, or the declared child count plus the array position. Comparing
   * two ranks lexicographically, a prefix first, orders the occurrences in preorder.
   */
  readonly rank: readonly number[];
  /** Effective accepted types, including null where selected. */
  readonly types: readonly SchemaTypeName[];
  /** True when the selected intersection is empty and static types supply the reading. */
  readonly hasTypeConflict?: true;
  /** Bound authored location of the declaration that first emptied the intersection. */
  readonly typeConflictSchemaPath?: string;
  /** True for a present source rejected by the field, except an empty item. */
  readonly isMisfit?: true;
  /** True when the solution composes this branch as an array. */
  readonly isArrayBranch?: true;
  /** Whether this reading has a branch layout, including an empty child collection. */
  readonly hasChildLayout?: true;
  /** Whether the selected layout admits array verbs at this live address. */
  readonly canEditArray?: true;
  /** Authored storage layout of the selected array branch, when it declares positions. */
  readonly arrayTemplate?: BlueprintNode['id'];
  /** True when the parent object's selected `required` list names this field; absent otherwise. */
  readonly isRequired?: true;
  /**
   * True when the address declares named and positioned children together, so its value is
   * read through the layout of the selected kind rather than from the whole source.
   */
  readonly hasSplitLayout?: true;
  /**
   * Stored part of the selected layout before interpretation, present only beside `hasSplitLayout`; undefined when
   * the selected layout stores nothing.
   */
  readonly layoutSource?: ModelValue;
  /** Selected declaration identities, including distinct entries with the same schema path. */
  readonly selectedDeclarationIds?: readonly number[];
  /** Each `oneOf` of which more than one branch gated inside itself contributes to this live field; absent otherwise. */
  readonly activeGatedBranches?: readonly {
    /** Authored location of the `oneOf` array. */
    readonly schemaPath: string;
    /** Selected branch positions in declaration order. */
    readonly branches: readonly number[];
  }[];
  /** Selected value controls and projection options, including for nonempty fields. */
  readonly settings?: {
    /** Winning default, including a selected undefined that suppresses earlier values. */
    readonly default?: {
      readonly declaration: DeclarationKey;
      readonly value: unknown;
    };
    /** Authored identity of the attached formula, when one is defined. */
    readonly derived?: DeclarationKey;
    /** Effective projection after applying the authored options. */
    readonly projection: StaticChoices;
  };
  /** Local reading, including a virtual group's tuple. */
  readonly value: ModelValue;
  /** Output of this node before its parent applies omission. */
  readonly localOutput?: ModelValue;
  /** Presentation flags evaluated once with this solution; publication copies them. */
  readonly flags: PresentationFlags;
  /** Published reading consumed by reactions, absent for omitted and virtual addresses. */
  readonly output: ModelValue;
  /** Attached injection occurrence keys, even if the handlers returned no writes. */
  readonly injectDeclarations: readonly DeclarationKey[];
  /** Last selected settings with explicit presence, needed only while live. */
  readonly departure: DepartureSettings;
  /** Own address and schema of this occurrence; the handler context is read from a view by key. */
  readonly context: ReadingCoordinates;
}

/** Frozen public readings. Missing lifetime entries are inactive, even at a reused address. */
export interface PublishedReadings {
  /** Root output captured independently of subsequent calculation. */
  readonly output: ModelValue;
  /**
   * Live readings with frozen values. A map can be a lazy adapter over versioned
   * records. Consumers use keyed reads and make no assumption about materialization.
   */
  readonly fields: ReadonlyMap<InstanceId, FieldReading>;
}

/** Previous successful commit or the completed solution a layer last read. */
export interface SolvedBaseline extends PublishedReadings {
  /** Lookup of a reading by aligned storage slot, including before instance installation. */
  readonly instancesBySlot?: Pick<ReadonlyMap<string, InstanceId>, 'get'>;
  /** Form context at this boundary, including the context of a field that later leaves. */
  readonly context: FormContext;
  /**
   * Effective schema of the root occurrence, read by every handler context of this view. Absent
   * only where the view has no reading: the empty baseline before the first commit.
   */
  readonly rootJSONSchema?: HandlerContext['rootJSONSchema'];
}

/** A default selected for a live place, subject to candidacy and readiness checks. */
export interface DefaultPlace {
  /** Declaring rule and the field lifetime whose mark is consumed. */
  readonly rule: RuleInstance;
  /** Active field address. */
  readonly path: FieldPath;
  /** Stable store slot used for the working default mark. */
  readonly slot: string;
  /** Defined winning value. Presence without a value does not create a candidate. */
  readonly value: Exclude<ModelValue, undefined>;
  /** True when the supplied value already belongs to the default proposal. */
  readonly isValueCopied?: true;
  /** Raw entries supplied by this default alone when taking a load fill. */
  readonly initial?: ModelValue;
  /** First refused address of the authored default, when its admitted prefix supplies data. */
  readonly recursiveInputRefusal?: FieldPath;
  /** Rank of the candidate field's own template. The supplier is identified by rule.declaration. */
  readonly order: PropertyDeclaration['order'];
  /** Candidate template's collection preorder for equal ranks. */
  readonly preorder: PropertyDeclaration['id'];
  /** Nested array position vector for repeated instances. */
  readonly arrayPositions: readonly number[];
  /**
   * Whether the proposed fill is effective at its addressed field. Solve uses
   * SolveInput.load to compare the protected fill in the load scope.
   */
  readonly isEffective: boolean;
}

/** Potential default place, including a field whose selector has yet to admit it. */
export interface LatentDefaultPlace {
  /** Current bound path, including a not-yet-admitted address. */
  readonly path: FieldPath;
  /** Stable occurrence slot under the current owning source. */
  readonly slot: string;
  /** Current lifetime if already allocated. */
  readonly instance?: InstanceId;
  /**
   * Whether its source is empty or its compound value can receive a scoped fill.
   * Solve determines this using the protected fill from SolveInput.load.
   */
  readonly isEmpty: boolean;
}

/**
 * Direct prerequisite between bound default places after following Solve's reads.
 * SelectDefault adds ancestor edges and takes the closure through pending places.
 * This edge excludes paths contributed only by chaining other default places.
 */
export interface DefaultDependency {
  /** Default or ancestor selection that can wait on the prerequisite. */
  readonly waiting: FieldPath;
  /** Bound slot for the waiting default place. */
  readonly waitingSlot: string;
  /** Field whose default can change that selection through the solve read relation. */
  readonly prerequisite: FieldPath;
  /** Bound slot for the prerequisite default place. */
  readonly prerequisiteSlot: string;
}

/**
 * Complete solution projected as data. It exposes neither mutable records nor write callbacks.
 * The default places, latent places, dependencies, injections and reset predicates
 * may be computed on first read. Each role requests only the lists it uses.
 *
 * The engine test "reactions cannot mutate the solved view" freezes the view
 * and its reachable data, runs both reactions and checks the view and backing
 * records for writes, including when an authored handler throws.
 */
export interface SolvedView extends SolvedBaseline {
  /** Pending terminal payloads, indexed only where a transfer is working. */
  readonly terminalSources?: ReadonlyMap<
    string,
    NonNullable<FieldReading['terminalSource']>
  >;
  /** New provisional opening inputs in the completed projection. */
  readonly strategyOpenings?: readonly StrategyOpening[];
  /** Load protection including the selected provisional opening scopes. */
  readonly loadProtection?: LoadProtection;
  /** Selected kinds by canonical pointer, available during scoped initialization. */
  readonly loadTypes?: ReadonlyMap<string, FieldReading['types']>;
  /** Slot ownership by canonical pointer during scoped initialization. */
  readonly loadStrategies?: ReadonlyMap<string, FieldReading['strategy']>;
  /** Defaults with fillable places under this solution's load protection. */
  readonly defaultPlaces: readonly DefaultPlace[];
  /** Places whose base or any selector can supply a default, including inactive places. */
  readonly latentDefaultPlaces: readonly LatentDefaultPlace[];
  /** Default-choice dependencies with latent places and selector influences included. */
  readonly defaultDependencies: readonly DefaultDependency[];
  /** Live attachments in this solution, including virtual fields. */
  readonly injects: readonly InjectAttachment[];
  /** Attached reset predicates with their solved occurrence binding. */
  readonly resetInteraction: readonly {
    /** Bound lifetime and canonical declaration for the predicate's memory and report. */
    readonly rule: RuleInstance;
    /** Literal predicate or callable compiled expression with bound read syntax. */
    readonly predicate: boolean | BlueprintExpression;
    /** Authored contribution supplying this predicate. */
    readonly reportingDeclaration: Pick<PropertyDeclaration, 'id' | 'order'>;
    /** Final occurrence location used to bind the predicate's reads. */
    readonly context: ReadingCoordinates;
    /** Owner pointer the reads resolve from when an owner or a fragment declared the predicate for this field. */
    readonly host?: string;
  }[];
}
