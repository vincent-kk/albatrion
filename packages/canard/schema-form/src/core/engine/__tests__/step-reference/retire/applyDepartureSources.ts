import { append } from '../append';
import { isArrayTemplate } from '../isArrayTemplate';
import { readFormOutput } from '../readFormOutput';
import type {
  DeclarationFailure,
  Field,
  InactiveResolver,
  Reading,
  State,
  Value,
} from '../types';
import { writeSource } from '../writeSource';
import { ownDeparture } from './applyDepartureSources/ownDeparture';
import { retainDepartureContainers } from './applyDepartureSources/retainDepartureContainers';

/**
 * Apply each departing field's own setting or its nearest leaving owner's contribution.
 * @param fields - Fields in parent-first order.
 * @param live - Slots that stay live at commit.
 * @param start - Lifetimes admitted at the operation's start.
 * @param before - Last committed values and authored settings.
 * @param allocate - IDs for positions supplied by a departure replacement.
 * @param listeners - Resolvers registered by the departing instances.
 * @param recordFailure - Receives exceptions from departure controls.
 * @returns Array fields whose departure writes ended their item slots, in parent-first order.
 */
export function applyDepartureSources(
  fields: Field[],
  live: ReadonlySet<number>,
  start: ReadonlyMap<number, Reading>,
  before: State,
  allocate: () => number,
  listeners: ReadonlyMap<number, readonly InactiveResolver[]> | undefined,
  recordFailure: (failure: DeclarationFailure) => void,
): Field[] {
  const writes = new Map<Field, { value: Value }>();
  for (const field of fields) {
    const { parent, slot } = field;
    const previous = start.get(slot.instance);
    if (live.has(slot.id) || !previous?.isLive) continue;
    const own = ownDeparture(
      before,
      field,
      listeners?.get(slot.instance),
      recordFailure,
    );
    const inherited = parent && writes.get(parent);
    const action =
      own === undefined
        ? inherited && {
            value: readFormOutput(inherited.value, append('', field.name)),
          }
        : own;
    if (!action) continue;
    writes.set(field, action);
    writeSource(
      slot,
      field.template,
      { path: '', value: action.value },
      {
        before: new Map([['', previous]]),
        allocate,
        lineage: new Map(),
        preserveChildSources: true,
      },
    );
  }
  if (writes.size > 0) retainDepartureContainers(fields, writes, start);
  return [...writes.keys()].filter(({ template }) => isArrayTemplate(template));
}
