// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BoundDeclaration } from '../../../../../types/boundDeclaration';
import type { BoundGate } from '../../../../../types/boundGate';
import type { ProjectionState } from '../../../../../types/projectionState';
import { bindGate } from './bindGate';
import { isUnconditionalGate } from './isUnconditionalGate';

/**
 * Bind the authored gate list once per target in this layout.
 * @param state - Projection state holding pure locations beside mutable decisions.
 * @param declaration - Contribution carrying its gate list and concrete frame.
 * @param target - Pointer where this contribution applies.
 * @returns Bindings in declaration order, without reading any condition result.
 */
export function bindDeclarationGates(
  state: ProjectionState,
  declaration: BoundDeclaration,
  target: string,
): readonly BoundGate[] {
  const cache = (state.boundGates ??= new WeakMap());
  let targets = cache.get(declaration.gates);
  if (!targets) {
    targets = new Map();
    cache.set(declaration.gates, targets);
  }
  const cached = targets.get(target);
  if (cached) return cached;
  const bound = new Map();
  const bindings: BoundGate[] = [];
  for (const gate of declaration.gates)
    if (!isUnconditionalGate(gate))
      bindings.push(bindGate(state, gate, declaration, target, bound));
  targets.set(target, bindings);
  return bindings;
}
