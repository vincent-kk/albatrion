import type { FieldGateTargets } from './fieldGateTargets';

/**
 * Give aggregate construction private sets without changing a cached contribution.
 * @param local - First field contributing to a shared gate occurrence
 * @returns Mutable working record in the current layout
 */
export function cloneFieldGateTargets(local: FieldGateTargets): FieldGateTargets {
  return {
    ...local,
    enclosingScopes: [...local.enclosingScopes],
    targets: new Set(local.targets),
    rawTargets: new Set(local.rawTargets),
    typeTargets: new Set(local.typeTargets),
    readingTargets: new Set(local.readingTargets),
    defaultTargets: new Set(local.defaultTargets),
    ...(local.strategyTargets && { strategyTargets: new Set(local.strategyTargets) }),
  };
}
