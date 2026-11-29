import { chooseDefault } from '../chooseDefault';
import type { initialSources } from '../initialSources';
import { keptSource } from '../keptSource';
import { same } from '../same';
import { selectedContainer } from '../selectedContainer';
import type { Solved } from '../solve';
import type { Field, Reading } from '../types';
import { pendingDefaults } from './pendingDefaults';

/**
 * Choose among current candidates while following possible intervening defaults.
 * @param fields - Current form layout.
 * @param solved - Snapshot supplying current liveness and selections.
 * @param startByInstance - Committed liveness at entry to this operation.
 * @param existingPositions - Stored array positions present at the operation boundary.
 * @param marks - Slot IDs whose defaults were already consumed.
 * @param loadInitial - Protection of authored data in the load scope.
 * @returns The next default and its text-order peers.
 */
export function chooseNextDefault(
  fields: Field[],
  solved: Solved,
  startByInstance: Map<number, Reading>,
  existingPositions: ReadonlySet<number>,
  marks: Set<number>,
  loadInitial: ReturnType<typeof initialSources> | undefined,
): ReturnType<typeof chooseDefault> {
  const pending = pendingDefaults(
    fields,
    solved,
    startByInstance,
    existingPositions,
    marks,
    loadInitial?.covers,
  );
  const candidates = pending.filter(({ path, slot }) => {
    const reading = solved.projection.bySlot.get(slot.id);
    if (!reading?.isLive) return false;
    const value = solved.projection.selected.get(slot.id)?.defaultValue;
    if (value === undefined) return false;
    if (!loadInitial?.covers(path)) return !same(reading.output, value);
    const supplied = loadInitial.defaultEntries(path, value);
    return (
      supplied !== undefined &&
      !same(
        reading.output,
        loadInitial.defaultWrite(
          path,
          supplied,
          keptSource(slot, true, selectedContainer(reading.types)),
        ),
      )
    );
  });
  return chooseDefault(fields, candidates, pending);
}
