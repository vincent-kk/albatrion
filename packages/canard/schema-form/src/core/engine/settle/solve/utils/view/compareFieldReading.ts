import type {
  FieldReading,
  InjectAttachment,
  SolvedView,
} from '../../../types/solvedState';

/** One reset entry of the view's `resetInteraction`. */
type ResetAttachment = SolvedView['resetInteraction'][number];

/** The attachment lists of one occurrence, as the view collected them; absent when it has none. */
export interface ReadingAttachments {
  readonly injects?: readonly InjectAttachment[];
  readonly resets?: readonly ResetAttachment[];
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

/** A rule occurrence: lifetime, declaration and schema pointer, each a primitive. */
const sameRule = (held: InjectAttachment['rule'], built: InjectAttachment['rule']) =>
  held.instance === built.instance && held.declaration === built.declaration &&
  held.schemaPath === built.schemaPath;

/** Own coordinates of an occurrence: two pointers and the schema record the blueprint holds. */
const sameCoordinates = (held: FieldReading['context'], built: FieldReading['context']) =>
  held.dataPath === built.dataPath && held.schemaPath === built.schemaPath &&
  held.jsonSchema === built.jsonSchema;

/** Every member of an inject entry, the handler a consumer calls by identity. */
const sameInject = (held: InjectAttachment, built: InjectAttachment) =>
  sameRule(held.rule, built.rule) && sameEntries(held.order, built.order) &&
  held.preorder === built.preorder && sameEntries(held.arrayPositions, built.arrayPositions) &&
  held.handler === built.handler && sameCoordinates(held.context, built.context);

/** Every member of a reset entry, the predicate and the reporting declaration by identity. */
const sameReset = (held: ResetAttachment, built: ResetAttachment) =>
  sameRule(held.rule, built.rule) && held.predicate === built.predicate &&
  held.reportingDeclaration === built.reportingDeclaration &&
  sameCoordinates(held.context, built.context) && held.host === built.host;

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
  // A kept reading publishes its held attachments, so every entry it publishes is compared here,
  // resets included; a held reading listing injects without an entry is unequal, never empty.
  injectDeclarations: (heldDeclarations, _built, { held, built }) =>
    (held?.injects !== undefined || heldDeclarations.length === 0) &&
    sameAttachments(held?.injects, built?.injects, sameInject) &&
    sameAttachments(held?.resets, built?.resets, sameReset),
  context: sameCoordinates,
};

/**
 * The own enumerable keys of a record, typed as its keys.
 * @param record - Plain object literal with no inherited enumerable keys
 */
function listKeys<Record extends object>(record: Record): Extract<keyof Record, string>[] {
  const keys: Extract<keyof Record, string>[] = [];
  for (const key in record) keys.push(key);
  return keys;
}

/** Every member name of `FieldReading`, in the order of the rules. */
const MEMBERS: readonly (keyof FieldReading)[] = listKeys(MEMBER_RULES);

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
