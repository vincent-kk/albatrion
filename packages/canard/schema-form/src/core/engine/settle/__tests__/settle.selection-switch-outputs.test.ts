import { afterEach, describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import type { BlueprintSchema } from '../../blueprint';
import type { AuthoredSchema } from '../../types/jsonSchema';
import { ValidationMode } from '../../types/state';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { engineModes } from '../../utils/cache/engineModes';
import { dispatchMount, dispatchPush, dispatchSetValue } from '../../write';
import { settleFieldNodeMount } from '../entries';
import { createFixedBranchSchema } from './fixtures/createFixedBranchSchema';
import { createGatePredicateSchema } from './fixtures/createGatePredicateSchema';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';

/** Modes are test-owned; restore before another tree is analyzed. */
const modes = {
  wheel: engineModes.gateWheel,
  selection: engineModes.gateSelection,
};
afterEach(() => {
  engineModes.setMode('gateWheel', modes.wheel);
  engineModes.setMode('gateSelection', modes.selection);
});

/**
 * A root `type` switch between branches `a` and `b`, beside `pads` defaulted static siblings.
 * @param pads - Number of static siblings `pad_<index>`
 * @param branch - Properties of each branch, keyed by its own name
 * @param quote - Quote of the literal in the `active` expression
 * @returns The authored schema
 */
const typeSwitch = (
  pads: number,
  branch: (value: string, index: number) => Record<string, BlueprintSchema>,
  quote = '"',
): BlueprintSchema => ({
  type: 'object',
  properties: {
    type: { type: 'string', default: 'a' },
    ...Object.fromEntries(
      Array.from({ length: pads }, (_, index) => [
        `pad_${index}`,
        { type: 'number', default: index },
      ]),
    ),
  },
  oneOf: ['a', 'b'].map((value, index) => ({
    controls: { active: `./type === ${quote}${value}${quote}` },
    properties: branch(value, index),
  })),
});

// Sibling counts of 1,000 are reduced to 3 and the oneOf-80 form to five branches (its last branch kind_4 takes the
// place of kind_79); 80-branch gate predicate forms are reduced to three (tag_2 takes the place of tag_79).
describe('child selection switches publish the selected branch, checked against the reference', () => {
  it('keeps gate evaluation and revisits a child when its gate input changes', () => {
    const schema: BlueprintSchema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          value: {
            type: 'string',
            default: 'filled',
            controls: { active: '../show' },
          },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, [{ show: false }]);
      dispatchPush(root, { show: true });
      dispatchSetValue(
        getDispatchNode(root, '0', 'show'),
        true,
        WriteOption.Overwrite,
      );
      expect(root.__outputValue__).toEqual([
        { show: true, value: 'filled' },
        { show: true, value: 'filled' },
      ]);
    });
  });

  it.each(['active', 'if'] as const)(
    '%s reuses each pure occurrence input array and call object across writes',
    (kind) => {
      engineModes.setMode('gateSelection', 'off');
      engineModes.setMode('gateWheel', 'skip');
      const schema = createGatePredicateSchema(kind, 3);
      runOnStepReference(
        schema,
        () => {
          const { root } = createTestTree(schema, createTestValidator());
          settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
          for (const tag of ['tag_2', 'tag_0', 'tag_2'])
            writeSettlementFixture(
              root.__childrenByName__!.kind,
              tag,
              FieldNodeWriteKind.Input,
              WriteOption.Overwrite,
            );
          expect(root.__outputValue__).toEqual({
            kind: 'tag_2',
            payload_2_a: 'A',
            payload_2_b: 1,
            payload_2_c: true,
          });
        },
        { switches: { conditionProvider: ajvConditionProvider() } },
      );
    },
  );

  it('reads every dependency in order of an anyOf gate that also calls a context function', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'string' } },
      anyOf: [
        {
          controls: { active: "@.gate() && ./a === 'A' && ./b === 'B'" },
          properties: { payload: { type: 'string', default: 'P' } },
        },
      ],
    });
    root.runtime.context = { gate: () => true };
    settleFieldNodeMount(root, { a: 'A', b: 'B' }, WriteOption.Overwrite);
    expect(root.__outputValue__).toEqual({ a: 'A', b: 'B', payload: 'P' });
    writeSettlementFixture(
      root.__childrenByName__!.a,
      'other',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ a: 'other', b: 'B' });
  });

  it('a write whose gates sit on a nested host keeps no decision after the computation', () => {
    const properties: Record<string, AuthoredSchema> = {};
    for (let index = 0; index < 3; index++)
      properties['h' + index] = {
        type: 'object',
        properties: {
          s: { type: 'number' },
          g: {
            type: 'string',
            default: 'd',
            controls: { active: '../s === 1' },
          },
        },
      };
    const schema: AuthoredSchema = { type: 'object', properties };
    runOnStepReference(schema, () => {
      const root = nodeFromJSONSchema({
        jsonSchema: schema,
        defaultValue: {},
        validationMode: ValidationMode.None,
      });
      root.find('/h0/s')?.setValue(1);
      expect(Reflect.get(Object(root.value), 'h0')).toStrictEqual({
        s: 1,
        g: 'd',
      });
    });
  });

  it('SETTLE-045 reads a root sibling through the bound evaluation location', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        p: {
          type: 'object',
          properties: {
            child: { type: 'string', controls: { active: '#/flag' } },
          },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      writeSettlementFixture(
        root,
        { flag: true, p: { child: 'yes' } },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
      expect(root.__outputValue__).toEqual({ flag: true, p: { child: 'yes' } });
    });
  });

  it.each(['off', 'table'] as const)(
    'H1 %s keeps static siblings while the selected branch switches',
    (mode) => {
      engineModes.setMode('gateSelection', mode);
      for (const siblings of [0, 3]) {
        const schema: AuthoredSchema = {
          type: 'object',
          properties: {
            kind: { type: 'string' },
            ...Object.fromEntries(
              Array.from({ length: siblings }, (_, index) => [
                `pad_${index}`,
                { type: 'number', default: index },
              ]),
            ),
          },
          oneOf: ['a', 'b'].map((kind) => ({
            controls: { active: `./kind === '${kind}'` },
            properties: { [kind]: { type: 'string', default: kind } },
          })),
        };
        runOnStepReference(schema, () => {
          const root = nodeFromJSONSchema({
            jsonSchema: schema,
            validationMode: ValidationMode.None,
          });
          root.setValue({ kind: 'a' });
          const pad = root.find('/pad_0');
          const padSchema = pad?.jsonSchema;
          root.find('/kind')!.setValue('b');
          expect(root.find('/a')).toBeNull();
          expect(root.find('/b')!.value).toBe('b');
          if (pad) {
            expect(root.find('/pad_0')).toBe(pad);
            expect(pad.jsonSchema).toBe(padSchema);
            expect(pad.value).toBe(0);
          }
        });
      }
    },
  );

  it('performs no full parsing from the first actual siblings-0 write', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['a', 'b'], default: 'a' },
      },
      oneOf: ['a', 'b'].map((value, index) => ({
        controls: { active: `./type === '${value}'` },
        properties: {
          x: { type: 'string', default: value.toUpperCase() },
          y: { type: 'number', default: index + 1 },
        },
      })),
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined, undefined, { deferValidation: true });
      const type = root.__childrenByName__!.type;
      for (const value of ['b', 'a', 'b', 'a', 'b', 'a']) {
        dispatchSetValue(type, value);
        expect(root.__outputValue__).toEqual({ type: value, x: 'A', y: 1 });
        expect(root.__childrenByName__!.type).toBe(type);
      }
    });
  });

  it.each([false, true])(
    'performs no full parsing from the first actual oneOf write with diagnostics=%s',
    (diagnostics) => {
      const schema = createFixedBranchSchema(5);
      runOnStepReference(schema, () => {
        const { root } = createDispatchTree(
          schema,
          undefined,
          undefined,
          diagnostics
            ? { hasConsumer: () => true, report: () => {} }
            : undefined,
        );
        dispatchMount(root, undefined, undefined, { deferValidation: true });
        const kind = root.__childrenByName__!.kind;
        for (const index of [4, 0, 4, 0, 4, 0]) {
          dispatchSetValue(kind, `kind_${index}`);
          expect(root.__outputValue__).toMatchObject({
            kind: `kind_${index}`,
            [`payload_${index}_a`]: `a_${index}`,
          });
          expect(root.__childrenByName__!.kind).toBe(kind);
        }
      });
    },
  );

  it.each([false, true])(
    'real relocated child with newly gated host=%s keeps its output under every gate wheel mode',
    (newHost) => {
      const schema: BlueprintSchema = {
        type: 'object',
        properties: {
          mode: { type: 'string' },
          p: {
            type: 'object',
            ...(newHost ? { controls: { active: '../mode === "x"' } } : {}),
            properties: {
              child: {
                type: 'string',
                controls: { active: '#/later === true' },
              },
            },
          },
        },
        allOf: [
          {
            controls: { active: './mode === "x"' },
            properties: { later: { type: 'boolean' } },
          },
        ],
      };
      for (const mode of ['record', 'skip', 'shadow'] as const) {
        engineModes.setMode('gateWheel', mode);
        runOnStepReference(schema, () => {
          const { root } = createTestTree(schema);
          settleFieldNodeMount(
            root,
            { mode: 'y', p: { child: 'P' }, later: true },
            WriteOption.Overwrite,
          );
          writeSettlementFixture(
            root.__childrenByName__!.mode,
            'x',
            FieldNodeWriteKind.Input,
            WriteOption.Overwrite,
          );
          expect(
            root.__childrenByName__?.p?.__childrenByName__?.child
              ?.__outputValue__,
          ).toBe('P');
        });
      }
    },
  );

  it('does not enumerate the previous sibling shape on a steady switch', () => {
    const schema = typeSwitch(3, (value) => ({
      x: { type: 'string', default: value },
    }));
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, {}, WriteOption.Overwrite);
      for (const value of ['b', 'a'])
        writeSettlementFixture(
          root.__childrenByName__!.type,
          value,
          FieldNodeWriteKind.Input,
          WriteOption.Overwrite,
        );
      expect(root.__value__).toMatchObject({ type: 'a', x: 'a', pad_2: 2 });
    });
  });

  it.each(['table', 'verify'] as const)(
    'reuses static siblings and the unchanged child shape without full-list work (%s)',
    (mode) => {
      engineModes.setMode('gateSelection', mode);
      const schema = typeSwitch(3, (value) => ({
        x: { type: 'string', default: value },
        y: { type: 'string', default: value },
      }));
      runOnStepReference(schema, () => {
        const { root } = createTestTree(schema);
        settleFieldNodeMount(root, {}, WriteOption.Overwrite);
        writeSettlementFixture(
          root.__childrenByName__!.type,
          'b',
          FieldNodeWriteKind.Input,
          WriteOption.Overwrite,
        );
        const childrenByName = root.__childrenByName__!;
        const children = root.children;
        const names = Object.keys(childrenByName);
        writeSettlementFixture(
          root.__childrenByName__!.type,
          'a',
          FieldNodeWriteKind.Input,
          WriteOption.Overwrite,
        );
        expect(root.__childrenByName__).toBe(childrenByName);
        expect(root.children).toBe(children);
        expect(Object.keys(childrenByName)).toEqual(names);
        expect(root.__value__).toMatchObject({
          type: 'a',
          x: 'a',
          y: 'a',
          pad_2: 2,
        });
      });
    },
  );

  it('prepares a unique-kind terminal write and publishes the re-entered branch defaults', () => {
    const schema = typeSwitch(
      0,
      (value, index) => ({
        x: { type: 'string', default: value.toUpperCase() },
        y: { type: 'number', default: index + 1 },
      }),
      "'",
    );
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      const target = getDispatchNode(root, 'type');
      dispatchSetValue(target, 'b');
      dispatchSetValue(target, 'a');
      expect(root.__value__).toEqual({ type: 'a', x: 'A', y: 1 });
    });
  });

  it('revives the same union record after exit and re-entry within one settlement', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        t: { type: 'boolean' },
        a: {
          type: 'number',
          default: 1,
          controls: { active: '../t === true' },
        },
        c: {
          type: 'number',
          default: 2,
          controls: { active: '../a === 1' },
        },
        shared: {
          type: ['number', 'string'],
          default: 'refilled',
          controls: {
            active: '../a !== 1 || ../c === 2',
            unsetOnInactive: true,
          },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { shared: 17 }, WriteOption.Overwrite);
      const original = root.__childrenByName__!.shared;
      writeSettlementFixture(
        root.__childrenByName__!.t,
        true,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(root.__childrenByName__?.shared).toBe(original);
      expect(original.source).toBe(17);
      expect(original.isDetached).toBe(false);
      expect(root.runtime.diagnostics.status).toBe('stable');
    });
  });
});
