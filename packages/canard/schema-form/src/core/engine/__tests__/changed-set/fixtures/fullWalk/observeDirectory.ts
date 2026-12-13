import { layoutDrafts } from '../../../../settle/solve/utils/view/layoutDrafts';
import { CheckpointReadings } from '../../../../settle/solve/utils/view/CheckpointReadings';
import type { ViewCall } from './fullWalkProbe';

/** What the row directory and the journal show for one Solve with a held view. */
export interface DirectoryFacts {
  /** Held live lifetimes whose row, when the view starts, is withdrawn or holds no reading, each with whether `computed` names it. */
  readonly dropped: string[];
  /** Held live lifetimes absent from the new view, each with whether `journal.departed` names it. */
  readonly departed: string[];
}

/**
 * Read, when the view starts, the rows of the held view's live lifetimes in the draft directory.
 * @param call - A view call, before the product walk
 * @returns One line per lifetime whose row is withdrawn, holds no reading, or holds another lifetime
 */
export function readDroppedRows(call: ViewCall): string[] {
  const previous = call.input.canonicalBindings?.previous?.fields;
  const draft = layoutDrafts.get(call.solution)?.rows;
  if (!(previous instanceof CheckpointReadings) || !draft) return [];
  const rows: { read(address: number): { reading?: { instance: number } } | undefined } =
    Reflect.get(draft, '__rows__');
  const { live } = previous.checkpoint;
  const computed = call.journal?.computed;
  const lines: string[] = [];
  for (const [instance, reading] of previous) {
    const address = live.read(instance);
    if (address === undefined) continue;
    const row = rows.read(address);
    const state = !row ? 'withdrawn' : !row.reading ? 'no reading' : row.reading.instance !== instance ? 'other lifetime' : undefined;
    if (!state) continue;
    const pointer = reading.context.dataPath;
    lines.push(`${pointer} ${state}, computed ${computed?.has(pointer) === true}`);
  }
  return lines;
}

/**
 * Read, after the product walk, the held live lifetimes that departed and whether the journal names them.
 * @param call - A view call after the product walk
 * @returns One line per departed lifetime
 */
export function readDepartures(call: ViewCall): string[] {
  const previous = call.input.canonicalBindings?.previous?.fields;
  const fields = call.product?.view.fields;
  if (!previous || !fields) return [];
  const lines: string[] = [];
  for (const [instance, reading] of previous)
    if (!fields.has(instance))
      lines.push(`${reading.context.dataPath} departed, named ${call.journal?.departed.has(reading.context.dataPath) === true}`);
  return lines;
}
