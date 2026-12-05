import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';

import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { SetValueOption } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { readReferenceInactiveSources } from '../../../__tests__/step-reference/readReferenceInactiveSources';
import { step } from '../../../__tests__/step-reference/step';
import type {
  Result,
  Schema,
  Settlement,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import routePins from './fixtures/ownSourceRoutePins.json';

type Mode = 'o' | 'a' | 'n';

interface Route {
  readonly name: string;
  readonly input?: Settlement;
  readonly settings?: Schema;
  readonly loadOnly?: true;
  readonly arrayOnly?: true;
  readonly reopens?: true;
}

const sources = [
  { name: 'absent', value: undefined, mode: 'n', rejectsIn: 'o' },
  { name: 'scalar', value: 4, mode: 'n', rejectsIn: 'o' },
  { name: 'object', value: { x: 2, old: 5 }, mode: 'o', rejectsIn: 'a' },
  { name: 'array', value: [1, 8], mode: 'a', rejectsIn: 'n' },
] satisfies readonly {
  name: string;
  value: unknown;
  mode: Mode;
  rejectsIn: Mode;
}[];

const replacements = [
  { name: 'object', value: { x: 7, replacement: 6 } },
  { name: 'array', value: [7, 9] },
  { name: 'scalar', value: 7 },
  { name: 'absence', value: undefined },
];

const routes: readonly Route[] = [
  ...replacements.map(({ name, value }) => ({
    name: 'whole ' + name,
    input: { path: '/p', value },
  })),
  {
    name: 'merge child',
    input: { path: '', value: { p: { x: 7 } }, merge: true },
  },
  { name: 'property write', input: { path: '/p/x', value: 7 } },
  { name: 'index write', input: { path: '/p/0', value: 7 } },
  { name: 'inject property', input: { path: '/writeProperty', value: 7 } },
  { name: 'inject index', input: { path: '/writeIndex', value: 7 } },
  ...replacements.slice(0, 3).map(
    ({ name, value }): Route => ({
      name: 'default ' + name,
      loadOnly: true,
      settings: { default: value },
    }),
  ),
  ...replacements.slice(0, 3).map(
    ({ name, value }): Route => ({
      name: 'departure ' + name,
      reopens: true,
      input: { path: '/open', value: false },
      settings: { controls: { inactiveValue: value } },
    }),
  ),
  {
    name: 'departure unset',
    reopens: true,
    input: { path: '/open', value: false },
    settings: { controls: { unsetOnInactive: true } },
  },
  {
    name: 'push',
    arrayOnly: true,
    input: { kind: 'push', path: '/p', value: 7 },
  },
  {
    name: 'tuple extra update',
    arrayOnly: true,
    input: { kind: 'updateItem', path: '/p', index: 1, value: 7 },
  },
];

function form(route: Route) {
  return {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      mode: { type: 'string' },
      writeProperty: {
        type: 'number',
        controls: {
          injectTo: (v: unknown) => (v === undefined ? {} : { '../p/x': v }),
        },
      },
      writeIndex: {
        type: 'number',
        controls: {
          injectTo: (v: unknown) => (v === undefined ? {} : { '../p/0': v }),
        },
      },
      p: {
        type: ['object', 'array', 'number'],
        ...(route.name === 'tuple extra update'
          ? {
              prefixItems: [
                { type: 'number', controls: { unsetOnInactive: false } },
              ],
            }
          : {
              properties: {
                x: { type: 'number', controls: { unsetOnInactive: false } },
              },
              items: { type: 'number', controls: { unsetOnInactive: false } },
            }),
        ...route.settings,
        controls: {
          ...(route.settings?.controls &&
          typeof route.settings.controls === 'object'
            ? route.settings.controls
            : {}),
          active: '../open',
        },
      },
    },
    allOf: (['o', 'a', 'n'] as const).map((mode) => ({
      controls: { active: './open && ./mode === ' + JSON.stringify(mode) },
      properties: {
        p: {
          type: mode === 'o' ? 'object' : mode === 'a' ? 'array' : 'number',
        },
      },
    })),
  } satisfies Schema;
}

function apply(
  root: FieldNode,
  input: Settlement,
  refused: string[],
): Settlement {
  if (!('kind' in input)) {
    const node = input.path === '' ? root : root.find(input.path);
    if (node?.isActive) {
      try {
        node.setValue(
          input.value,
          input.merge ? SetValueOption.Merge : undefined,
        );
      } catch (error) {
        if (
          !(error instanceof SchemaFormError) ||
          error.code !== FormErrorCode.InjectTargetMissing
        )
          throw error;
        refused.push(input.path);
      }
      return input;
    }
    const transport = input.path === '/p/x' ? '/writeProperty' : '/writeIndex';
    const writer = root.find(transport);
    if (!writer) throw Error('Missing ' + transport);
    try {
      writer.setValue(input.value);
    } catch (error) {
      if (
        !(error instanceof SchemaFormError) ||
        error.code !== FormErrorCode.InjectTargetMissing
      )
        throw error;
      refused.push(transport);
    }
    return { path: transport, value: input.value };
  }
  const node = root.find('/p');
  if (
    input.kind === 'push' &&
    node &&
    'push' in node &&
    typeof node.push === 'function'
  )
    node.push(input.value);
  else if (
    input.kind === 'updateItem' &&
    node &&
    'update' in node &&
    typeof node.update === 'function'
  )
    node.update(input.index, input.value);
  else throw Error('Missing array verb ' + input.kind);
  return input;
}

function observe(root: FieldNode, ref: Result, mode: Mode) {
  const node = root.find('/p');
  const stored = ref.state.sources.children.get('p');
  const field = ref.readings.get('/p');
  const isLive = field?.isLive === true;
  const raw = stored?.raw;
  const array = Array.isArray(raw) ? Object.values(raw) : [];
  const own =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : undefined;
  const engine = {
    source: node?.isActive ? node.source : undefined,
    misfit: node?.isActive ? node.isMisfit : undefined,
    value: node?.isActive ? node.value : undefined,
    inactive: Object.fromEntries(
      root.inactiveValues
        .filter(({ path }) => path === '/p' || path.startsWith('/p/'))
        .map(({ path, value }) => [path, value]),
    ),
    extras: node?.isActive ? node.extras : undefined,
    itemCount:
      node?.isActive && '__itemCount__' in node
        ? node.__itemCount__
        : undefined,
  };
  const reference = {
    source: isLive ? field?.keptSource : undefined,
    misfit: isLive ? field?.isMisfit === true : undefined,
    value: isLive ? field?.value : undefined,
    inactive: Object.fromEntries(
      [...readReferenceInactiveSources(ref.readings)].filter(
        ([path]) => path === '/p' || path.startsWith('/p/'),
      ),
    ),
    extras: !isLive
      ? undefined
      : mode === 'a'
        ? array.length > 0
          ? array
          : undefined
        : own && Object.keys(own).length > 0
          ? own
          : undefined,
    itemCount: !isLive
      ? undefined
      : mode === 'a'
        ? Math.max(stored?.itemCount ?? 0, stored?.retainedItemCount ?? 0)
        : 0,
  };
  const settlement = readFieldNodeRuntime(root).settlementState;
  const state =
    settlement && 'state' in settlement ? settlement.state : undefined;
  const engineSlot: unknown =
    state &&
    typeof state === 'object' &&
    'sources' in state &&
    state.sources instanceof Map
      ? state.sources.get('/"p"')
      : undefined;
  const ownStorage = {
    engine:
      engineSlot && typeof engineSlot === 'object'
        ? Object.fromEntries(
            ['rawContainer', 'value', 'object', 'array'].map((key) => [
              key,
              Reflect.get(engineSlot, key),
            ]),
          )
        : undefined,
    reference: {
      raw,
      itemCount: stored?.itemCount,
      objectSource: stored && Reflect.get(stored, 'objectSource'),
    },
  };
  return { engine, reference, ownStorage };
}

/** Quote absence and canonicalize property order when pinning an unchanged observation. */
function observationDigest(value: unknown): string {
  const serialized = JSON.stringify(value, (_, entry: unknown) =>
    entry === undefined
      ? { absent: true }
      : entry && typeof entry === 'object' && !Array.isArray(entry)
        ? Object.fromEntries(
            Object.entries(entry).sort(([left], [right]) =>
              left < right ? -1 : left > right ? 1 : 0,
            ),
          )
        : entry,
  );
  return createHash('sha256').update(serialized).digest('hex');
}

const pins = new Map<
  string,
  { readonly refused: readonly string[]; readonly pin?: string }
>(Object.entries(routePins));

it('compares the own source after each install route and after returning to either kind', () => {
  for (const source of sources) {
    for (const route of routes) {
      const schema = form(route);
      for (const selection of ['accepts', 'rejects']) {
        const mode = route.arrayOnly
          ? 'a'
          : selection === 'accepts'
            ? source.mode
            : source.rejectsIn;
        if (
          route.arrayOnly &&
          (source.mode === 'a') !== (selection === 'accepts')
        )
          continue;
        const data = {
          open: true,
          mode: route.loadOnly ? mode : source.mode,
          p: source.value,
        };
        const { root, reports, thrownErrors } = startSceneRun({ schema }, data);
        const refused: string[] = [];
        let reference = step(schema, undefined, { kind: 'load', value: data });
        expect(thrownErrors).toEqual([]);
        if (data.mode !== mode) {
          const input = { path: '/mode', value: mode };
          apply(root, input, refused);
          reference = step(schema, reference.state, input);
        }
        let routeFailures: Result['failures'];
        if (route.input) {
          const input = apply(root, route.input, refused);
          reference = step(schema, reference.state, input);
          routeFailures = reference.failures;
        }
        const readings = [observe(root, reference, mode)];
        for (const next of ['o', 'a'] as const) {
          for (const input of [
            { path: '/mode', value: next },
            ...(route.reopens && next === 'o'
              ? [{ path: '/open', value: true }]
              : []),
          ]) {
            apply(root, input, refused);
            reference = step(schema, reference.state, input);
          }
          readings.push(observe(root, reference, next));
        }
        const cell = route.name + ' / ' + source.name + ' / ' + selection;
        const pin = pins.get(cell);
        if (!pin) throw Error('Missing baseline cell ' + cell);
        expect.soft(refused, cell).toEqual(pin.refused);
        if (pin.refused.length) {
          const targetFailures = reports.filter(
            ({ code }) => code === FormErrorCode.InjectTargetMissing,
          );
          expect.soft(targetFailures, cell).toHaveLength(pin.refused.length);
          expect
            .soft(
              routeFailures?.map((failure) => ({
                code: 'code' in failure ? failure.code : undefined,
                path: failure.path,
              })),
              cell,
            )
            .toStrictEqual(
              targetFailures.map(({ code, path }) => ({ code, path })),
            );
        }
        if (pin.pin)
          expect
            .soft(
              observationDigest(
                readings.map(({ engine, reference }) => ({
                  engine,
                  reference,
                })),
              ),
              cell,
            )
            .toBe(pin.pin);
        for (const [
          index,
          { engine, reference, ownStorage },
        ] of readings.entries()) {
          const label = cell + ' at ' + index;
          expect.soft(engine, label).toEqual(reference);
          const stored = ownStorage.engine;
          if (stored && stored.rawContainer !== 'array')
            expect.soft(stored.array, label + ' engine array').toBeUndefined();
          if (stored && stored.rawContainer !== 'object')
            expect
              .soft(stored.object, label + ' engine object')
              .toBeUndefined();
          if (!Array.isArray(ownStorage.reference.raw))
            expect
              .soft(ownStorage.reference.itemCount, label + ' reference extent')
              .toBeUndefined();
          if (
            !ownStorage.reference.raw ||
            typeof ownStorage.reference.raw !== 'object' ||
            Array.isArray(ownStorage.reference.raw)
          )
            expect
              .soft(
                ownStorage.reference.objectSource,
                label + ' reference object',
              )
              .toBeUndefined();
        }
      }
    }
  }
});

it('keeps undeclared object keys when a headless named write runs in array mode', () => {
  const schema = form({ name: 'property write' });
  const data = { open: true, mode: 'o', p: { old: 5 } };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  operation(state, {
    kind: 'load',
    scope: 'mount',
    option: WriteOption.None,
    value: copyCallerInput(data, state.blueprint.root),
  });
  let reference = step(schema, undefined, { kind: 'load', value: data });
  for (const [path, pointer, value] of [
    [['mode'], '/mode', 'a'],
    [['p', 'x'], '/p/x', 7],
    [['mode'], '/mode', 'o'],
  ] as const) {
    const outcome = operation(state, {
      kind: 'write',
      write: callerWrite({ path }, copyCallerInput(value), WriteOption.None),
    });
    if (outcome.kind !== 'settled') throw Error('Expected a settled operation');
    reference = step(schema, reference.state, { path: pointer, value });
  }
  const reading = [...state.baseline.fields.values()].find(
    ({ context }) => context.dataPath === '/p',
  );
  expect(reading?.value).toStrictEqual({ x: 7, old: 5 });
  expect(reference.readings.get('/p')?.value).toStrictEqual(reading?.value);
});

it('retires dormant items when a replacement object closes into a terminal', () => {
  const e = form({ name: 'terminal close' });
  const schema: Schema = {
    ...e,
    properties: { ...e.properties, terminal: { type: 'boolean' } },
    allOf: [
      ...(e.allOf ?? []),
      {
        controls: { active: './terminal' },
        properties: { p: { type: 'object', options: { terminal: true } } },
      },
    ],
  };
  const root = startSceneRun(
    { schema },
    { open: true, mode: 'a', terminal: false, p: [1] },
  ).root;
  const refused: string[] = [];
  apply(root, { path: '/mode', value: 'o' }, refused);
  apply(root, { path: '/p', value: { x: 7 } }, refused);
  expect(root.inactiveValues).toContainEqual({ path: '/p/0', value: 1 });
  apply(root, { path: '/terminal', value: true }, refused);
  expect(root.inactiveValues).toEqual([]);
  expect(root.find('/p')?.source).toStrictEqual({ x: 7 });
  apply(root, { path: '/terminal', value: false }, refused);
  apply(root, { path: '/mode', value: 'a' }, refused);
  expect(root.find('/p/0')).toBeNull();
  expect(refused).toEqual([]);
});
