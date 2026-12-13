import type { FieldReading } from '../../../../settle/types/solvedState';
import { isSameContent } from '../readings/isSameContent';

/** Per member: the same object as the predecessor's, a new object with equal content, or changed content. */
export type MemberCounts = Record<string, { same: number; newEqual: number; changed: number }>;

/** The members the code check names (H1), with the two of P8. */
const MEMBERS: Readonly<Record<string, (reading: FieldReading) => unknown>> = {
  flags: (reading) => reading.flags,
  settings: (reading) => reading.settings,
  'settings.default': (reading) => reading.settings?.default,
  departure: (reading) => reading.departure,
  activeGatedBranches: (reading) => reading.activeGatedBranches,
  effectiveSchema: (reading) => reading.effectiveSchema,
  selectedTemplate: (reading) => reading.selectedTemplate,
};

/**
 * Count, for a reading and the predecessor's reading of the same lifetime, how each member compares.
 * Members of `departure` that are objects are counted as `departure.<name>`; absent members are skipped.
 * @param counts - Counts to add to
 * @param before - The predecessor's reading
 * @param after - The current reading
 */
export function countFreshMembers(
  counts: MemberCounts,
  before: FieldReading,
  after: FieldReading,
): void {
  const add = (name: string, left: unknown, right: unknown) => {
    if (left === undefined && right === undefined) return;
    const entry = (counts[name] ??= { same: 0, newEqual: 0, changed: 0 });
    if (Object.is(left, right)) entry.same++;
    else if (isSameContent(left, right)) entry.newEqual++;
    else entry.changed++;
  };
  for (const [name, read] of Object.entries(MEMBERS)) add(name, read(before), read(after));
  const left = before.departure;
  const right = after.departure;
  for (const name of new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})])) {
    const leftMember: unknown = left && Reflect.get(left, name);
    const rightMember: unknown = right && Reflect.get(right, name);
    if (typeof leftMember === 'object' || typeof rightMember === 'object')
      add(`departure.${name}`, leftMember, rightMember);
  }
}
