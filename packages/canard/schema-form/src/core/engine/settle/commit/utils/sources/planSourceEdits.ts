import type { InstanceId } from '../../../types/address';
import type { CommitInput, CommitSourceEdit } from '../../../types/commit';
import type { ModelValue } from '../../../types/modelData';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { FieldReading } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import { comparePosition } from '../../../utils/order/comparePosition';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { installRawSource } from '../../../utils/sources/installRawSource';
import { readInstanceSource } from '../../../utils/sources/readInstanceSource';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';
import { withOwnSource } from '../../../utils/sources/withOwnSource';
import { readDeparture } from '../controls/readDeparture';
import { retainDepartureContainers } from './retainDepartureContainers';
import { shouldInstallEmptyArrayItem } from './shouldInstallEmptyArrayItem';
import { shouldRestoreCallerSource } from './shouldRestoreCallerSource';

/**
 * Plan exact raw edits authorized by the selected checkpoint and no other sources.
 * @param input - Store views and readings at the selected commit
 * @param evaluations - Results from departure controls
 * @returns Edits tagged with the single rule that authorizes each final assignment
 */
export function planSourceEdits(
  input: Extract<CommitInput, { kind: 'solved' }>,
  evaluations: DeclarationEvaluation[],
): CommitSourceEdit[] {
  const edits = new Map<string, CommitSourceEdit>();
  const departures = new Map<InstanceId, { value: ModelValue } | null>();
  const sources = new Map<InstanceId, FieldSource>();
  for (const source of input.sources.values()) {
    const { instance, slot } = source;
    if (instance !== undefined) sources.set(instance, source);
    if (shouldRestoreCallerSource(input, source)) {
      const caller = readInstanceSource(input.callerSources, source);
      const before =
        caller?.nodeType === source.nodeType || caller?.nodeType === undefined
          ? caller
          : undefined;
      if (before !== source) {
        const retained: FieldSource = before ?? {
          slot,
          template: source.template,
          path: source.path,
          parentSlot: source.parentSlot,
          ...(source.itemMembership && {
            itemMembership: source.itemMembership,
          }),
          value: undefined,
        };
        edits.set(slot, {
          source: retained,
          reason: 'restoreCallerSource',
        });
      }
    } else if (
      shouldInstallEmptyArrayItem(source, input.sources, input.solved.fields)
    ) {
      edits.set(slot, {
        source: withOwnSource(
          source,
          { storage: source.storage, value: null },
          undefined,
          source.retainedItemCount,
        ),
        reason: 'emptyItem',
      });
    }
  }
  if (input.disableAutomaticWrites || input.checkpoint === 'firstSolved')
    return [...edits.values()];
  const departing: FieldReading[] = [];
  for (const instance of input.baseline.fields.keys()) {
    if (input.solved.fields.has(instance)) continue;
    const reading = input.baseline.fields.get(instance);
    if (reading) departing.push(reading);
  }
  departing.sort((left, right) => comparePosition(left.rank, right.rank));
  const restored = new StoreOverlay(input.sources);
  for (const [slot, { source, reason }] of edits)
    if (reason === 'restoreCallerSource') restored.set(slot, source);
  const view = new StoreOverlay(restored);
  const written = new Set<string>();
  for (const reading of departing) {
    const source = sources.get(reading.instance);
    const template = source && input.blueprint.nodes[source.template];
    if (!source || !template) continue;
    const own = readDeparture(input, reading, evaluations);
    const inherited =
      reading.parent === undefined ? undefined : departures.get(reading.parent);
    const decision =
      own !== undefined
        ? own
        : inherited
          ? { value: readPathValue(inherited.value, reading.path.slice(-1)) }
          : inherited === null
            ? null
            : input.unsetOnInactive
              ? { value: undefined }
              : undefined;
    if (decision !== undefined) departures.set(reading.instance, decision);
    if (decision) {
      written.add(source.slot);
      const host =
        reading.parent === undefined
          ? undefined
          : input.baseline.fields.get(reading.parent);
      installRawSource(
        {
          sources: view,
          baseline: input.baseline,
          mode: 'replace',
          isDeparture: true,
        },
        template,
        source,
        decision.value,
        host && input.blueprint.nodes[host.template],
        readStorageTemplates(input.blueprint.root, source.path),
      );
    }
    const current = view.get(source.slot);
    if (!current) continue;
    const isRetained = own === null || own?.value !== undefined;
    if (isRetained)
      view.set(source.slot, { ...current, isRetainedOnDeparture: true });
    else if (current.isRetainedOnDeparture) {
      const { isRetainedOnDeparture: _retention, ...rest } = current;
      view.set(source.slot, rest);
    }
  }
  retainDepartureContainers(
    view,
    input.sources.values(),
    written,
    input.baseline,
  );
  view.flush((slot, source) => {
    if (!source) return;
    const endsArraySlots =
      written.has(slot) &&
      (restored.get(slot)?.array !== undefined ||
        source.array !== undefined ||
        source.retainedItemCount !== undefined);
    edits.set(slot, {
      source,
      reason: 'departure',
      ...(endsArraySlots && { endsArraySlots: true }),
    });
  });
  return [...edits.values()];
}
