import type { InstanceId } from '../../../types/address';
import type { CommitInput, CommitSourceEdit } from '../../../types/commit';
import type { ModelValue } from '../../../types/modelData';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { FieldSource } from '../../../types/sourceState';
import { compareFieldPaths } from '../../../utils/order/compareFieldPaths';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { installRawSource } from '../../../utils/sources/installRawSource';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';
import { readDeparture } from '../controls/readDeparture';
import { readRestorationSource } from './readRestorationSource';
import { retainDepartureContainers } from './retainDepartureContainers';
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
      const before = readRestorationSource(input, source);
      if (before !== source) {
        const retained: FieldSource = before ?? {
          slot,
          template: source.template,
          path: source.path,
          parentSlot: source.parentSlot,
          value: undefined,
        };
        const {
          isCurrentItemFold: _entryFold,
          unboundItem: _entryUnbound,
          ...restored
        } = retained;
        edits.set(slot, {
          source: {
            ...restored,
            ...(source.isCurrentItemFold && { isCurrentItemFold: true }),
            ...(source.unboundItem && { unboundItem: true }),
          },
          reason: 'restoreCallerSource',
        });
      }
    } else if (
      instance !== undefined &&
      typeof source.path.at(-1) === 'number'
    ) {
      const index = Number(source.path.at(-1));
      const reading = input.solved.fields.get(instance);
      const parent =
        source.parentSlot === undefined
          ? undefined
          : input.sources.get(source.parentSlot);
      if (
        reading &&
        source.value === undefined &&
        index < (parent?.array?.length ?? 0) &&
        reading.types.length > 0 &&
        reading.types.every(
          (kind) => kind !== 'null' && kind !== 'object' && kind !== 'array',
        )
      )
        edits.set(slot, {
          source: { ...source, value: null },
          reason: 'emptyItem',
        });
    }
  }
  if (input.disableAutomaticWrites || input.checkpoint === 'firstSolved')
    return [...edits.values()];
  const departing = [...input.baseline.fields.values()]
    .filter(({ instance }) => !input.solved.fields.has(instance))
    .sort(
      (left, right) =>
        compareFieldPaths(left.path, right.path) ||
        (sources.get(left.instance)?.template ?? 0) -
          (sources.get(right.instance)?.template ?? 0),
    );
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
  retainDepartureContainers(view, input.sources.values(), written, input.baseline);
  view.flush((slot, source) => {
    if (source) edits.set(slot, { source, reason: 'departure' });
  });
  return [...edits.values()];
}
