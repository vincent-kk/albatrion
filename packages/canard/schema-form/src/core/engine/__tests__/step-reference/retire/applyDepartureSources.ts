import { isArray } from '@winglet/common-utils/filter';

import { append } from '../append';
import { arrayItemTemplate } from '../arrayItemTemplate';
import { arraySlots } from '../arraySlots';
import { copySources } from '../copySources';
import { indexReadings } from '../indexReadings';
import { isArrayTemplate } from '../isArrayTemplate';
import { listFields } from '../listFields';
import { OutsideReferenceError } from '../OutsideReferenceError';
import { readFormOutput } from '../readFormOutput';
import { replaceOwnSource } from '../replaceOwnSource';
import { selectedContainer } from '../selectedContainer';
import { readCommittedCallbacks } from '../settleInput/readCommittedCallbacks';
import { readDepartureSettings } from '../settleInput/readDepartureSettings';
import { solve } from '../solve';
import type {
  DeclarationFailure,
  Field,
  InactiveResolver,
  Reading,
  Slot,
  State,
  Value,
} from '../types';
import { writeSource } from '../writeSource';
import { clearArrayMembership } from '../writeSource/clearArrayMembership';
import { ownDeparture } from './applyDepartureSources/ownDeparture';

/**
 * Apply each departing field's own setting or its nearest leaving owner's contribution.
 * @param fields - Fields in parent-first order.
 * @param live - Slots that stay live at commit.
 * @param start - Lifetimes admitted at the operation's start.
 * @param before - Last committed values and authored settings.
 * @param allocate - IDs for positions supplied by a departure replacement.
 * @param listeners - Resolvers registered by the departing instances.
 * @param recordFailure - Receives exceptions from departure controls.
 * @returns Array fields whose departure writes ended their item slots, in parent-first order.
 */
export function applyDepartureSources(
  fields: Field[],
  live: ReadonlySet<number>,
  start: ReadonlyMap<number, Reading>,
  before: State,
  allocate: () => number,
  listeners: ReadonlyMap<number, readonly InactiveResolver[]> | undefined,
  recordFailure: (failure: DeclarationFailure) => void,
): Field[] {
  const writes = new Map<Field, { value: Value }>();
  const changedArrays = new Set<Field>();
  const newExtent = new Map<Field, readonly [first: number, length: number]>();
  const ended = new Set<Field>();
  for (const field of fields) {
    const { parent, slot } = field;
    // decisions.md: “The length of an array is the array's”. A truncated
    // member's controls and its descendants cannot affect the replacement.
    if (
      parent &&
      (ended.has(parent) ||
        (field.itemIndex !== undefined &&
          changedArrays.has(parent) &&
          (field.itemIndex >= (parent.slot.itemCount ?? 0) ||
            arraySlots(parent.slot).get(field.name) !== slot)))
    ) {
      ended.add(field);
      continue;
    }
    const previous = start.get(slot.instance);
    if (live.has(slot.id) || !previous?.isLive) continue;
    const own = ownDeparture(
      before,
      field,
      listeners?.get(slot.instance),
      recordFailure,
    );
    const inherited = parent && writes.get(parent);
    const action =
      own === undefined
        ? inherited && {
            value: readFormOutput(inherited.value, append('', field.name)),
          }
        : own;
    if (!action) continue;
    writes.set(field, action);
    const isArraySource =
      isArrayTemplate(field.template) &&
      (selectedContainer(previous.types) === 'array' ||
        (previous.types.includes('array') && isArray(previous.value)));
    if (isArraySource) {
      changedArrays.add(field);
      const previousLength = slot.itemCount ?? 0;
      if (
        !slot.isOpaque &&
        isArray(action.value) &&
        action.value.length > previousLength
      )
        newExtent.set(field, [previousLength, action.value.length]);
      // decisions.md: “The length of an array is the array's”. A clear or
      // non-array source ends membership before descendant settings run.
      if (!isArray(action.value) && !slot.isOpaque) {
        clearArrayMembership(slot, field.template, allocate, new Map());
        replaceOwnSource(slot, action.value);
        continue;
      }
    }
    writeSource(
      slot,
      field.template,
      { path: '', value: action.value },
      {
        before: new Map([['', previous]]),
        allocate,
        lineage: new Map(),
        preserveChildSources: true,
      },
    );
  }
  if (newExtent.size > 0)
    applyNewMemberDepartures(
      fields[0],
      newExtent,
      before,
      allocate,
      recordFailure,
    );
  return [...changedArrays];
}

/**
 * Apply the object departure rule to fields admitted in empty new members.
 * @param root - Root of the departed storage.
 * @param newExtent - Indices supplied beyond each array's previous own length.
 * @param before - Last commit, before applying the departure.
 * @param allocate - Allocator for empty tuple reservations after clearing.
 * @param recordFailure - Records exceptions in the member's own departure rules.
 */
function applyNewMemberDepartures(
  root: Field,
  newExtent: ReadonlyMap<Field, readonly [number, number]>,
  before: State,
  allocate: () => number,
  recordFailure: (failure: DeclarationFailure) => void,
): void {
  const draft = copySources(before.sources);
  const hosts = new Map(
    listFields(root.template, draft).map((field) => [field.slot.id, field]),
  );
  const emptySlots = new Set<number>();
  const newMemberRoots = new Set<number>();
  const emptyMembers: string[] = [];
  // decisions.md: “The length of an array is the array's”. These empty
  // positions exist only to bind the members' rules against the prior commit.
  for (const [host, [first, length]] of newExtent) {
    const prior = hosts.get(host.slot.id);
    if (!prior)
      throw new OutsideReferenceError('departure member host: ' + host.path);
    const items = arraySlots(prior.slot);
    const supplied = arraySlots(host.slot);
    for (let index = first; index < length; index++) {
      const name = String(index);
      const template = arrayItemTemplate(host.template, index);
      const member = supplied.get(name);
      if (!template || !member) continue;
      const empty = copySources(member);
      for (const { slot } of listFields(template, empty)) {
        emptySlots.add(slot.id);
        slot.raw = slot.itemCount === undefined ? undefined : [];
      }
      items.set(name, empty);
      emptyMembers.push(append(prior.path, name));
      newMemberRoots.add(member.id);
    }
    if (!isArray(prior.slot.raw)) prior.slot.raw = [];
    prior.slot.itemCount = Math.max(prior.slot.itemCount ?? 0, length);
  }
  if (emptyMembers.length === 0) return;

  const draftFields = listFields(root.template, draft);
  const { projection, error } = solve(
    draftFields,
    {
      previous: indexReadings(before.committed),
      context: before.context,
      keys: new Map(),
      whole: new Set(),
      shuffle: (items) => [...items],
      automatic: 'off',
      departureObservation: {
        output: before.committed.get('')?.output,
        emptySlots,
        emptyMembers,
      },
    },
    { loopBudget: new Map(), tupleEvaluations: new Map() },
  );
  if (error) throw new OutsideReferenceError('new departure member admission');
  const members = draftFields.filter(({ slot }) => emptySlots.has(slot.id));
  const membersById = new Map(members.map((field) => [field.slot.id, field]));
  const departureSettings = readDepartureSettings(members, projection);
  const emptyCommit: State | undefined = departureSettings && {
    ...before,
    departureSettings,
    committed: new Map([
      ...before.committed,
      ...members.flatMap(({ path, slot }) => {
        const reading = projection.bySlot.get(slot.id);
        return reading ? [[path, reading] as const] : [];
      }),
    ]),
    committedCallbacks: {
      context: before.context,
      schemas: new Map([
        ...(before.committedCallbacks?.schemas ?? []),
        ...readCommittedCallbacks(members, projection, before.context).schemas,
      ]),
    },
  };

  const covered = new Set<Slot>();
  for (const field of listFields(root.template, root.slot)) {
    const { slot, parent, template, itemIndex, name } = field;
    const empty = membersById.get(slot.id);
    if (!empty) continue;
    if (
      parent &&
      (covered.has(parent.slot) ||
        (itemIndex !== undefined && arraySlots(parent.slot).get(name) !== slot))
    ) {
      covered.add(slot);
      continue;
    }
    const reading = projection.bySlot.get(slot.id);
    // decisions.md: “The length of an array is the array's”. An active
    // empty field uses its own departure setting before its supplied portion.
    let action: ReturnType<typeof ownDeparture> = { value: undefined };
    if (reading?.isLive) {
      if (reading.strategy === 'terminal') covered.add(slot);
      // The new membership takes its supplied portion. Only fields inside it
      // follow their own departure setting, as in the string-items witness.
      if (newMemberRoots.has(slot.id)) continue;
      action =
        emptyCommit &&
        ownDeparture(emptyCommit, empty, undefined, recordFailure);
      if (action === undefined) continue;
    } else covered.add(slot);
    writeSource(
      slot,
      template,
      { path: '', value: action?.value },
      {
        before: new Map(),
        allocate,
        lineage: new Map(),
      },
    );
  }
}
