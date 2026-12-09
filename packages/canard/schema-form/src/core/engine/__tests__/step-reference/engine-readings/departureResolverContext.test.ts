import { describe, expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { setContext } from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

import { step } from '../step';

const contextKeys = [
  'context',
  'dataPath',
  'jsonSchema',
  'parentJSONSchema',
  'parentValue',
  'rootJSONSchema',
  'rootValue',
  'schemaPath',
];

const previousContext = { open: true, numeric: true, label: 'preceding' };
const nextContext = { open: false, numeric: false, label: 'current' };
const plain = { value: 'before' };

interface ResolverControls {
  active: string;
  inactiveValue?: typeof observeDeparture;
}

const cases = [
  {
    name: 'direct property',
    make: (controls: ResolverControls): JSONSchema => ({
      type: 'object',
      properties: { value: { type: 'string', controls } },
    }),
    dataPath: '/value',
    schemaPath: '#/properties/value',
    input: plain,
    parentValue: plain,
    value: 'before',
    type: 'string',
  },
  {
    name: 'property in an array item',
    make: (controls: ResolverControls): JSONSchema => ({
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: { value: { type: 'string', controls } },
          },
        },
      },
    }),
    dataPath: '/rows/1/value',
    schemaPath: '#/properties/rows/items/properties/value',
    input: { rows: [{ value: 'earlier' }, plain] },
    parentValue: plain,
    value: 'before',
    type: 'string',
  },
  {
    name: 'property supplied by a selected branch',
    make: (controls: ResolverControls): JSONSchema => ({
      type: 'object',
      allOf: [
        {
          controls: { active: '@.label === "unused"' },
          properties: {
            value: { type: 'number', minimum: 1, maximum: 10, controls },
          },
        },
        {
          controls: { active: '@.numeric === true' },
          properties: { value: { type: 'number', minimum: 3, controls } },
        },
      ],
    }),
    dataPath: '/value',
    schemaPath: '#/allOf/0/properties/value',
    input: { value: 8 },
    parentValue: { value: 8 },
    value: 8,
    type: 'number',
    minimum: 3,
  },
];

/** Read schema metadata even when an implementation omits a context member. */
function schemaKey(context: object, key: string, name = 'type'): unknown {
  const schema = Reflect.get(context, key);
  return typeof schema === 'object' && schema !== null
    ? Reflect.get(schema, name)
    : undefined;
}

/** Store the complete set of names and the selected metadata in a retained string. */
function observeDeparture(value: unknown, context: object): string {
  return JSON.stringify({
    value,
    keys: Object.keys(context).sort(),
    context: Reflect.get(context, 'context'),
    dataPath: Reflect.get(context, 'dataPath'),
    schemaPath: Reflect.get(context, 'schemaPath'),
    parentValue: Reflect.get(context, 'parentValue'),
    rootValue: Reflect.get(context, 'rootValue'),
    type: schemaKey(context, 'jsonSchema'),
    minimum: schemaKey(context, 'jsonSchema', 'minimum'),
    parentType: schemaKey(context, 'parentJSONSchema'),
    rootType: schemaKey(context, 'rootJSONSchema'),
    schemas: ['jsonSchema', 'parentJSONSchema', 'rootJSONSchema'].map((key) =>
      Reflect.get(context, key),
    ),
  });
}

describe.each([{ mode: 'inactiveValue' }, { mode: 'onInactive' }])(
  '$mode',
  ({ mode }) => {
    it.each(cases)('receives the previous commit of a $name', (scenario) => {
      const schema = scenario.make({
        active: '@.open === true',
        ...(mode === 'inactiveValue' && { inactiveValue: observeDeparture }),
      });
      const { root, reports, thrownErrors } = startSceneRun(
        { schema, context: previousContext },
        scenario.input,
      );
      const node = root.find(scenario.dataPath);
      if (!node) throw new Error('Expected live resolver field');
      if (mode === 'onInactive') node.onInactive(observeDeparture);
      setContext(root, nextContext);
      expect(root.find(scenario.dataPath)).toBeNull();
      expect(reports).toEqual([]);
      expect(thrownErrors).toEqual([]);
      const engine = root.inactiveValues.find(
        ({ path }) => path === scenario.dataPath,
      )?.value;
      expect(typeof engine).toBe('string');
      if (typeof engine !== 'string')
        throw new Error('Expected retained reading');
      expect(JSON.parse(engine)).toMatchObject({
        value: scenario.value,
        keys: contextKeys,
        context: previousContext,
        dataPath: scenario.dataPath,
        schemaPath: scenario.schemaPath,
        parentValue: scenario.parentValue,
        rootValue: scenario.input,
        type: scenario.type,
        ...(scenario.minimum === undefined
          ? {}
          : { minimum: scenario.minimum }),
        parentType: 'object',
        rootType: 'object',
      });

      const loaded = step(schema, undefined, {
        kind: 'load',
        value: scenario.input,
        context: previousContext,
      });
      const instance = loaded.readings.get(scenario.dataPath)?.instance;
      if (instance === undefined)
        throw new Error('Expected live reference field');
      const result = step(
        schema,
        loaded.state,
        { kind: 'context', value: nextContext },
        mode === 'onInactive'
          ? { inactiveResolvers: new Map([[instance, [observeDeparture]]]) }
          : undefined,
      );
      const reading = result.readings.get(scenario.dataPath);
      expect(reading?.isLive).toBe(false);
      const reference = reading?.keptSource;
      if (typeof reference !== 'string')
        throw new Error('Expected reference reading');
      expect(JSON.parse(reference)).toEqual(JSON.parse(engine));
    });
  },
);

it('evaluates resetInteraction with final form context through authored dependencies', () => {
  const observed: unknown[][] = [];
  const context = (phase: string) => ({
    note: (...inputs: unknown[]) => {
      observed.push([phase, ...inputs]);
      return phase === 'current';
    },
  });
  const previous = context('preceding');
  const current = context('current');
  const schema = {
    type: 'object',
    properties: {
      value: {
        type: 'string',
        controls: { resetInteraction: '@.note()' },
      },
    },
  } satisfies JSONSchema;
  const input = { value: 'held' };
  const { root, reports } = startSceneRun({ schema, context: previous }, input);
  setContext(root, current);
  expect(reports).toEqual([]);
  const engine = observed.splice(0);
  expect(engine).toEqual([['preceding'], ['current']]);
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: input,
    context: previous,
  });
  const settled = step(schema, loaded.state, {
    kind: 'context',
    value: current,
  });
  expect(observed).toEqual(engine);
  expect(settled.interactionResets).toEqual([
    loaded.readings.get('/value')?.instance,
  ]);
});
