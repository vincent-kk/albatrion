import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { ARRAY } from '../../../../../../constants/occurrenceKinds';
import { freezeValueCopy } from '../../../../../../utils/values/freezeValueCopy';
import { isSameOutput } from '../../../../../../utils/values/isSameOutput';
import { findLiveTwin } from '../../../../../../utils/selections/findLiveTwin';
import { readKeptValue } from '../../../../../../utils/readings/readKeptValue';
import { formatPath } from '../../formatPath';
import { readRef } from '../../lifetimes/readRef';
import { readSegments } from '../../lifetimes/readSegments';
import type { InactiveEntry } from '../../../../../../../types/engineContract/formEngine';
import type { EngineState } from '../../../../../../types/engineState';
import type { Form } from '../../../../../../types/form';

/** Read a live child's list or one outer inactive entry for its whole kept value. */
export function readBlock(state: EngineState, form: Form, owner: number, child: number): readonly InactiveEntry[] {
  const inactive = state.inactive!;
  if (form.kind[owner] === ARRAY && (form.pos[child] >= form.members[owner] || form.items[owner]?.[form.pos[child]] !== child)) return EMPTY_ARRAY;
  const live = findLiveTwin(form, child);
  if (live >= 0) return inactive.owners.get(readRef(state, form, live))?.entries ?? EMPTY_ARRAY;
  const value = readKeptValue(form, child);
  if (value === undefined) return EMPTY_ARRAY;
  const path = formatPath(readSegments(state, form, child));
  const held = inactive.entriesByPath.get(path);
  return [held && isSameOutput(held.value, value) ? held : Object.freeze({ path, value: freezeValueCopy(value) })];
}
