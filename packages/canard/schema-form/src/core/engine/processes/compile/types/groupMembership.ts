import type {
  BlueprintChildEntry,
  PropertyDeclaration,
} from '../../../structures/blueprint';

/** One virtual group a member belongs to, with what the group's sources supply to every member. */
export interface GroupMembership {
  /** The group's child entry under the parent. */
  readonly entry: BlueprintChildEntry;
  /** The member's first position in the group's fields. */
  readonly index: number;
  /** The parent's controls addressed to the group, read once per group. */
  readonly addressed: readonly PropertyDeclaration[];
}
