import type {
  FieldReading,
  InjectAttachment,
  SolvedView,
} from '../../types/solvedState';

/** The attachment lists of one occurrence, as the view collected them; absent when it has none. */
export interface ReadingAttachments {
  readonly injects?: readonly InjectAttachment[];
  readonly resets?: readonly SolvedView['resetInteraction'][number][];
}

/** Decides whether a member of the held reading equals the one a visit built. */
type MemberRule<Member extends keyof FieldReading> = (
  held: FieldReading[Member],
  built: FieldReading[Member],
  attachments: { readonly held?: ReadingAttachments; readonly built?: ReadingAttachments },
) => boolean;

/**
 * Two lists of primitives with the same length and the same entries by `Object.is`.
 * @param held - List of the held reading, if any
 * @param built - List the visit built, if any
 */
function sameEntries(held: readonly unknown[] | undefined, built: readonly unknown[] | undefined): boolean {
  if (held === built) return true;
  if (!held || !built || held.length !== built.length) return false;
  for (let index = 0; index < held.length; index++)
    if (!Object.is(held[index], built[index])) return false;
  return true;
}

/**
 * Two attachment lists of one kind with equal entries, both absent counting as empty.
 * @param held - Entries of the held reading
 * @param built - Entries the visit built
 * @param sameEntry - Equality of two entries at one position
 */
function sameAttachments<Entry>(
  held: readonly Entry[] | undefined,
  built: readonly Entry[] | undefined,
  sameEntry: (held: Entry, built: Entry) => boolean,
): boolean {
  if ((held?.length ?? 0) !== (built?.length ?? 0)) return false;
  return !held || !built || held.every((entry, index) => sameEntry(entry, built[index]));
}

/** `Object.is`: primitives, model values and the records the blueprint or the engine holds. */
const same = <Value>(held: Value, built: Value) => Object.is(held, built);

/**
 * One rule per member of `FieldReading`, so that a member added to the type without a rule fails
 * the build. A model value is compared by identity: a consumer or a parent's assembled value can
 * hold it, so a kept reading must hand out the very object the walk would. A function or a record
 * the blueprint or the engine holds is compared by identity too, a list of primitives entry by entry.
 */
const MEMBER_RULES: { readonly [Member in keyof Required<FieldReading>]: MemberRule<Member> } = {
  instance: same,
  slot: same,
  template: same,
  parent: same,
  strategy: same,
  typeConflictSchemaPath: same,
  arrayTemplate: same,
  hasTypeConflict: same,
  isMisfit: same,
  isArrayBranch: same,
  hasChildLayout: same,
  canEditArray: same,
  isRequired: same,
  hasSplitLayout: same,
  entry: same,
  selectedTemplate: same,
  effectiveSchema: same,
  path: sameEntries,
  rank: sameEntries,
  types: sameEntries,
  selectedDeclarationIds: sameEntries,
  terminalSource: (held, built) =>
    held === built || (!!held && !!built && Object.is(held.value, built.value)),
  layoutSource: same,
  value: same,
  localOutput: same,
  output: same,
  activeGatedBranches: (held, built) =>
    held === built ||
    (!!held && !!built && held.length === built.length &&
      held.every((group, index) =>
        group.schemaPath === built[index].schemaPath && sameEntries(group.branches, built[index].branches))),
  settings: (held, built) =>
    held === built ||
    (!!held && !!built && held.derived === built.derived &&
      (held.default === built.default ||
        (!!held.default && !!built.default && held.default.declaration === built.default.declaration &&
          Object.is(held.default.value, built.default.value))) &&
      held.projection.omitEmpty === built.projection.omitEmpty &&
      held.projection.omitTrailingEmpty === built.projection.omitTrailingEmpty &&
      held.projection.trim === built.projection.trim &&
      sameEntries(held.projection.propertyOrder, built.projection.propertyOrder)),
  flags: (held, built) =>
    held.visible === built.visible && held.readOnly === built.readOnly && held.disabled === built.disabled,
  departure: (held, built) =>
    held.hasOwnSetting === built.hasOwnSetting && held.declaration === built.declaration &&
    held.inactiveValueDeclaration === built.inactiveValueDeclaration &&
    Object.is(held.inactiveValue, built.inactiveValue) &&
    held.reportingDeclaration.id === built.reportingDeclaration.id &&
    sameEntries(held.reportingDeclaration.order, built.reportingDeclaration.order) &&
    (Object.is(held.unsetOnInactive, built.unsetOnInactive) ||
      (typeof held.unsetOnInactive === 'object' && typeof built.unsetOnInactive === 'object' &&
        held.unsetOnInactive.evaluate === built.unsetOnInactive.evaluate &&
        held.unsetOnInactive.schemaPath === built.unsetOnInactive.schemaPath &&
        sameEntries(held.unsetOnInactive.dependencies, built.unsetOnInactive.dependencies))),
  // Read from the attachment lists, not through the getter, which builds a new array per read; a
  // kept reading publishes its held attachments, so the reset entries are compared here too.
  injectDeclarations: (_held, _built, { held, built }) =>
    sameAttachments(held?.injects, built?.injects, (left, right) =>
      left.rule.declaration === right.rule.declaration) &&
    sameAttachments(held?.resets, built?.resets, (left, right) =>
      left.rule.declaration === right.rule.declaration && left.predicate === right.predicate &&
      left.reportingDeclaration === right.reportingDeclaration && left.host === right.host),
  context: (held, built) =>
    held.dataPath === built.dataPath && held.schemaPath === built.schemaPath &&
    held.jsonSchema === built.jsonSchema,
};

/** Every member name of `FieldReading`, in the order of the rules. */
const MEMBERS: readonly (keyof FieldReading)[] = Object.keys(MEMBER_RULES).filter(
  (name): name is keyof FieldReading => name in MEMBER_RULES,
);

/**
 * Compare the held reading of a lifetime with the reading a visit built for it, member by member.
 * An absent member reads `undefined` on both sides.
 * @param held - Reading the preceding view published for the same lifetime; absent for an entered one
 * @param built - Reading the visit built in this Solve
 * @param attachments - The two occurrences' attachment lists; `held` is required to compare `injectDeclarations`
 * @returns The names of the unequal members: every member when nothing is held, none when the held reading may be published
 */
export function compareFieldReading(
  held: FieldReading | undefined,
  built: FieldReading,
  attachments: { readonly held?: ReadingAttachments; readonly built?: ReadingAttachments },
): (keyof FieldReading)[] {
  if (!held) return [...MEMBERS];
  return MEMBERS.filter((member) => !isSameMember(member, held, built, attachments));
}

/**
 * Apply one member's rule.
 * @param member - Member name
 * @param held - Held reading
 * @param built - Reading built by the visit
 * @param attachments - The two occurrences' attachment lists
 */
function isSameMember<Member extends keyof FieldReading>(
  member: Member,
  held: FieldReading,
  built: FieldReading,
  attachments: { readonly held?: ReadingAttachments; readonly built?: ReadingAttachments },
): boolean {
  return MEMBER_RULES[member](held[member], built[member], attachments);
}
