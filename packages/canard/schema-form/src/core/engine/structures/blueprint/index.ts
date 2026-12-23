export { createChildEntry } from './utils/children/createChildEntry';
export { getDeclaredChildNames } from './utils/children/getDeclaredChildNames';
export { compareDeclarations } from './utils/declarations/compareDeclarations';
export { copyDeclarationEvidence } from './utils/declarations/copyDeclarationEvidence';
export { hasTypeEffect } from './utils/declarations/hasTypeEffect';
export { isFixedDeclaration } from './utils/declarations/isFixedDeclaration';
export { readGatedBranch } from './utils/declarations/readGatedBranch';
export { readHolder } from './utils/declarations/readHolder';
export { selectFacetDeclarations } from './utils/declarations/selectFacetDeclarations';
export { getFeatureNodeIndex } from './utils/features/getFeatureNodeIndex';
export { collectIfGateReadNames } from './utils/gates/collectIfGateReadNames';
export { getItemEntries } from './utils/itemEntry/getItemEntries';
export type {
  Blueprint,
  BlueprintCacheEntry,
  BlueprintDiagnostic,
  BlueprintExpression,
  BlueprintOptions,
  EqualityLiteral,
} from './types/blueprint';
export type {
  BlueprintChildEntry,
  BlueprintGate,
  BlueprintGateEdge,
  BlueprintNode,
  PropertyDeclaration,
  SchemaFragment,
  StoredSourceAddress,
  StrategyCapability,
} from './types/node';
export type {
  AmbiguousResourceIdentifier,
  SchemaResource,
  SchemaResourceIndex,
} from './types/references';
export type {
  BlueprintNodeKind,
  BlueprintSchema,
  BlueprintSchemaType,
  SchemaTypeName,
} from './types/schema';
export type { EffectiveSchema, SelectedSchema } from './types/effectiveSchema';
