import type { FieldNodeRecord } from '../../../../../structures/record';
import type { EngineBinding } from '../types/engineBinding';

/**
 * Read the sole binding stored by form construction in the opaque runtime slot.
 * @param node - A record belonging to the form.
 * @returns The prepared binding when construction has attached it.
 */
export function readBoundEngine<Self extends FieldNodeRecord<Self>>(
  node: Self,
): EngineBinding<Self> | undefined {
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- The construction binding is the sole writer of this opaque slot.
  return node.runtime.settlementState as EngineBinding<Self> | undefined;
}
