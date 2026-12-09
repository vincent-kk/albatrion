import { readHandlerContext } from '../../../../settle/utils/readings/readHandlerContext';

import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot } from '../corpus/types';
import { requireAt } from '../corpus/writeAt';
import { readCommittedSolveInput } from '../fixedPoint/observeFixedPoint';
import { readPointer } from '../journal/observeJournal';
import { engineProbe } from '../probe/engineProbe';
import { watchSettlement } from './watchSettlement';

/** Lets publication and validation queued by an operation finish. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Write one address and let the operation settle. */
const write = async (root: CorpusRoot, path: string, value: unknown) => {
  requireAt(root, path).setValue(value);
  await tick();
};

/** Child names of a node, or a note when it is not mounted. */
const childNames = (root: CorpusRoot, path: string) => {
  const node = path === '' ? root : root.find(path);
  return node
    ? (node.children ?? []).map(({ name }) => String(name))
    : 'not mounted';
};

/** Public value of a node, or a note when it is not mounted. */
const valueAt = (root: CorpusRoot, path: string) => {
  const node = path === '' ? root : root.find(path);
  return node ? node.value : 'not mounted';
};

/** Number of virtual groups in reviewer scene 8. */
const GROUPS = 8;

/** Number of derived readers in reviewer scene 9. */
const READERS = 8;

/**
 * The ten runnable scenes of the reviewer's section 7 (items 1 and 2 are its section 6 scenes).
 * Each returns the trunk values its claim names, or the trunk fact a claim about a future design
 * depends on.
 */
export const reviewerScenes: Record<
  string,
  () => Promise<Record<string, unknown>>
> = {
  '7.1 departure inactiveValue reads context.rootValue (section 6 item 2)':
    () =>
      watchSettlement(async (watch) => {
        const root = mountForm(
          {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              b: { type: 'number' },
              a: {
                type: 'string',
                controls: {
                  active: '../on',
                  inactiveValue: (
                    _value: unknown,
                    context: { rootValue: { b: number } },
                  ) => String(context.rootValue.b),
                },
              },
            },
          },
          { on: true, b: 1, a: 'x' },
        );
        await tick();
        await write(root, '/b', 2);
        const committedA = watch.committed('/a');
        const rootValueB = (
          committedA &&
          (readHandlerContext(watch.state().baseline, committedA.instance)
            .rootValue as { b?: unknown })
        )?.b;
        const unrelatedSolve = watch.solves.at(-1)!;
        await write(root, '/on', false);
        const valueAfterDeparture = valueAt(root, '');
        await write(root, '/on', true);
        return {
          committedAContextRootValueBAfterB2: rootValueB,
          aRecordedInTheSolveOfB2: unrelatedSolve.computed.has('/a'),
          rootValueAfterOnFalse: valueAfterDeparture,
          aValueAfterOnTrue: valueAt(root, '/a'),
        };
      }),
  '7.2 terminalSource of a closed branch (section 6 item 1)': () =>
    watchSettlement(async (watch) => {
      const root = mountForm(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            c: {
              type: 'object',
              properties: { k: { type: 'string' } },
              allOf: [
                { controls: { active: '../on' }, options: { terminal: true } },
              ],
            },
            other: { type: 'string' },
          },
        },
        { on: false, c: { k: 'a' }, other: 'x' },
      );
      await tick();
      const fresh = () => {
        const result = engineProbe.actualSolve!(
          readCommittedSolveInput(watch.state()),
        );
        if (result.kind !== 'solved') return result.kind;
        const reading = [...result.view.fields.values()].find(
          (field) => readPointer(field) === '/c',
        );
        return reading?.terminalSource ?? 'absent';
      };
      await write(root, '/on', true);
      const afterClose = {
        committed: watch.committed('/c')?.terminalSource ?? 'absent',
        fresh: fresh(),
      };
      await write(root, '/other', 'y');
      const afterUnrelated = {
        committed: watch.committed('/c')?.terminalSource ?? 'absent',
        fresh: fresh(),
      };
      return { afterClose, afterUnrelated, rootValue: valueAt(root, '') };
    }),
  '7.3 empty array item after type narrowing': () =>
    watchSettlement(async (watch) => {
      const root = mountForm(
        {
          type: 'object',
          properties: {
            narrow: { type: 'boolean' },
            arr: {
              type: 'array',
              items: {
                type: ['string', 'null'],
                allOf: [
                  { controls: { active: '../../narrow' }, type: 'string' },
                ],
              },
            },
          },
        },
        { narrow: false, arr: [null] },
      );
      await tick();
      const itemSource = () => {
        const source = [...watch.state().sources.values()].find(
          ({ path }) => path.length === 2 && path[0] === 'arr' && path[1] === 0,
        );
        return source
          ? { hasValue: 'value' in source, value: source.value }
          : 'no slot';
      };
      const beforeNarrow = itemSource();
      await write(root, '/narrow', true);
      return {
        itemSourceAfterLoad: beforeNarrow,
        itemSourceAfterNarrow: itemSource(),
        itemTypesAfterNarrow: watch.committed('/arr/0')?.types ?? 'not live',
        arrValueAfterNarrow: valueAt(root, '/arr'),
      };
    }),
  "7.4 child order of properties b, '10', '2'": () =>
    watchSettlement(async (watch) => {
      const root = mountForm(
        {
          type: 'object',
          properties: {
            b: { type: 'string' },
            '10': { type: 'string' },
            '2': { type: 'string' },
          },
        },
        { b: 'x', '10': 'y', '2': 'z' },
      );
      await tick();
      const ranks = ['/b', '/10', '/2'].map((pointer) => [
        pointer,
        watch.committed(pointer)?.rank,
      ]);
      const solved = watch.solves.at(-1)!;
      return {
        authoredKeyOrder: Object.keys({ b: 0, '10': 0, '2': 0 }),
        children: childNames(root, ''),
        ranks,
        viewFieldOrder:
          solved.result.kind === 'solved'
            ? [...solved.result.view.fields.values()].map(readPointer)
            : solved.result.kind,
      };
    }),
  '7.5 virtual group children change while its tuple does not': () =>
    watchSettlement(async (watch) => {
      const root = mountForm(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            a: { type: 'string', controls: { active: '../on' } },
            b: { type: 'string' },
          },
          options: { virtual: { pair: { fields: ['a', 'b'] } } },
        },
        { on: false, b: 'y' },
      );
      await tick();
      const before = {
        value: valueAt(root, '/pair'),
        children: childNames(root, '/pair'),
      };
      const committedBefore = watch.committed('/pair')?.value;
      await write(root, '/on', true);
      const solve = watch.solves.at(-1)!;
      return {
        before,
        after: {
          value: valueAt(root, '/pair'),
          children: childNames(root, '/pair'),
        },
        pairReadingValueIdentical: Object.is(
          committedBefore,
          watch.committed('/pair')?.value,
        ),
        pairRecordedInTheSolve: solve.computed.has('/pair'),
      };
    }),
  '7.6 departing list with an item child inactive before departure': () =>
    watchSettlement(async () => {
      const root = mountForm(
        {
          type: 'object',
          properties: {
            outer: { type: 'boolean' },
            inner: { type: 'boolean' },
            list: {
              type: 'array',
              controls: { active: '../outer', unsetOnInactive: true },
              items: {
                type: 'object',
                properties: {
                  a: { type: 'string' },
                  b: { type: 'string', controls: { active: '../../../inner' } },
                },
              },
            },
          },
        },
        { outer: true, inner: true, list: [{ a: '1', b: '2' }] },
      );
      await tick();
      const values: unknown[] = [];
      for (const [path, value] of [
        ['/inner', false],
        ['/outer', false],
        ['/outer', true],
        ['/inner', true],
      ] as const) {
        await write(root, path, value);
        values.push({ write: `${path} <- ${value}`, root: valueAt(root, '') });
      }
      return { values, listItemB: valueAt(root, '/list/0/b') };
    }),
  '7.7 derived inside an opening scope': () =>
    watchSettlement(async () => {
      const root = mountForm(
        {
          type: 'object',
          properties: {
            open: { type: 'boolean' },
            box: {
              type: 'object',
              allOf: [
                {
                  controls: { active: '!../open' },
                  options: { terminal: true },
                },
              ],
              properties: {
                a: { type: 'string', default: 'd' },
                b: {
                  type: 'string',
                  controls: { derived: '../a' },
                  default: 'init',
                },
              },
            },
          },
        },
        { open: false, box: {} },
      );
      await tick();
      const afterLoad = valueAt(root, '');
      await write(root, '/open', true);
      return {
        afterLoad,
        afterOpen: valueAt(root, ''),
        b: valueAt(root, '/box/b'),
      };
    }),
  '7.8 eight virtual groups after an unrelated write': () =>
    watchSettlement(async (watch) => {
      const virtual = Object.fromEntries(
        Array.from({ length: GROUPS }, (_, index) => [
          `g${index}`,
          { fields: ['a', 'b'] },
        ]),
      );
      const root = mountForm(
        {
          type: 'object',
          properties: {
            other: { type: 'string' },
            a: { type: 'string' },
            b: { type: 'string' },
          },
          options: { virtual },
        },
        { other: 'x', a: '1', b: '2' },
      );
      await tick();
      await write(root, '/other', 'y');
      const { input, result, computed } = watch.solves.at(-1)!;
      const previous = input.canonicalBindings!.previous!;
      if (result.kind !== 'solved') return { solve: result.kind };
      const groups = [...result.view.fields.values()].filter((reading) =>
        /^\/g\d+$/.test(readPointer(reading)),
      );
      return {
        groups: groups.length,
        groupValuesNotIdentical: groups.filter(
          (reading) =>
            !Object.is(
              previous.fields.get(reading.instance)?.value,
              reading.value,
            ),
        ).length,
        groupsRecorded: groups.filter((reading) =>
          computed.has(readPointer(reading)),
        ).length,
        recorded: [...computed].sort(),
      };
    }),
  '7.9 derived object rebuilt with the same content': () =>
    watchSettlement(async (watch) => {
      const readers = Object.fromEntries(
        Array.from({ length: READERS }, (_, index) => [
          `r${index}`,
          { type: 'number', controls: { derived: '../d/k + 1' } },
        ]),
      );
      const root = mountForm(
        {
          type: 'object',
          properties: {
            t: { type: 'number' },
            d: {
              type: 'object',
              options: { terminal: true },
              controls: { derived: '../t > 0 ? ({ k: 1 }) : ({ k: 0 })' },
            },
            ...readers,
          },
        },
        { t: 1 },
      );
      await tick();
      const before = watch.committed('/d')?.value;
      await write(root, '/t', 2);
      const { computed } = watch.solves.at(-1)!;
      return {
        dValueIdentical: Object.is(before, watch.committed('/d')?.value),
        dValue: watch.committed('/d')?.value,
        readersRecorded: Object.keys(readers).filter((name) =>
          computed.has(`/${name}`),
        ).length,
        rootValue: valueAt(root, ''),
      };
    }),
  '7.10 memory of a detached resetInteraction predicate': () =>
    watchSettlement(async (watch) => {
      const root = mountForm(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            a: {
              type: 'string',
              allOf: [
                { controls: { active: '../on', resetInteraction: 'true' } },
              ],
            },
          },
        },
        { on: true, a: 'x' },
      );
      await tick();
      const instance = watch.committed('/a')!.instance;
      const decisions = () => {
        const memory = watch.state().memory.get(instance);
        return memory ? memory.resetInteractionDecisions : 'no memory';
      };
      const afterLoad = decisions();
      await write(root, '/on', false);
      const afterDeparture = decisions();
      await write(root, '/on', true);
      const revived = watch.committed('/a')?.instance;
      return {
        afterLoad,
        afterDeparture,
        afterRevival: decisions(),
        revivedInstanceIsNew: revived !== instance,
      };
    }),
};
