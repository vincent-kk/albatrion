import { isArray } from '@winglet/common-utils/filter';

import type { FieldNodeRecord } from '../../../../../../../../structures/record';
import { isWithinPaths } from '../../../../../../../validate';
import { formatPath } from '../../../../../../structures/state/utils/address/formatPath';
import type { OutcomeScope } from '../../../../types/outcomeScope';

/** The places whose fields came, went or changed in an operation, by what that means for the issues there. */
export interface ChangedPlaces {
  /** Places that lost their field while the object or list around them stayed, by the address they had. */
  readonly ended: Set<string>;
  /** Places that got a field while the object or list around them stayed, by the address they have. */
  readonly begun: Set<string>;
  /** Places that other nodes edit than before, by the address they have. */
  readonly reassigned: Set<string>;
}

/**
 * Sort the places of the records that left and arrived. One that left or arrived with the record above it says nothing of its own, and
 * where that record turned between one value and fields, the delivery gives out its issues (`noteStrategy`).
 * @param scope - The outcome's publication scope, after the departures step and before the readings are installed.
 * @param movePath - Where the operation took a place.
 * @param added - Address of the item that an array verb added.
 */
export function sortChangedPlaces<Self extends FieldNodeRecord<Self>>(
  { engine, binding, retired, outcome, target }: OutcomeScope<Self>,
  movePath: (path: string) => string | null,
  added: string | undefined,
): ChangedPlaces {
  const places: ChangedPlaces = { ended: new Set(), begun: new Set(), reassigned: new Set() };
  const continued = new Set(outcome.continuations.flatMap(({ ref, previousRef }) => [ref, previousRef]));
  for (const [ref, { path, __parent__: parent }] of retired) {
    if (!parent || parent.isDetached || continued.has(ref)) continue;
    const { childRefs, itemCount, segments, source } = engine.read(binding.refs.get(parent)!)!;
    if (!childRefs) continue;
    if (isArray(parent.source) !== isArray(source) && parent.source != null && source != null) {
      places.reassigned.add(formatPath(segments));
      continue;
    }
    const place = movePath(path);
    const isItem = isArray(source) && place !== null && Number(place.slice(place.lastIndexOf('/') + 1)) < itemCount;
    if (isItem) places.reassigned.add(place);
    else places.ended.add(path);
  }
  for (const ref of outcome.arrivals) {
    const { segments, parentRef } = engine.read(ref)!;
    const parent = parentRef && binding.records.get(parentRef);
    if (!parent || parent.__childrenByName__ === null || continued.has(ref)) continue;
    const path = formatPath(segments);
    if (isWithinPaths(path, places.reassigned)) continue;
    // An item that a verb moved had no field where it was.
    const isMoved = added !== undefined && parent === target && path !== added;
    places[isMoved ? 'reassigned' : 'begun'].add(path);
  }
  return places;
}
