import { layoutDrafts } from '../../../../settle/solve/utils/view/layoutDrafts';
import type { ViewCall } from '../fullWalk/fullWalkProbe';

/** Kind codes of the row encoding, written from its specification: three bits per kind, zero ends. */
const KIND_NAMES = ['end', 'null', 'boolean', 'integer', 'number', 'string', 'object', 'array'];
/** Low row-flag bits that precede the kind sequence. */
const KIND_SHIFT = 9;

/** What the load-list judge counts over the Solves of one family. */
export interface LoadListTally {
  /** Solves whose frozen or product view has `loadTypes`. */
  solvesWithLists: number;
  /** Pointers of the frozen `loadTypes` or of the reader, compared. */
  typePointers: number;
  /** Pointers of the frozen `loadStrategies` or of the reader, compared. */
  strategyPointers: number;
  /** Compared type entries whose reader value is the frozen entry's own array object. */
  sameObject: number;
  /** Compared type entries equal in content but another array object. */
  equalOtherObject: number;
  /** Occurrences before the start position whose pointer has no occurrence at or after it. */
  beforeStart: number;
  /** `<label> <pointer> <list> frozen <value> reader <value>` for every unequal entry. */
  differences: string[];
  /** Not live entries read by pointer, by whether the field's own row address agrees. */
  addresses: Record<string, number>;
  /** Pointers with more than one entry candidate, by `<live> live <not live> not live`. */
  candidates: Record<string, number>;
  /** For those pointers: `<pattern> -> frozen holds <candidate>, product holds <candidate>`. */
  holders: Record<string, number>;
}

/** A fresh tally. */
export const createTally = (): LoadListTally => ({
  solvesWithLists: 0,
  typePointers: 0,
  strategyPointers: 0,
  sameObject: 0,
  equalOtherObject: 0,
  beforeStart: 0,
  differences: [],
  addresses: {},
  candidates: {},
  holders: {},
});

interface Occurrence {
  readonly field: object;
  readonly pointer: string;
  readonly rank: readonly number[];
  readonly isLive: boolean;
  readonly isVirtual: boolean;
  readonly types: unknown;
}

/**
 * Decode the kind sequence a row's flags carry.
 * @param flags - The row's flags
 * @returns The kinds in selection order
 */
export function decodeRowTypes(flags: number): string[] {
  const kinds: string[] = [];
  for (let sequence = flags >>> KIND_SHIFT; sequence > 0; sequence >>>= 3)
    kinds.unshift(KIND_NAMES[sequence & 7]);
  return kinds;
}

/** Order two ranks: a prefix precedes its extensions. */
function compareRanks(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < Math.min(left.length, right.length); index++)
    if (left[index] !== right[index]) return left[index] - right[index];
  return left.length - right.length;
}

/**
 * List the projected occurrences in preorder. Children are read only below an occurrence the frozen
 * walk descended from (live, or with a lifetime after it), so no lazy child list is read first here.
 */
function listOccurrences(call: ViewCall): Occurrence[] {
  const root: object = call.solution.root;
  const bindings = call.frozen?.instancesBySlot;
  const occurrences: Occurrence[] = [];
  const pending = [root];
  while (pending.length > 0) {
    const field = Object(pending.pop());
    const template = Object(Reflect.get(field, 'template'));
    occurrences.push({
      field,
      pointer: String(Reflect.get(field, 'pointer')),
      rank: Reflect.get(field, 'rank'),
      isLive: Reflect.get(field, 'isLive') === true,
      isVirtual: Reflect.get(template, 'kind') === 'virtual',
      types: Reflect.get(field, 'types'),
    });
    const source = Object(Reflect.get(field, 'source'));
    const isDescended = Reflect.get(field, 'isLive') === true ||
      Reflect.get(source, 'instance') !== undefined ||
      bindings?.get(String(Reflect.get(source, 'slot'))) !== undefined;
    const children: unknown = isDescended ? Reflect.get(field, 'children') : undefined;
    if (Array.isArray(children))
      for (let index = children.length - 1; index >= 0; index--) pending.push(children[index]);
  }
  return occurrences;
}

const show = (value: unknown) => (value === undefined ? 'absent' : JSON.stringify(value));

/**
 * Compare, for one Solve, the frozen walk's load lists with a reader that computes each entry from
 * results alone: a live reading at the pointer (its types, its strategy), else the first not live
 * occurrence's row (types decoded from the row flags, strategy the row source's last strategy),
 * else absent; nothing before the start position and nothing virtual. The row is the one the
 * projection indexes at the pointer (`CheckpointRows.__pointers__`: the live occurrence's, else the
 * first recorded).
 * @param call - One view call with both walks
 * @param label - `<family> <scene> <step> solve <n>`
 * @param tally - Receives the counts and differences
 */
export function judgeLoadLists(call: ViewCall, label: string, tally: LoadListTally): void {
  const frozen = call.frozen?.view;
  const product = call.product?.view;
  if (!frozen || !product) return;
  if (!frozen.loadTypes && !product.loadTypes) return;
  tally.solvesWithLists++;
  if (!frozen.loadTypes || !product.loadTypes) {
    tally.differences.push(`${label} presence frozen ${!!frozen.loadTypes} product ${!!product.loadTypes}`);
    return;
  }
  const occurrences = listOccurrences(call);
  const start = call.input.load
    ? occurrences[0]
    : occurrences.find(({ field }) =>
        Reflect.get(field, 'opening') !== undefined ||
        (Reflect.get(field, 'isLive') === true && Reflect.get(field, 'openingLoad') !== undefined));
  if (!start) {
    tally.differences.push(`${label} no start position`);
    return;
  }
  const isFromStart = (rank: readonly number[]) => compareRanks(rank, start.rank) >= 0;
  const liveReadings = new Map<string, { types: unknown; strategy: unknown }[]>();
  for (const reading of product.fields.values()) {
    const template = reading.selectedTemplate ?? call.input.blueprint.nodes[reading.template];
    if (template?.kind === 'virtual' || !isFromStart(reading.rank)) continue;
    const list = liveReadings.get(reading.context.dataPath) ?? [];
    list.push({ types: reading.types, strategy: reading.strategy });
    liveReadings.set(reading.context.dataPath, list);
  }
  const rows = layoutDrafts.get(call.solution)?.rows;
  const projected: WeakMap<object, number> | undefined = rows && Reflect.get(rows, '__projected__');
  const pointers: Map<string, number> | undefined = rows && Reflect.get(rows, '__pointers__');
  const counted = new Map<string, Occurrence[]>();
  for (const occurrence of occurrences)
    if (!occurrence.isVirtual && isFromStart(occurrence.rank)) {
      const list = counted.get(occurrence.pointer) ?? [];
      list.push(occurrence);
      counted.set(occurrence.pointer, list);
    }
  const reader = new Map<string, { types: unknown; strategy: unknown }>();
  for (const [pointer, list] of counted) {
    const live = liveReadings.get(pointer);
    if (live) {
      if (live.length > 1) tally.differences.push(`${label} ${pointer} ${live.length} live readings`);
      reader.set(pointer, live[live.length - 1]);
      continue;
    }
    const notLive = list.find(({ isLive }) => !isLive);
    if (!notLive) {
      tally.differences.push(`${label} ${pointer} live occurrence without a published reading`);
      continue;
    }
    // A reader by pointer reads the row the projection indexed at the pointer; the field's own
    // address is compared with it, and on a load it is often absent (another field object).
    const address = pointers?.get(pointer);
    const fieldAddress = projected?.get(notLive.field);
    const addressKey = fieldAddress === undefined ? 'field address absent'
      : fieldAddress === address ? 'field address equal' : 'field address differs';
    tally.addresses[addressKey] = (tally.addresses[addressKey] ?? 0) + 1;
    const row = address === undefined ? undefined : rows?.readRow(address);
    if (!row) {
      tally.differences.push(`${label} ${pointer} not live occurrence without a row at its pointer`);
      continue;
    }
    reader.set(pointer, { types: decodeRowTypes(row.flags), strategy: row.source?.lastStrategy });
  }
  for (const pointer of new Set([...frozen.loadTypes.keys(), ...reader.keys()])) {
    tally.typePointers++;
    const expected = frozen.loadTypes.get(pointer);
    const actual = reader.get(pointer)?.types;
    if (JSON.stringify(expected) !== JSON.stringify(actual))
      tally.differences.push(`${label} ${pointer} loadTypes frozen ${show(expected)} reader ${show(actual)}`);
    else if (expected === actual) tally.sameObject++;
    else tally.equalOtherObject++;
  }
  const strategyPointers = new Set(frozen.loadStrategies?.keys());
  for (const [pointer, { strategy }] of reader) if (strategy !== undefined) strategyPointers.add(pointer);
  for (const pointer of strategyPointers) {
    tally.strategyPointers++;
    const expected = frozen.loadStrategies?.get(pointer);
    const actual = reader.get(pointer)?.strategy;
    if (expected !== actual)
      tally.differences.push(`${label} ${pointer} loadStrategies frozen ${show(expected)} reader ${show(actual)}`);
  }
  for (const occurrence of occurrences)
    if (!isFromStart(occurrence.rank) && !counted.has(occurrence.pointer)) {
      tally.beforeStart++;
      if (frozen.loadTypes.has(occurrence.pointer) || product.loadTypes.has(occurrence.pointer))
        tally.differences.push(`${label} ${occurrence.pointer} before the start is present`);
    }
  for (const [pointer, list] of counted) {
    if (list.length < 2) continue;
    const live = list.filter(({ isLive }) => isLive).length;
    const pattern = `${live} live ${list.length - live} not live`;
    tally.candidates[pattern] = (tally.candidates[pattern] ?? 0) + 1;
    const holderOf = (value: unknown) => {
      const index = list.findIndex(({ types }) => types === value);
      if (index < 0) return value === undefined ? 'absent' : 'no candidate object';
      const occurrence = list[index];
      const kind = occurrence.isLive ? 'live' : 'not live';
      const ordinal = list.filter(({ isLive }, at) => isLive === occurrence.isLive && at <= index).length;
      return `${kind} #${ordinal}`;
    };
    const key = `${pattern} -> frozen holds ${holderOf(frozen.loadTypes.get(pointer))}, product holds ${holderOf(product.loadTypes.get(pointer))}`;
    tally.holders[key] = (tally.holders[key] ?? 0) + 1;
  }
}

/**
 * Describe the opening facts of one Solve: occurrences carrying an opening or an opening load, and
 * both walks' load protection and load lists.
 * @param call - One view call with both walks
 * @returns One line per fact
 */
export function readOpeningFacts(call: ViewCall): string[] {
  const lines: string[] = [];
  for (const occurrence of listOccurrences(call)) {
    const { field } = occurrence;
    const opening = Reflect.get(field, 'opening') !== undefined;
    const openingLoad = Reflect.get(field, 'openingLoad') !== undefined;
    if (opening || openingLoad)
      lines.push(`${occurrence.pointer} live ${occurrence.isLive} opening ${opening} openingLoad ${openingLoad}`);
  }
  const frozen = call.frozen?.view;
  const product = call.product?.view;
  for (const [name, view] of [['frozen', frozen], ['product', product]] as const) {
    lines.push(`${name} loadProtection ${show(view?.loadProtection)}`);
    lines.push(`${name} loadTypes ${view?.loadTypes ? [...view.loadTypes].map(([pointer, types]) => `${pointer}=${types.join('|')}`).join(' ') : 'absent'}`);
    lines.push(`${name} loadStrategies ${view?.loadStrategies ? [...view.loadStrategies].map(([pointer, strategy]) => `${pointer}=${strategy}`).join(' ') : 'absent'}`);
  }
  return lines;
}
