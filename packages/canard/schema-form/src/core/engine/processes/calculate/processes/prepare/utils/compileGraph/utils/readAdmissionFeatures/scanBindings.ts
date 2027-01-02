import { createRepeatCounter } from '@/schema-form/core/engine/foundations/utils/repeats/createRepeatCounter';
import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { isAlternative } from '../../../../../../structures/contract/utils/declarations/isAlternative';
import { readScanKey } from './readScanKey';
import { mayHoldChildren } from './mayHoldChildren';

/** A binding that can hold children. */
export interface Binding {
  /** The edge of the shortest way to it, the one that was laid out. */
  readonly edge: EdgeInput;
  /** Whether a reference led to it. Only then can another edge be the same binding. */
  readonly isReferenced: boolean;
  /** The bindings its layout leads to, a repeated one as often as it is met. */
  readonly children: Binding[];
  /** Whether it, or a leaf right below it, comes from an alternative nothing chooses. */
  hasUnchosenAlternative: boolean;
}

/** What one scan of the declarations finds. */
interface BindingScan {
  /** Every binding that can hold children, the root first and a nearer one before a farther one. */
  readonly bindings: readonly Binding[];
  /** Addresses of the declarations of the leaves that come from an alternative nothing chooses. */
  readonly alternativeLeaves: ReadonlySet<string>;
  /** Whether any declaration has a condition. */
  readonly hasGate: boolean;
  /** Whether any declaration has a handler. */
  readonly hasInjection: boolean;
  /** Whether any declaration is reached through a reference. */
  readonly hasReference: boolean;
}

/**
 * Visit the bindings of the layout level by level and lay each out once, where its shortest way meets it, from one way to each
 * of its declarations. The work follows the number of bindings and not that of the ways between them.
 * @param root - The authored root binding.
 * @returns The bindings with what leads from one to another, and what the declarations of the whole form hold.
 * @throws When the definitions meet in too many combinations (`createRepeatCounter`).
 */
export function scanBindings(root: EdgeInput): BindingScan {
  let hasGate = false;
  let hasInjection = false;
  let hasReference = false;
  const alternativeLeaves = new Set<string>();
  const bindings: Binding[] = [];
  const countRepeat = createRepeatCounter();
  const known = new Map<EdgeInput | string, Binding>();
  function meet(edge: EdgeInput, above?: Binding): void {
    const isHeld = edge.holder !== undefined;
    hasReference ||= isHeld;
    for (const { gates, inject } of edge.contributions) {
      hasGate ||= gates.length > 0;
      hasInjection ||= inject !== undefined;
    }
    const hasUnchosenAlternative = edge.contributions.some(isAlternative);
    // The compiler asks no leaf for its layout, so asking here would build one for each.
    if (!mayHoldChildren(edge)) {
      if (!hasUnchosenAlternative) return;
      if (above) above.hasUnchosenAlternative = true;
      for (const { schemaPath } of edge.contributions)
        alternativeLeaves.add(schemaPath);
      return;
    }
    const isReferenced = isHeld || above?.isReferenced === true;
    // Without a reference only the same edge can come back, so no key is built for it.
    const key = isReferenced ? readScanKey(edge) : edge;
    const met = known.get(key);
    const binding = met ?? { edge, isReferenced, children: [], hasUnchosenAlternative: hasUnchosenAlternative };
    above?.children.push(binding);
    if (met) return;
    known.set(key, binding);
    if (isReferenced)
      countRepeat(edge.contributions.map(({ schemaPath }) => schemaPath));
    bindings.push(binding);
  }
  meet(root);
  for (const binding of bindings) {
    const { properties, items, prefix } = binding.edge.layout();
    for (const child of [...properties, ...(items ?? []), ...prefix.flat()])
      meet(child, binding);
  }
  return { bindings, alternativeLeaves, hasGate, hasInjection, hasReference };
}
