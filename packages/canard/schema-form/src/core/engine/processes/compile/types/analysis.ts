import type { ReferenceSettingPriority } from '../../../foundations/utils/selection/referenceSettingPriority';
import type { Optional } from '@aileron/declare';

import type { AuthoredReader } from '../utils/authored/createAuthoredReader';
import type { Admission, BroughtDeclaration } from './verdict';

import type {
  Blueprint,
  BlueprintGate,
  BlueprintChildEntry,
  BlueprintNode,
  BlueprintOptions,
  BlueprintSchema,
  FragmentWay,
  GateWays,
  PropertyDeclaration,
  SchemaFragment,
  SchemaResourceIndex,
} from '../../../structures/blueprint';

/** Writable construction view; public arrays and records are frozen at publication. */
export type MutableNode = {
  -readonly [Key in keyof Omit<
    BlueprintNode,
    'childEntries'
  >]: BlueprintNode[Key];
} & { childEntries: BlueprintChildEntry[] };
/** Writable fragment ownership lists during one analysis. */
export type MutableFragment = Omit<
  SchemaFragment,
  'declares' | 'overlays' | 'children' | 'gates' | 'ways'
> & {
  declares: number[];
  overlays: number[];
  children: number[];
  gates: readonly BlueprintGate[];
  ways: FragmentWay[];
};
/** One authored schema contribution before fragment expansion. */
export interface SchemaInput {
  schema: BlueprintSchema;
  schemaPath: string;
  context: PropertyDeclaration['context'];
  gates: readonly BlueprintGate[];
  order: readonly number[];
  /**
   * Place of the declaration that states this input among those of its owner, by the order in which they lay out fields.
   * Absent when the owner lists its fields in the order of its declarations.
   */
  layoutPlace?: number;
  /** Precedence carried to this field through a reference scope. */
  referencePriority?: ReferenceSettingPriority;
  role: PropertyDeclaration['role'];
  fragment?: MutableFragment;
  isFragment?: boolean;
  /** The fragment belongs to the shape that holds it (`PropertyDeclaration.isShapePart`). */
  isShapePart?: true;
  /** The owning declaration that supplies this property is a fragment. */
  isDeclaredInFragment?: true;
  /** A discriminator tag lift, or a piece of one, that admits its address without giving facets. */
  isAdmissionOnly?: true;
  /** The host of the lifted tag does not state it (`PropertyDeclaration.isUnstatedTag`). */
  isUnstatedTag?: true;
  /** What supplies this property can stand at several places (`PropertyDeclaration.isMovable`). */
  isMovable?: true;
}
/** What a template is known by while the graph is built. */
export interface TemplateIdentity {
  /** Uses with one key share the template. */
  readonly key: string;
  /** What names each input, in the order they are collected in: the location that tells it from others, and how it is admitted. */
  readonly locations: readonly unknown[];
  /** How the inputs stand to each other where that is not this order (`describeInputOrder`). */
  readonly order: readonly unknown[] | undefined;
}
/** What tells which of the slots with the same declarations lays out their children (`describeArrangement`). */
export interface TemplateArrangement {
  /** The set of authored locations the template combines. */
  readonly shape: string;
  /** The shape with the inputs that have no gate told apart, because only those can contradict each other in the analysis. */
  readonly variant: string;
  /**
   * The variant in the order its inputs are collected in, with how they stand to each other. In a waiting layout the containers among
   * the kinds of its nodes follow.
   */
  readonly arrangement: string;
}
/** The way from the root to a template under construction, from the inside out. */
export interface ConstructionPath extends Pick<TemplateArrangement, 'shape' | 'variant'> {
  /** The template that holds it; absent for the root. */
  readonly above?: ConstructionPath;
}
/** The layout of a template, which has its turn after every template met before it. */
export interface WaitingLayout extends TemplateArrangement {
  /** Its shape is on the way it was met on already, so its turn comes only if it stands on another way in the authored order. */
  readonly isRecurring: boolean;
  /** Fill the child lists of a draft of the template. */
  readonly populate: (draft: MutableNode) => void;
  /** The templates of one slot, which share their variant and differ in kind. */
  readonly siblings: readonly MutableNode[];
  /** The templates its layout asked for, new ones and known ones, in the order of the calls. */
  readonly built: (readonly MutableNode[])[];
}
/** The part of an analysis that reference resolution reads: the authored root, its resource index and the diagnostic options. */
export type ReferenceContext = Pick<
  AnalysisContext,
  'schema' | 'resourceIndex' | 'options' | 'readAuthored'
>;
/** State owned by one invocation, never process-global or reused across roots. */
export interface AnalysisContext {
  /** Local authored resources, initialized when a reference or resource needs the index. */
  resourceIndex?: SchemaResourceIndex;
  /**
   * Monotonic declaration evidence requiring child-target validation; never published. Without it the check walks the blueprint for
   * nothing: 65 nodes for a form of 64 fields, and 257 for 256.
   */
  hasChildTargets: boolean;
  /** Monotonic feature evidence collected together with authored declarations. */
  capabilities: { -readonly [Key in keyof Blueprint['capabilities']]: boolean };
  /** Root as `readAuthored` returns it. */
  schema: BlueprintSchema;
  /** Reads the root and the reference targets outside the schema keywords; created at the first reference when absent. */
  readAuthored?: AuthoredReader;
  options: BlueprintOptions;
  /** Analyzed renderer verdicts by authored path, including abstentions. */
  terminalVerdicts?: Map<string, Optional<boolean>>;
  nodes: MutableNode[];
  fragments: MutableFragment[];
  declarationId: number;
  /** The declarations of the field that lead to a declaration, by id; itself where it is one. Absent while nothing branches. */
  declarationOwners: Optional<Map<number, readonly number[]>>;
  /** The place at which a declaration lays out its fields among those of its address, by id. Absent while none changes places. */
  layoutPlaces?: Map<number, number>;
  templates: Map<string, MutableNode[]>;
  /** The joined conditions, by what they ask (`joinGates`). */
  readonly gateWays: Map<string, GateWays>;
  /** What the ways to a declaration of a node ask before it gives children, by the kind of the container (`admitWays`). */
  readonly admissions: WeakMap<
    BroughtDeclaration,
    Map<string, Admission | undefined>
  >;
  /** The inputs each list of templates was built from, for their ranks; a place with others shares the templates. */
  templateInputs: WeakMap<readonly MutableNode[], readonly SchemaInput[]>;
  /** Templates whose layout waits for its turn, in the order they were met. Empty once the graph is published. */
  layouts: Map<MutableNode, WaitingLayout>;
  /** The children that some layout has met, by what `nameChildren` calls them. */
  readonly metChildren: Set<string>;
  /** What the layout under construction has built so far (`WaitingLayout.built`). */
  built?: (readonly MutableNode[])[];
  /** True after the cold graph and its static diagnostics have been published. Templates are still appended, on demand. */
  isPublished?: true;
  /** Authored branch locations converted into explicit discriminator gates. */
  discriminatorBranches?: Set<string>;
}
