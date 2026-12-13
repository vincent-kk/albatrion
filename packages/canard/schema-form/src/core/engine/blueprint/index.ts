export { blueprint } from './blueprint';
export { createReferenceResolver } from './buildNodes';
export { getFeatureNodeIndex } from './utils/features/getFeatureNodeIndex';
export { collectBlueprintWarnings } from './collectBlueprintWarnings';
export { mergeEffectiveSchema } from './effectiveSchema';
export { getDeclaredChildNames } from './utils/children/getDeclaredChildNames';
export { getItemEntries } from './utils/itemEntry/getItemEntries';
export type {
  Blueprint,
  BlueprintOptions,
  BlueprintDiagnostic,
  BlueprintExpression,
} from './types/blueprint';
export type {
  BlueprintNode,
  BlueprintChildEntry,
  BlueprintGate,
  BlueprintGateEdge,
  PropertyDeclaration,
  SchemaFragment,
  StoredSourceAddress,
} from './types/node';
export type {
  BlueprintSchema,
  BlueprintNodeKind,
  BlueprintSchemaType,
  SchemaTypeName,
} from './types/schema';
export type { EffectiveSchema } from './types/effectiveSchema';
export { throwBlueprintError } from './utils/diagnostics/throwBlueprintError';
