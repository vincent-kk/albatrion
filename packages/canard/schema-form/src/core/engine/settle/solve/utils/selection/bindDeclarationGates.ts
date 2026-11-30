import type { BoundDeclaration } from '../../types/boundDeclaration';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectionState } from '../../types/projectionState';
import { bindGate } from './bindGate';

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
  const bindings = declaration.gates.map((gate) =>
    bindGate(state, gate, declaration, target, bound),
  );
  targets.set(target, bindings);
  return bindings;
}
