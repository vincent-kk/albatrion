import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';

import type { State } from '../structures/state/types/state';
import { captureForm, listFormDifferences } from './fixtures/captureForm';
import {
  type OpenedForm,
  findOccurrence,
  findSlot,
  openCapturedForm,
} from './fixtures/openCapturedForm';

/** The row no field shows, which the form keeps as its list has it. */
const readOwnRow = ({ state }: OpenedForm): { heap: number[] } =>
  state.ownRows.find((value) => value !== undefined) as { heap: number[] };
/** Change a member the types keep the engine from replacing. */
const replace = (holder: object, members: object): void =>
  void Object.assign(holder, members);

/** What a form holds, how it is changed, and the line that names the change. */
type Fault = readonly [
  prepare: (form: OpenedForm) => void,
  leave: (form: OpenedForm) => void,
  line: string,
];
const NOTHING = (): void => {};

/** Something equal in the place of what the form held, or the same things in another order. */
const REPLACED: Readonly<Record<string, Fault>> = {
  'rules that threw, in another order': [
    ({ state }) => void state.pendingRules.add(1).add(2),
    ({ state }) => {
      state.pendingRules.delete(1);
      state.pendingRules.add(1);
    },
    'state.pending',
  ],
  'the cells of a watched position, in another order': [
    ({ state }) => void (state.watch[1] = new Map([[0, [3, 4]]])),
    ({ state }) => void state.watch[1]!.get(0)!.reverse(),
    'watch[1]',
  ],
  'an equal graph for the ranges of the real one': [
    ({ state }) => void state.freeRanges.set(state.graph, []),
    ({ state }) => {
      state.freeRanges.clear();
      state.freeRanges.set({ ...state.graph }, []);
    },
    'state.freeRanges',
  ],
  'an equal copy of a row without a field': [
    NOTHING,
    (form) => {
      const at = form.state.ownRows.indexOf(readOwnRow(form));
      form.state.ownRows[at] = { heap: [1] };
    },
    'is another object',
  ],
  'an equal copy of the loaded data': [
    NOTHING,
    ({ state }) => void (state.loadData = structuredClone(state.loadData)),
    'state.the object of loadData',
  ],
  'an equal context': [
    (form) => void (form.context = { scale: 1 }),
    (form) => void (form.context = { scale: 1 }),
    'engineState.context',
  ],
  'an equal published copy of a stored row': [
    (form) => void form.state.publishedCopies.set(readOwnRow(form), { heap: [1] }),
    (form) => void form.state.publishedCopies.set(readOwnRow(form), { heap: [1] }),
    'publishedCopies of',
  ],
  'a listing of undeclared keys of an equal source': [
    (form) => {
      const { stored, extrasSrc, template, local } = form.state;
      const at = findSlot(form, 'z');
      extrasSrc[at] = [stored[at], template[at]!.childByKey[local[at]!]!];
    },
    ({ state }) => {
      const at = state.extrasSrc.findIndex((pair) => pair !== undefined);
      const [source, declared] = state.extrasSrc[at]!;
      state.extrasSrc[at] = [structuredClone(source), declared];
    },
    'is of another object',
  ],
  'decisions that are no longer the values of the state': [
    NOTHING,
    ({ state }) => replace(state, { decisions: state.solved.slice() }),
    'snapshot.decisions',
  ],
  'a journal of its own in the snapshot': [
    NOTHING,
    ({ state }) => replace(state.snapshot, { journalAt: [] }),
    'snapshot.journalAt',
  ],
  'a column of its own in the snapshot': [
    NOTHING,
    ({ state }) => replace(state.snapshot, { slot: state.slot.slice() }),
    'snapshot.slot',
  ],
  'a column of the state as one the snapshot keeps itself': [
    NOTHING,
    ({ state }) => replace(state.snapshot, { solved: state.solved }),
    'snapshot.solved',
  ],
  'the work of an input in the snapshot': [
    NOTHING,
    ({ state }) => replace(state.snapshot, { work: state.work }),
    'snapshot.work',
  ],
};

/** A change inside something the form still holds, or a member that is gone. */
const CHANGED: Readonly<Record<string, Fault>> = {
  'a source pair changed in place': [
    ({ sourcePairs }) => void sourcePairs.set(0, [1, 1, undefined]),
    ({ sourcePairs }) => replace(sourcePairs.get(0)!, [2]),
    'engineState.sourcePairs',
  ],
  'an assembled source changed in place': [
    ({ assembled }) => void assembled.set(0, [1]),
    ({ assembled }) => replace(assembled.get(0)!, [2]),
    'engineState.assembled',
  ],
  'a child place added to a set in place': [
    ({ childLayouts }) => void childLayouts.set(1, new Set()),
    ({ childLayouts }) => void childLayouts.get(1)!.add(2),
    'engineState.childLayouts',
  ],
  'a published copy changed in place': [
    (form) => void form.state.publishedCopies.set(readOwnRow(form), { heap: [1] }),
    (form) => {
      const copy = form.state.publishedCopies.get(readOwnRow(form));
      (copy as { heap: number[] }).heap[0] = 2;
    },
    'publishedCopies of',
  ],
  'null for the published copy of an object that has none': [
    (form) => void form.state.publishedCopies.delete(readOwnRow(form)),
    (form) => void form.state.publishedCopies.set(readOwnRow(form), null),
    'publishedCopies of',
  ],
  'a value in an object without a prototype': [
    (form) => {
      const bare = Object.assign(Object.create(null), { count: 1 });
      replace(form.state.stored[findSlot(form, 'z')] as object, { z: bare });
    },
    (form) => {
      const { z } = form.state.stored[findSlot(form, 'z')] as { z: object };
      replace(z, { count: 2 });
    },
    'stored[',
  ],
  'a selection plan where a column had a hole': [
    NOTHING,
    ({ state }) => {
      const hole = state.kind.findIndex((_, id) => !(id in state.selectionAt));
      if (hole < 0) throw new Error('no hole');
      state.selectionAt[hole] = [...state.graph.selections!.values()][0];
    },
    'selectionAt[',
  ],
  'another reader at an address': [
    ({ state }) => void (state.extReaders[1] = new Set([3])),
    ({ state }) => void state.extReaders[1]!.add(4),
    'extReaders[1]',
  ],
  'a watched position that is gone': [
    ({ state }) => void (state.watch[1] = new Map([[0, [3]], [1, [4]]])),
    ({ state }) => void state.watch[1]!.delete(0),
    'watch[1]',
  ],
  'one more watched position': [
    ({ state }) => void (state.watch[1] = new Map([[0, [3]]])),
    ({ state }) => void state.watch[1]!.set(1, [3]),
    'watch[1]',
  ],
  'another cell at a watched position': [
    ({ state }) => void (state.watch[1] = new Map([[0, [3]], [1, [4]]])),
    ({ state }) => void state.watch[1]!.set(1, [5]),
    'watch[1]',
  ],
  'the cells of two watched positions exchanged': [
    ({ state }) => void (state.watch[1] = new Map([[0, [3]], [1, [4]]])),
    ({ state }) => void state.watch[1]!.set(0, [4]).set(1, [3]),
    'watch[1]',
  ],
  'a list of the last input that is still too long': [
    NOTHING,
    ({ state }) => void state.work.overlongLists.add(987654),
    'record work.overlongLists',
  ],
  'no set for the lists that are too long': [
    NOTHING,
    ({ state }) => replace(state.work, { overlongLists: undefined }),
    'record work.overlongLists',
  ],
  'a queue the record does not know': [
    NOTHING,
    ({ state }) => replace(state.work, { forgotten: new Set() }),
    'record work.forgotten',
  ],
  'a member that is gone, although it was undefined': [
    NOTHING,
    ({ state }) => void delete (state as Partial<State>).ruleFailures,
    'state.a member',
  ],
};

const listLeft = ([prepare, leave]: Fault): string[] => {
  const form = openCapturedForm();
  prepare(form);
  const before = captureForm(form);
  leave(form);
  return listFormDifferences(form, before, isDeepStrictEqual);
};

describe('the check of an undone input', () => {
  it.each(Object.entries(REPLACED))('names %s', (_, fault) => {
    expect(listLeft(fault).join('\n')).toContain(fault[2]);
  });

  it.each(Object.entries(CHANGED))('names %s', (_, fault) => {
    expect(listLeft(fault).join('\n')).toContain(fault[2]);
  });

  /** An undone removal registers the reader again behind the others (step 05, `CARRIED-OVER.md`). */
  it('passes over the order of the readers of an address', () => {
    const readers = new Set([3, 4]);
    const reorder: Fault = [
      ({ state }) => void (state.extReaders[1] = readers),
      () => {
        readers.delete(3);
        readers.add(3);
      },
      '',
    ];
    expect(listLeft(reorder)).toEqual([]);
  });

  /** The engine visits them from the first on (`notifyItems.test.ts`), so the order they came in tells nothing. */
  it('compares the watched positions of a list in the order of their visit', () => {
    const reorder: Fault = [
      ({ state }) => void (state.watch[1] = new Map([[0, [3, 4]], [-1, [5]]])),
      ({ state }) => {
        const cells = state.watch[1]!.get(0)!;
        state.watch[1]!.delete(0);
        state.watch[1]!.set(0, cells);
      },
      '',
    ];
    expect(listLeft(reorder)).toEqual([]);
  });

  it('counts nothing on the counters of a script', () => {
    const form = openCapturedForm();
    const instrument = {
      producedChanges: 0,
      injected: 0,
      throws: 0,
      extrasSeen: 0,
      quietChanges: 0,
    };
    replace(form.state, { instrument });
    replace(form.state.snapshot, { instrument });
    const at = findOccurrence(form, (id) => id === findSlot(form, 'z'));
    const { stored, extrasSrc, template, local } = form.state;
    extrasSrc[at] = [stored[at], template[at]!.childByKey[local[at]!]!];
    form.state.extrasList[at] = [['z', { count: 1 }]];
    const before = captureForm(form);
    expect(listFormDifferences(form, before, isDeepStrictEqual)).toEqual([]);
    expect(instrument.extrasSeen).toBe(0);
  });
});
