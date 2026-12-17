import { chooseDefault } from '../chooseDefault';
import { defaultDependencies } from '../defaultDependencies';
import type { initialSources } from '../initialSources';
import { isEqualWrite } from '../isEqualWrite';
import { keptSource } from '../keptSource';
import type { Solved } from '../solve';
import type { Field, Reading } from '../types';
import { CYCLIC_WRITE_INPUT, copyWriteInput } from './copyWriteInput';
import { pendingDefaults } from './pendingDefaults';

/**
 * Choose among current candidates while following possible intervening defaults.
 * @param fields - Current form layout.
 * @param solved - Snapshot supplying current liveness and selections.
 * @param startByInstance - Committed liveness at entry to this operation.
 * @param marks - Slot IDs whose defaults were already consumed.
 * @param loadInitial - Protection of authored data in the load scope.
 * @returns The next default and its text-order peers.
 */
export function chooseNextDefault(
  fields: Field[],
  solved: Solved,
  startByInstance: Map<number, Reading>,
  marks: Set<number>,
  loadInitial: ReturnType<typeof initialSources> | undefined,
): ReturnType<typeof chooseDefault> {
  const initial = loadInitial?.forReadings(solved.projection.readings);
  const pending = pendingDefaults(
    fields,
    solved,
    startByInstance,
    marks,
    initial?.covers,
  );
  const candidates = pending.filter(({ path, slot, template }) => {
    const reading = solved.projection.bySlot.get(slot.id);
    if (!reading?.isLive) return false;
    const value = solved.projection.selected.get(slot.id)?.defaultValue;
    if (value === undefined) return false;
    if (copyWriteInput(value, template) === CYCLIC_WRITE_INPUT) return true;
    if (!initial?.covers(path))
      return !isEqualWrite(reading.output, value, reading.isMisfit === true);
    const supplied = initial.defaultEntries(path, value);
    if (supplied === undefined) return false;
    const proposal = initial.defaultWrite(
      path,
      supplied,
      keptSource(slot, true),
    );
    return !isEqualWrite(reading.output, proposal, reading.isMisfit === true);
  });
  const selections =
    candidates.length > 1
      ? defaultDependencies(fields, pending, solved, loadInitial)
      : new Map();
  return chooseDefault(selections, candidates, pending);
}
