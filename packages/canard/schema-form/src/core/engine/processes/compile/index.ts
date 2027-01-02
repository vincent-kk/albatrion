export { blueprint } from './compile';
export { bindFieldGates, createReferenceResolver } from './buildNodes';
export { collectBlueprintWarnings } from './collectBlueprintWarnings';
export {
  mergeEffectiveSchema,
  mergeSelectedSchema,
  retypeSchema,
} from './effectiveSchema';
export type { GroupMembership } from './types/groupMembership';
export { descendGateHosts } from './utils/children/descendGateHosts';
export { indexGroupMembers } from './utils/children/indexGroupMembers';
export { readAddressedDeclarations } from './utils/children/readAddressedDeclarations';
export { throwBlueprintError } from './utils/diagnostics/throwBlueprintError';
