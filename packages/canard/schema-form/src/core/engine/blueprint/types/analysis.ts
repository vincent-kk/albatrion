import type { Dictionary, Optional } from '@aileron/declare';

import type { Blueprint, BlueprintOptions } from './blueprint';
import type {
  BlueprintChildEntry,
  BlueprintGate,
  BlueprintNode,
  PropertyDeclaration,
  SchemaFragment,
} from './node';
import type { SchemaResourceIndex } from './references';
import type { BlueprintSchema } from './schema';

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
  'declares' | 'overlays' | 'inheritedOverlays' | 'children'
> & {
  declares: number[];
  overlays: number[];
  inheritedOverlays: number[];
  children: number[];
};
/** One authored schema contribution before fragment expansion. */
export interface SchemaInput {
  schema: BlueprintSchema;
  schemaPath: string;
  context: PropertyDeclaration['context'];
  gates: readonly BlueprintGate[];
  order: readonly number[];
  role: PropertyDeclaration['role'];
  isInherited: boolean;
  hostPath: string;
  fragment?: MutableFragment;
  isFragment?: boolean;
  /** The owning declaration that supplies this property is a fragment. */
  isDeclaredInFragment?: true;
  /** A discriminator tag lift that admits its address without giving facets. */
  isAdmissionOnly?: true;
}
/** The part of an analysis that reference resolution reads: the authored root, its resource index and the diagnostic options. */
export type ReferenceContext = Pick<
  AnalysisContext,
  'schema' | 'resourceIndex' | 'options'
>;
/** State owned by one invocation, never process-global or reused across roots. */
export interface AnalysisContext {
  /** Local authored resources, initialized when a reference or resource needs the index. */
  resourceIndex?: SchemaResourceIndex;
  /** Monotonic declaration evidence requiring child-target validation; never published. */
  hasChildTargets: boolean;
  /** Authored inactiveValue presence; absent graphs skip resolver metadata preparation. */
  hasInactiveValues?: true;
  /** A template is bound at more than its first data path. */
  hasTemplateAliases?: boolean;
  /** A branch array has a terminal item or tuple candidate that its static declaration keeps from null. */
  hasLeafItems?: boolean;
  /** Monotonic feature evidence collected together with authored declarations. */
  capabilities: { -readonly [Key in keyof Blueprint['capabilities']]: boolean };
  schema: BlueprintSchema;
  options: BlueprintOptions;
  /** Analyzed renderer verdicts by authored path, including abstentions. */
  terminalVerdicts?: Map<string, Optional<boolean>>;
  nodes: MutableNode[];
  fragments: MutableFragment[];
  declarationId: number;
  declarationOwners: Optional<Map<number, number>>;
  templates: Map<string, MutableNode[]>;
  constructing: Map<string, MutableNode[]>;
  /** Recurring shapes used for static metadata without expanding their descendants. */
  recursiveShapes: Map<MutableNode, readonly MutableNode[]>;
  /** True after the cold graph and its static diagnostics have been published. */
  isPublished?: true;
  /** Authored branch locations converted into explicit discriminator gates. */
  discriminatorBranches?: Set<string>;
  dependencies: Optional<Dictionary<number[]>>;
}
