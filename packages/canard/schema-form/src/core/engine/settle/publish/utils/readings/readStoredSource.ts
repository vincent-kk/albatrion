import type { FieldNodeRecord } from '../../../../record';
import type { InstanceId } from '../../../types/address';
import type { SettlementState } from '../../../types/settlementState';
import type { PublishedReadings } from '../../../types/solvedState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';

/**
 * Read what a live field stores, the value its own input's emission is compared with. The stored source is read,
 * not the reading: text typed into a number field is stored as typed and read as a number.
 * @param state - Committed sources of the member being published
 * @param published - Final readings of the member
 * @param instances - Bindings of public records to their lifetimes, already updated for the member
 * @param node - Record whose stored source is read
 * @returns `{ value }` with the stored source, a split layout's child slots assembled and a virtual group's members
 * read in its `fields` order; `undefined` when the record has no live lifetime in `published`
 */
export function readStoredSource<Self extends FieldNodeRecord<Self>>(
  state: SettlementState,
  published: PublishedReadings,
  instances: WeakMap<object, InstanceId>,
  node: Self,
): { value: unknown } | undefined {
  const instance = instances.get(node);
  const field =
    instance === undefined ? undefined : published.fields.get(instance);
  const template = field && state.blueprint.nodes[field.template];
  if (!field || !template) return undefined;
  if (template.kind === 'virtual')
    return {
      value: (template.fields ?? []).map((name) => {
        const member = node.__childrenByName__?.[name];
        return member &&
          readStoredSource(state, published, instances, member)?.value;
      }),
    };
  const source =
    field.slot === undefined ? undefined : state.sources.get(field.slot);
  const owner = source && state.blueprint.nodes[source.template];
  return {
    value:
      source && owner
        ? readInstalledSource(state.sources, owner, source)
        : undefined,
  };
}
