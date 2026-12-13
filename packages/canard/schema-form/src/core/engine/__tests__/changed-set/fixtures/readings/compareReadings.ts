import type { FieldReading } from '../../../../settle/types/solvedState';
import { isSameContent } from './isSameContent';

/** Reading members that hold model values, where design 3 sentence 4 means identity. */
const MODEL_VALUE_MEMBERS: ReadonlySet<string> = new Set([
  'value',
  'output',
  'localOutput',
  'layoutSource',
  'terminalSource',
]);

/** One member that differs between two readings of the same lifetime. */
export interface MemberDifference {
  /** Reading member name. */
  readonly member: string;
  /** `content` when the contents differ; `identity` when only a model value's identity does. */
  readonly kind: 'content' | 'identity';
}

/**
 * Compare two readings member by member under design 3 sentence 4: model values by identity
 * (an identity-only change is reported as such), every record the engine builds by content.
 * @param before - Reading of the predecessor
 * @param after - Reading of the current Solve
 * @param members - Selects the compared members by name
 * @returns The differing members in the order of the union of both readings' keys
 */
export function compareReadings(
  before: FieldReading,
  after: FieldReading,
  members: (member: string) => boolean,
): MemberDifference[] {
  const names = [
    ...new Set([...Object.keys(before), ...Object.keys(after)]),
  ].filter(members);
  const differences: MemberDifference[] = [];
  for (const member of names) {
    const left: unknown = Reflect.get(before, member);
    const right: unknown = Reflect.get(after, member);
    const isSame = isSameContent(left, right);
    if (!isSame) differences.push({ member, kind: 'content' });
    else if (
      MODEL_VALUE_MEMBERS.has(member) &&
      !isSameModelIdentity(member, left, right)
    )
      differences.push({ member, kind: 'identity' });
  }
  return differences;
}

/** A terminal source is a record around a model value; its value is the identity compared. */
function isSameModelIdentity(member: string, left: unknown, right: unknown) {
  if (member !== 'terminalSource') return Object.is(left, right);
  return Object.is(
    (left as FieldReading['terminalSource'])?.value,
    (right as FieldReading['terminalSource'])?.value,
  );
}
