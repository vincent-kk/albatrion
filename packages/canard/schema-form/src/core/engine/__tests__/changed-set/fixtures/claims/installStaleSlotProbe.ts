// Installed by Vitest before the engine loads (a test imports it through vi.hoisted); the mock wraps
// the product close's asked set, reads its input before it runs and returns its result unchanged.
import { vi } from 'vitest';

import type { AskedClose } from '../../../../settle/solve/utils/projection/candidate/rows/collectAsked';
import type { InstanceId } from '../../../../settle/types/address';
import { SlotBindings } from '../../../../settle/utils/sources/SlotBindings';
import { type AnswerPaths, type StaleAnswer, staleSlotProbe } from './staleSlotProbe';

/** A selected row as `CheckpointSlotBindings.__selected__` returns it. */
type Selected = { row: { reading?: { instance: InstanceId } } } | undefined;

/**
 * Classify how the preceding bindings answer one slot, by calling their own private steps.
 * @param bindings - The preceding view's slot lookup
 * @param slot - The slot asked
 * @param held - The preceding view's readings
 * @returns The path the answer takes
 */
function readAnswerPath(
  bindings: AskedClose['previousSlots'],
  slot: string,
  held: NonNullable<AskedClose['held']>,
): keyof AnswerPaths {
  const select: ((slot: string) => Selected) | undefined = Reflect.get(bindings ?? {}, '__selected__');
  const heads: { get(slot: string): number | undefined } | undefined = Reflect.get(bindings ?? {}, '__slots__');
  if (!(bindings instanceof SlotBindings) || !select || !heads) return 'other';
  if (SlotBindings.prototype.get.call(bindings, slot) !== undefined) return 'provisional';
  const reading = select.call(bindings, slot)?.row.reading;
  if (reading) return reading === held.get(reading.instance) ? 'rowHeldReading' : 'rowOtherReading';
  return heads.get(slot) === undefined ? 'noHead' : 'headUnpublished';
}

/**
 * Every stale answer the preceding bindings give over the slots of the held readings, of the
 * reached occurrences and of the input sources: the lifetime answered is live in the opened
 * directory and held, and its held reading's slot is another one.
 * @param close - The close's input, before the close runs
 * @param inputSlots - Slots of the Solve's input sources
 * @returns The stale answers, one per slot, the answers naming a held lifetime live in the opened
 * directory, and the path every slot's answer took
 */
function readStaleAnswers(
  close: AskedClose,
  inputSlots: readonly string[],
): { stale: StaleAnswer[]; answered: number; paths: AnswerPaths } {
  const { held, previousSlots, opened } = close;
  const paths: AnswerPaths = { provisional: 0, rowHeldReading: 0, rowOtherReading: 0, noHead: 0, headUnpublished: 0, other: 0 };
  if (!held || !previousSlots) return { stale: [], answered: 0, paths };
  const reachedSlots = new Set(close.reached.map(({ slot }) => slot));
  const slots = new Set<string>([...reachedSlots, ...inputSlots]);
  for (const reading of held.values()) if (reading.slot !== undefined) slots.add(reading.slot);
  const stale: StaleAnswer[] = [];
  let answered = 0;
  for (const slot of slots) {
    paths[readAnswerPath(previousSlots, slot, held)]++;
    const instance = previousSlots.get(slot);
    if (instance === undefined || opened?.live.read(instance) === undefined) continue;
    const reading = held.get(instance);
    if (!reading) continue;
    answered++;
    if (reading.slot === slot) continue;
    stale.push({
      slot,
      instance,
      heldSlot: reading.slot,
      isReached: reachedSlots.has(slot),
      isPublished: close.isPublished(instance),
    });
  }
  return { stale, answered, paths };
}

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/collectAsked',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/candidate/rows/collectAsked')
      >();
    const collectAsked: typeof actual.collectAsked = (close) => {
      const closes = staleSlotProbe.closes;
      const answers = closes
        ? readStaleAnswers(close, staleSlotProbe.inputSlots ?? [])
        : { stale: [], answered: 0, paths: undefined };
      const asked = actual.collectAsked(close);
      if (closes) {
        const departed: InstanceId[] = [];
        for (const [instance, ordinal] of asked)
          if (ordinal !== undefined && !close.isPublished(instance)) departed.push(instance);
        closes.push({ hasHold: close.held !== undefined, ...answers, departed });
      }
      return asked;
    };
    return { ...actual, collectAsked };
  },
);
