import type { SolveInput } from '../../../../types/solve';
import type { CanonicalLeafBinding } from '../../../types/canonicalLeafBinding';
import { bindProjectedSchema } from '../utils/bindProjectedSchema';

/** One live binding table per mount, released when its owner disappears. */
const bindingsByOwner = new WeakMap<
  object,
  Map<string, CanonicalLeafBinding>
>();

/**
 * Reconcile admitted leaf bindings against the actual source journal.
 * @param seed - Mount scope and installed changes since that scope was last visited
 * @returns Current bindings, with obsolete or changed interpretations discarded
 */
export function reconcileCanonicalLeaves(
  seed: NonNullable<SolveInput['canonicalBindings']>,
): Map<string, CanonicalLeafBinding> {
  let bindings = bindingsByOwner.get(seed.owner);
  if (!bindings) bindingsByOwner.set(seed.owner, (bindings = new Map()));
  for (const [slot, source] of seed.edits) {
    const binding = bindings.get(slot);
    if (!binding || binding.field.source === source) continue;
    const { field, prepared } = binding;
    if (
      !source ||
      source.path.length !== 1 ||
      source.path[0] !== field.source.path[0] ||
      source.parentSlot !== field.source.parentSlot ||
      source.storage === 'split' ||
      source.lastStrategy === 'branch' ||
      (source.nodeType !== undefined && source.nodeType !== field.template.kind) ||
      !Object.is(source.value, field.held)
    ) {
      bindings.delete(slot);
      continue;
    }
    const { schema: _schema, ...facts } = field;
    bindings.set(slot, {
      ...binding,
      field: bindProjectedSchema({ ...facts, source }),
      ...(prepared && {
        prepared: {
          ...prepared,
          bound: source,
          layouts: prepared.layouts.map((layout) => ({ ...layout, bound: source })),
        },
      }),
    });
  }
  return bindings;
}
