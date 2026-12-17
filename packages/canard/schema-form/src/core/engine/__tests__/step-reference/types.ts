import type { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { ConditionProvider } from './compileCondition';

/** Values transferred between the schema, the reference, and form authors. */
export type Value = unknown;

/** Authored declarations permitted in the reference's JSON Schema subset. */
export type Schema = Readonly<Record<string, unknown>>;

/** Plain authored context available to expressions and callbacks. */
export type FormContext = Readonly<Record<string, unknown>>;

/** Data channels an injection handler or departure resolver can read. */
export interface HandlerContext {
  /** Address of the live source occurrence. */
  dataPath: string;
  /** Authored schema address of the source field. */
  schemaPath: string;
  /** Effective schema of the source in this layer. */
  jsonSchema: Schema | boolean;
  /** Solved output of the parent, or null for a root handler. */
  parentValue: Value;
  /** Effective schema of the parent, or null for a root handler. */
  parentJSONSchema: Schema | boolean | null;
  /** Solved output of the form. */
  rootValue: Value;
  /** Effective schema of the form at the layer. */
  rootJSONSchema: Schema | boolean;
  /** Explicit form context. */
  context: FormContext;
}

/** Selected schema and authored address carried by a callback snapshot. */
export type CallbackSchema = Pick<HandlerContext, 'schemaPath' | 'jsonSchema'>;

/** Pure replacement of a departing instance's source from the previous commit. */
export type InactiveResolver = (value: Value, context: HandlerContext) => Value;

/** JSON Schema kinds supported by the engine's interpretation table. */
export type Kind =
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'object'
  | 'array'
  | 'null';

/** Whole-value or child-composing behavior of an admitted field. */
export type Strategy = 'terminal' | 'branch';

/** Pure mount input for detecting terminal intent from one authored declaration. */
export type TerminalVerdict = (schema: Schema, schemaPath: string) => boolean;

/** A function compiled against paths relative to its owning field or host. */
export interface Expression {
  /** Authored location of a declaration evaluated by the expression. */
  schemaPath?: string;
  /** Dependencies in compiler registration order. */
  paths: readonly string[];
  /** Inputs supplied by whole-host JSON Schema predicates. */
  wholeHostInputs?: readonly number[];
  /** Evaluate against the projected snapshot. */
  run: (
    inputs: Value[],
    evaluate?: (
      run: () => Value,
      schemaPath: string,
      hostClimb: number,
      firstInput: number,
      pastLastInput: number,
    ) => Value,
  ) => Value;
}

/** One projection of a virtual group's authored tuple expression. */
export interface TupleElement {
  /** Name of the virtual sibling declaring the formula. */
  group: string;
  /** Member's position in the tuple. */
  index: number;
  /** Required tuple length. */
  length: number;
}

/** A computed declaration, identified by its document position. */
export interface Derived {
  /** Order among authored declarations. */
  order: number;
  /** Formula and the outputs it subscribes to. */
  expression: Expression;
  /** Virtual member projection and the number of inputs read at the group host. */
  element?: TupleElement & { argumentCount: number };
}

/** Presentation flag a control decides. */
export type FlagKey = 'visible' | 'readOnly' | 'disabled';

/** A presentation flag control, a constant or an expression evaluated at its host. */
export type FlagControl = {
  /** Flag this control decides. */
  key: FlagKey;
  /** Authored location of the control. */
  schemaPath: string;
  /** Steps from a field the control is declared for to the host its expression is resolved from. */
  hostClimb: number;
} & (
  | {
      /** Constant result, which needs no evaluation. */
      value: boolean;
    }
  | {
      /** Order among authored declarations. */
      order: number;
      /** Expression whose paths are relative to the host. */
      expression: Expression;
    }
);

/** A live field's presentation flags, combined across its selected declarations. */
export interface Flags {
  /** Conjunction of the selected `visible` results. */
  visible: boolean;
  /** Disjunction of the selected `readOnly` results and the schema's `readOnly`. */
  readOnly: boolean;
  /** Disjunction of the selected `disabled` results. */
  disabled: boolean;
}

/** A successful flag evaluation that a later one may reuse when its facts agree. */
export interface FlagEntry {
  /** The host's address, the resolved read addresses and the values read there. */
  facts: readonly unknown[];
  /** Result of the evaluation. */
  value: boolean;
}

/** Commit-time interaction predicate identified by its declaration order. */
type InteractionRule = Pick<Derived, 'order' | 'expression'>;

/** A change-type declaration shared by instances of a template. */
export interface Handler {
  /** Authored location of the callback declaration. */
  schemaPath: string;
  /** Order among authored declarations. */
  order: number;
  /** Read a field value and emit an object or a list of pointer/value pairs. */
  run: (value: Value, context: HandlerContext) => Value;
}

/** Position of a single-valued setting inside a plain reference chain. */
export interface ReferenceSettingPriority {
  /** Authored position at which the first reference in the chain is used. */
  holder: string;
  /** Structural rank with named-property positions aligned at this field. */
  rank: readonly number[];
  /** Reference hops since entering the current fragment. */
  referenceDepth: number;
}

/** The facets a base schema or an active allOf branch contributes. */
export interface Facets {
  /** Single-valued setting precedence within a reference scope. */
  referencePriority?: ReferenceSettingPriority;
  /** How selection admits this declaration's authored facets at its address. */
  scope?: 'shape' | 'sole-shape' | 'sole-overlay' | 'admission-only';
  /** Terminal intent stated by this declaration, absent when it abstains. */
  strategyStatement?: Strategy;
  /** Authored metadata contributed by this overlay. */
  schema?: Schema;
  /** Ordered union interpretation. */
  types?: Kind[];
  /** Authored location of a contribution that gives types. */
  typeSchemaPath?: string;
  /** Whether the current type accepts null in addition to the declared types. */
  nullable?: boolean;
  /** Omit an explicitly configured empty output. */
  omitEmpty?: boolean;
  /** Trim empty trailing positions from the output only. */
  omitTrailingEmpty?: boolean;
  /** Value selected for the default pass. */
  defaultValue?: Value;
  /** Declaration identity for the selected default. */
  defaultOrder?: number;
  /** Authored location of the selected default, shared by its specialized bindings. */
  defaultPath?: string;
  /** Value calculated by Solve. */
  derived?: Derived;
  /** Paths listed in an authored array watch. */
  watch?: readonly string[];
  /** Reactions this declaration attaches to the field. */
  handlers?: readonly Handler[];
  /** Interaction-only predicates evaluated at the commit. */
  interactionRules?: readonly InteractionRule[];
  /** Presentation flag controls; they accumulate across selected declarations. */
  flags?: readonly FlagControl[];
  /** Replacement kept when a committed field leaves. */
  inactiveValue?: Value;
  /** Authored address of the inactive-value declaration. */
  inactiveValuePath?: string;
  /** Whether a departing field loses its source. */
  unsetOnInactive?: boolean | Expression;
}

/** One layer writes these facets to the addressed schema occurrence. */
export interface Overlay {
  /** Template reached from the gate's host. */
  target: Template;
  /** Values contributed by this branch. */
  facets: Facets;
  /** Admission predicate on the target, if supplied. */
  active?: Expression;
}

/** A host-level selector evaluated by Solve. */
export interface Gate {
  /** Order among authored declarations. */
  order: number;
  /** Reads relative to the host. */
  condition: Expression;
  /** Contributions grouped by the predicate result. */
  branches: readonly [Overlay[], Overlay[]];
}

/** Schema identity shared by every runtime occurrence of the same declaration. */
export interface Template {
  /** Whether any declaration targets this real address with a derived rule. */
  hasDerivedTarget?: true;
  /** Authored kinds used for the row when selection supplies no kind. */
  staticNodeTypes?: readonly Kind[];
  /** Authored container keywords by layout route, retained even when unselected. */
  layoutChildren?: readonly {
    /** Container kind served by this route. */
    kind: 'object' | 'array';
    /** Authored location of the container route. */
    path: string;
    /** Type list of the route, if it also chooses a layout. */
    types?: readonly Kind[];
  }[];
  /** Authored structural repetition detected independently of its relative guards. */
  recursionKey?: string;
  /** Authored schema locating the field and supplying its structural hints. */
  schema: Schema;
  /** Pointer fragment locating the field's authored schema. */
  schemaPath: string;
  /** Ordered sibling keys addressed by a virtual view. */
  virtualMembers?: readonly string[];
  /** Field order used for defaults and structural placement. */
  order: number;
  /** Whether the original properties table admits this field. */
  isBase: boolean;
  /** Proven to own a whole source on every selection, so no child storage is needed. */
  isTerminal?: true;
  /** Controls authored directly on the field. */
  base: Facets;
  /** Authored position of the base contribution among the field's overlays. */
  baseOrder?: number;
  /** Admission predicate on the base field. */
  active?: { expression: Expression; order: number };
  /** Statically addressed object children. */
  properties: Map<string, Template>;
  /** Fixed positional schemas, present even without a supplied array. */
  prefixItems?: Template[];
  /** Placeholder kind of the first authored candidate at an item position. */
  inactiveItemKind?: 'object' | 'array' | 'leaf';
  /** Template used for list positions after the fixed prefix. */
  items?: Template;
  /** Selectors declared at the current host, applied in authored order. */
  gates: Gate[];
  /** Member controls selected by the active condition of the named sibling group. */
  virtualMemberFacets?: Map<string, Facets>;
}

/** Budget lineage inherited by slots created by a reaction. */
export type Lineage = Map<number, number> & {
  /** First charged lifetime per authored declaration when inherited from creation. */
  origins?: Map<number, ChargeOrigin>;
};

/** The identity and frozen order of a declaration's first charge. */
export interface ChargeOrigin {
  /** Identity of the lifetime making the first charge. */
  readonly instance: number;
  /** Pointer used by budget reports. */
  readonly path: string;
  /** Typed path used to compare origins. */
  readonly address: readonly (string | number)[];
  /** Settlement layer in which the origin first charged. */
  readonly layer: number;
}

/** Settlement budget, including spent counts and origins of detached lifetimes. */
export type BudgetLedger = Map<string, number> & {
  /** Frozen origin for each owner and declaration already charged. */
  origins?: Map<string, ChargeOrigin>;
  /** Next layer ordinal. */
  layer?: number;
};

/** One storage slot and the source channels of its current subtree. */
export interface Slot {
  /** Identity that travels with an item through position-changing edits. */
  id: number;
  /** Logical lifetime, renewed when a committed inactive field appears. */
  instance: number;
  /** Type of the last field to hold this source, absent before admission. */
  nodeType?: Reading['nodeType'];
  /** Last committed strategy for the container source owned by this slot. */
  lastStrategy?: Strategy;
  /** The raw source owns its interior as data, without descendant slots. */
  isOpaque?: true;
  /** Own raw value or a container's presence and opaque extras. */
  raw: Value;
  /** Own length of a split array, including its empty positions. */
  // decisions.md: “The length of an array is the array's”.
  itemCount?: number;
  /** Inside an object by key, inside an array by current position. */
  children: Map<string, Slot>;
  /** Positional sources when this slot also has named property declarations. */
  itemChildren?: Map<string, Slot>;
  /** Reaction lineage at creation within this operation. */
  lineage: Lineage;
  /** An empty structural reservation whose lifetime has yet to be created. */
  birthPending?: true;
}

/** Runtime address pairing a source slot and its schema template. */
export interface Field {
  /** Pointer using the empty string for the root. */
  path: string;
  /** Current object key or array position. */
  name: string;
  /** JSON Pointer tokens, used for depth and order. */
  address: string[];
  /** Index sequence of ancestor arrays. */
  position: number[];
  /** Position in the parent array, absent for a named property. */
  itemIndex?: number;
  /** Schema that gives this slot meaning. */
  template: Template;
  /** Storage and lifetime identity. */
  slot: Slot;
  /** Parent occurrence. */
  parent?: Field;
  /** Children in schema or array position order. */
  children: Field[];
}

/** Dependency key from a solved state. */
export interface Key {
  /** Selected declaration order, for identity across recompilations. */
  declaration: number;
  /** Solved dependency tuple in compiler order. */
  inputs: Value[];
}

/** The published interpretation of one field. */
export interface Reading {
  /** Runtime field instance ID. */
  instance: number;
  /** Whether the field participates in its parent's result. */
  isLive: boolean;
  /** Public node kind of the first selected typed declaration. */
  nodeType: Exclude<Kind, 'integer'> | 'union' | 'virtual';
  /** Selected behavior of a live field, absent for an inactive address. */
  strategy?: Strategy;
  /** Last committed strategy of a retained, inactive source. */
  keptStrategy?: Strategy;
  /** Working type list after gate composition. */
  types: readonly Kind[];
  /** A present source the selected kinds do not read. */
  isMisfit?: true;
  /** Active declarations have no shared type. */
  hasTypeConflict?: true;
  /** Location of the contribution that emptied the accepted type list. */
  typeConflictSchemaPath?: string;
  /** Selected empty-output suppression used between writes. */
  omitEmpty?: boolean;
  /** Selected trailing-output trimming used between writes. */
  omitTrailingEmpty?: boolean;
  /** Published local value of the live or suspended node. */
  value: Value;
  /** Externally readable value, with undefined denoting absence. */
  output: Value;
  /** Current raw source in this slot. */
  keptSource: Value;
  /** Attached change-type declarations in authored order. */
  handlers?: readonly number[];
  /** Presentation flags of a live field that selects a flag control or the schema's `readOnly`. */
  flags?: Flags;
}

/** All persistent operation inputs, suitable for independent replay. */
export interface State {
  /** Mount input and its captured declaration-local verdicts, available for replay. */
  terminalMount?: {
    /** Pure provider used if a deferred route discovers another authored declaration. */
    verdict: TerminalVerdict;
    /** Verdicts already obtained at authored pointers in this mount. */
    byPath: ReadonlyMap<string, boolean>;
  };
  /** Raw field sources and identities. */
  sources: Slot;
  /** Next identity to allocate for this form. */
  nextInstance: number;
  /** Memory keyed by lifetime identity. */
  memory: {
    keys: Map<number, Key>;
    marks: Set<number>;
    /** Last committed reset predicate values by lifetime and declaration. */
    interactionPredicates?: Map<number, Map<number, boolean>>;
  };
  /** Previous commit's readings. */
  committed: Map<string, Reading>;
  /** Metadata and context of the same successful commit, even after a failed Solve. */
  committedCallbacks?: {
    /** Effective schema and authored pointer at each live address. */
    schemas: Map<string, CallbackSchema>;
    /** Form context read by the commit's declarations. */
    context: FormContext;
  };
  /** Exit settings selected for live instances in the last successful commit. */
  departureSettings?: Map<
    number,
    Pick<Facets, 'inactiveValue' | 'inactiveValuePath' | 'unsetOnInactive'>
  >;
  /** Recovery memory for the last complete failed sweep, separate from the successful baseline. */
  failedReadings?: Map<string, Reading>;
  /** Context used by this commit's gates and rules. */
  context: FormContext;
  /** Original input of the latest whole-form load. */
  loadSnapshot: Value;
  /** Original entries of edited array positions, indexed by typed storage address. */
  arrayOrigins?: ReadonlyMap<string, readonly Value[]>;
  /** Form-wide automatic write default, inherited by later operations. */
  disableAutomaticWrites?: boolean;
  /**
   * Successful flag results of the published Solve, keyed by host lifetime and schema path.
   * A reuse cache, not part of σ: flags are pure, so dropping it changes calls, never a value.
   */
  flagRegister?: ReadonlyMap<string, FlagEntry>;
}

/** An addressed write with whole replacement as the default. */
export interface Write {
  /** Absolute JSON pointer. */
  path: string;
  /** Raw caller input. */
  value: Value;
  /** Recursively write only the named object keys. */
  merge?: true;
}

/** Structural membership edits that retain surviving item instances. */
export type ArrayEdit =
  | { kind: 'push'; path: string; value: Value }
  | { kind: 'insert'; path: string; index: number; value: Value }
  | { kind: 'remove'; path: string; index: number };

/** Public array verbs, including updates that do not change membership. */
export type ArrayVerb =
  | ArrayEdit
  | { kind: 'pop'; path: string }
  | { kind: 'clear'; path: string }
  | { kind: 'updateItem'; path: string; index: number; value: Value };

/** A single operation, including order-sensitive array edits. */
export type Settlement = (
  | Write
  | {
      kind: 'load';
      value: Value;
      context?: FormContext;
      disableAutomaticWrites?: boolean;
    }
  | { kind: 'context'; value: FormContext }
  | { kind: 'reset'; path: string }
  | {
      kind: 'resetHeld';
      /** Lifetime whose current subtree is reloaded. */
      instance: number;
    }
  | {
      kind: 'setHeld';
      /** Lifetime in this mount's identity supply. */
      instance: number;
      value: Value;
    }
  | { kind: 'update'; path: string; update: (value: Value) => Value }
  | ArrayVerb
) & {
  /** Write-specific override of the form default. */
  automatic?: 'on' | 'off';
};

/** A settlement or a group of settlements sharing one delivery boundary. */
export type Operation =
  | Settlement
  | { kind: 'batch'; writes: readonly Settlement[] };

/** Optional interpretation settings for one step. */
export interface Switches {
  /** Supply the pure declaration-local verdict for a fresh reference mount. */
  terminalVerdict?: TerminalVerdict;
  /** Convert authored condition schemas into predicates for this form. */
  conditionProvider?: ConditionProvider;
  /** Start undecided direct admission predicates live during Solve. */
  undecidedDirectStartsLive?: boolean;
  /** Form resolver registrations captured for this operation, by live instance identity. */
  inactiveResolvers?: ReadonlyMap<number, readonly InactiveResolver[]>;
}

/** Selected declaration that demands the materialization of a recursive field. */
export interface MaterializationDemand {
  /** Authored declaration identity shared by recursive occurrences. */
  declaration: number;
  /** Location of the declaring condition or formula. */
  schemaPath: string;
}

/** Authored declaration and runtime occurrence that used the budget. */
export interface Member {
  /** Address at detection. */
  path: string;
  /** Runtime field identity. */
  instance: number;
  /** Declaration order distinguishing rules sharing a field. */
  declaration: number;
  /** Authored location of the declaration, when reported by shape admission. */
  schemaPath?: string;
}

/** A refused charge and the first charge on its lineage. */
export interface BudgetMember extends Member {
  /** Frozen first-charge path when a lineage budget is exhausted. */
  origin?: string;
}

/** One actual invocation of a change-type handler, including discarded work. */
export interface Call extends Member {
  /** Fully solved value passed to the handler. */
  value: Value;
}

/** A declaration exception or refused injection target delivered at the edge. */
export type DeclarationFailure = Member & {
  /** Expression or handler location in the authored schema. */
  schemaPath: string;
  /** Target lifetime when the clause read its raw input separately. */
  target?: number;
} & (
    | {
        /** Phase that threw while evaluating the declaration. */
        kind:
          | 'gate'
          | 'derived'
          | 'flag'
          | 'inject'
          | 'inactive'
          | 'resetInteraction';
        /** Original exception from the declaration. */
        cause: unknown;
      }
    | {
        /** Failure to resolve an authored injection address. */
        kind: 'injectTarget';
        /** Severity of the delivered report. */
        level: 'error';
        /** Code for a refused target. */
        code: typeof FormErrorCode.InjectTargetMissing;
        /** Boundary at which the handler fired. */
        origin: 'load' | 'write';
        /** Address returned by the handler. */
        cause: string;
        /** Firing source and returned address carried in the public report. */
        details: { sourcePath: string; cause: string };
      }
    | {
        /** Failure to write one handler entry to a virtual group. */
        kind: 'injectVirtual';
        /** Severity of the delivered report. */
        level: 'error';
        /** Code for a refused virtual tuple. */
        code: typeof FormErrorCode.InvalidVirtualNodeValues;
        /** Boundary at which the handler fired. */
        origin: 'load' | 'write';
        /** Shape error carrying the target, expected length and received value. */
        cause: SchemaFormError;
      }
  );

/** One public diagnostic in its operation member's delivery order. */
export type MemberReport =
  | {
      /** Operation warning. */
      kind: 'warning';
      /** Warning produced by a refused operation. */
      warning: NonNullable<Result['warnings']>[number];
    }
  | {
      /** Surviving authored declaration exception. */
      kind: 'declaration';
      /** Declaration and its original cause. */
      failure: DeclarationFailure;
    }
  | {
      /** Budget or recursive shape refusal. */
      kind: 'settlement';
      /** Error that ends this member's settlement. */
      error: NonNullable<Result['error']>;
    };

/** The outcome of a complete operation. */
export interface Result {
  /** State to pass into the next operation. */
  state: State;
  /** Committed readings keyed by JSON pointer. */
  readings: Map<string, Reading>;
  /** Handler invocations in step and merge order. */
  calls: Call[];
  /** Surviving declaration failures for this operation. */
  failures?: DeclarationFailure[];
  /** Budget phase and canonical members, if settlement exhausted it. */
  error?: {
    kind: 'solve' | 'default' | 'inject' | 'materialize';
    members: BudgetMember[];
  };
  /** Errors raised by individual settlements, in call order at the batch edge. */
  errors?: NonNullable<Result['error']>[];
  /** Non-fatal diagnostics reported at the same edge as the operation. */
  warnings?: 'detached-write'[];
  /** Lives whose interaction flags cleared during the settlement or batch. */
  interactionResets?: number[];
}
