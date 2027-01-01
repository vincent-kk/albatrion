import { keepMemo } from '../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../foundations/utils/cache/readMemo';
import type { MergedResults } from '../../types/options';
import { type Entries, nameEntries } from './findPresentation/nameEntries';

/** Keep a group. */
export function keepPresentation(
  groups: MergedResults['presentations'],
  entries: Entries,
  group: object,
): void {
  const name = nameEntries(entries);
  const alike = readMemo(groups, name) ?? [];
  keepMemo(groups, name, [...alike, group].slice(-groups.limit));
}
