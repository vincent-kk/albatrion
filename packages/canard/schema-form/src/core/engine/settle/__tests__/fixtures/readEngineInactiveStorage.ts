import type { SettlementState } from '../../types/settlementState';
import type { PublishedReadings } from '../../types/solvedState';
import type { InactiveStorageRow } from './inactiveStorageTypes';

/**
 * Read raw installed storage not owned by a currently live engine field.
 * @param state - Independent engine source store.
 * @param published - Engine endpoint defining its live lifetimes.
 * @returns Inactive storage rows before any public listing projection.
 */
export function readEngineInactiveStorage(
  state: SettlementState,
  published: PublishedReadings,
): InactiveStorageRow[] {
  const liveSlots = new Set(
    [...published.fields.values()].map(({ slot }) => slot),
  );
  const rows: InactiveStorageRow[] = [];
  for (const source of state.sources.values()) {
    if (
      liveSlots.has(source.slot) ||
      (source.instance !== undefined && published.fields.has(source.instance))
    )
      continue;
    if (source.value === undefined && source.rawContainer === undefined)
      continue;
    const template = state.blueprint.nodes[source.template];
    if (!template)
      throw Error(
        'Missing engine storage template at ' + JSON.stringify(source.path),
      );
    const array = source.array;
    rows.push({
      address: source.path,
      owner: template.schemaPath,
      value:
        source.rawContainer === 'object'
          ? source.object
          : array
            ? Object.fromEntries(
                array.rawExtras.map(({ index, value }) => [index, value]),
              )
            : source.value,
      ...(array && { extent: array.length }),
    });
  }
  return rows;
}
