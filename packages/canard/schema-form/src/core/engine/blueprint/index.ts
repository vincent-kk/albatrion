export { blueprint } from './blueprint';
export { createReferenceResolver } from './buildNodes';
export { getFeatureNodeIndex } from './utils/features/getFeatureNodeIndex';
export { collectBlueprintWarnings } from './collectBlueprintWarnings';
export { mergeEffectiveSchema } from './effectiveSchema';
export { getDeclaredChildNames } from './utils/children/getDeclaredChildNames';
export { descendGateHosts } from './utils/children/descendGateHosts';
export { getItemEntries } from './utils/itemEntry/getItemEntries';
export { intersectAllowedTypes } from './utils/allowedTypes/intersectAllowedTypes';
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
} from './types/node';
export type {
  BlueprintSchema,
  BlueprintNodeKind,
  BlueprintSchemaType,
  SchemaTypeName,
} from './types/schema';
export type { EffectiveSchema } from './types/effectiveSchema';
