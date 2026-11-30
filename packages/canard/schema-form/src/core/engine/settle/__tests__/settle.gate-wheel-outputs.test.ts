import { afterEach, describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import type { BlueprintSchema } from '../../blueprint';
import type { AuthoredSchema } from '../../types/jsonSchema';
import { ValidationMode } from '../../types/state';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { engineModes } from '../../utils/cache/engineModes';
import { dispatchMount, dispatchSetValue, dispatchWriteInput } from '../../write';
import { settleFieldNodeMount } from '../entries';
import { gateRedecideForms } from './fixtures/gateRedecideForms';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { mountPublicTree } from './fixtures/mountPublicTree';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';

/** Modes are test-owned; restore before another tree is analyzed. */
const wheelMode = engineModes.gateWheel;
afterEach(() => engineModes.setMode('gateWheel', wheelMode));

// Forms of 100 to 2,048 fields are reduced to at most 20; the published readings do not depend on the count.
describe('gate wheels and features publish their readings, checked against the reference', () => {
  it.each([
    { target: '/pair', value: ['left', 'right'] },
    { target: '/left', value: 'left' },
  ])(
    'publishes an equal automatic write to $target without changing the values',
    ({ target, value }) => {
      const root = nodeFromJSONSchema({
        validationMode: ValidationMode.None,
        jsonSchema: {
          type: 'object',
          properties: {
            left: { type: 'string' },
            right: { type: 'string' },
            trigger: {
              type: 'boolean',
              controls: {
                injectTo: (active: unknown) =>
                  active ? { [target]: value } : undefined,
              },
            },
          },
          options: { virtual: { pair: { fields: ['left', 'right'] } } },
        },
      });
      root.setValue({ trigger: false, left: 'left', right: 'right' });
      root.find('/trigger')?.setValue(true);
      expect(root.find('/pair')?.value).toEqual(['left', 'right']);
      expect(root.outputValue).toEqual({
        trigger: true,
        left: 'left',
        right: 'right',
      });
    },
  );

  it('bounds F=64 C=16 control collections while retaining the exit range', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        h: {
          type: 'object',
          properties: { probe: { type: 'number' } },
          allOf: Array.from({ length: 64 }, (_, index) => ({
            controls: {
              active: '../flag',
              unsetOnInactive: './probe' + (index % 2 ? ' < 0' : ' >= 0'),
            },
            properties: Object.fromEntries(
              Array.from({ length: 15 }, (_, child) => child)
                .filter((child) => child % 64 === index % 15)
                .map((child) => ['k' + child, { type: 'number' }]),
            ),
          })),
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, {
        flag: true,
        h: Object.fromEntries([
          ['probe', 0],
          ...Array.from({ length: 15 }, (_, index) => ['k' + index, index]),
        ]),
      });
      dispatchWriteInput(getDispatchNode(root, 'h', 'probe'), -1);
      dispatchWriteInput(getDispatchNode(root, 'flag'), false);
      expect(root.__outputValue__).toEqual({ flag: false, h: { probe: -1 } });
    });
  });

  it('enables and disables a controlled field from a whole write and a leaf write', () => {
    const properties: Record<string, AuthoredSchema> = Object.fromEntries(
      Array.from({ length: 3 }, (_, index) => [
        `f${index}`,
        { type: 'number' },
      ]),
    );
    properties.controlled = {
      type: 'number',
      controls: { disabled: '../f0 > 0' },
    };
    properties.watched = { type: 'number', controls: { watch: ['../f0'] } };
    const value = (next: number) =>
      Object.fromEntries(Object.keys(properties).map((key) => [key, next]));
    const root = nodeFromJSONSchema({
      validationMode: ValidationMode.None,
      jsonSchema: { type: 'object', properties },
    });
    root.setValue(value(0));
    root.setValue(value(1));
    expect(root.find('/controlled')!.isDisabled).toBe(true);
    root.find('/f1')!.setValue(2);
    root.find('/f0')!.setValue(0);
    expect(root.find('/controlled')!.isDisabled).toBe(false);
  });

  it.each([3, 5, 10])(
    'a write among %i root-hosted gated fields opens the written field only',
    (size) => {
      engineModes.setMode('gateWheel', 'record');
      const properties: Record<string, BlueprintSchema> = {};
      for (let index = 0; index < size; index++) {
        properties['s' + index] = { type: 'number' };
        properties['g' + index] = {
          type: 'string',
          default: 'd',
          controls: { active: `../s${index} === 1` },
        };
      }
      const schema: BlueprintSchema = { type: 'object', properties };
      runOnStepReference(schema, () => {
        const { root } = mountPublicTree(schema, {});
        root.find('/s0')?.setValue(1);
        expect(Reflect.get(Object(root.value), 'g0')).toBe('d');
      });
    },
  );

  it('a load with 10 or 20 unrelated fields settles the same gated default', () => {
    engineModes.setMode('gateWheel', 'record');
    const form = gateRedecideForms[0];
    const defaults = [10, 20].map((unrelated) => {
      const authored: Record<string, BlueprintSchema> =
        Reflect.get(Object(form.schema), 'properties') ?? {};
      const properties: Record<string, BlueprintSchema> = { ...authored };
      for (let index = 0; index < unrelated; index++)
        properties['u' + index] = { type: 'string' };
      const schema: BlueprintSchema = {
        ...Object(form.schema),
        properties,
      };
      return runOnStepReference(schema, () => {
        const { root } = mountPublicTree(schema, form.load);
        return Reflect.get(Object(root.value), 'f');
      });
    });
    expect(defaults[0]).toBe('B');
    expect(defaults[1]).toBe(defaults[0]);
  });

  it.each([3, 5])('S1 keeps K=%i gated fields stable in one selection', (count) => {
    engineModes.setMode('gateWheel', 'skip');
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        sw: { type: 'number' },
        ...Object.fromEntries(
          Array.from({ length: count }, (_, index) => [
            `p${index}`,
            { type: 'number', controls: { active: '../sw >= 0' } },
          ]),
        ),
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { sw: 1 }, WriteOption.Overwrite);
      writeSettlementFixture(
        root.__childrenByName__!.sw,
        2,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(root.runtime.diagnostics.status).toBe('stable');
    });
  });

  it('does not parse ungated declarations for diagnostics in a branchless form', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { value: { type: 'number' } },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema, undefined, undefined, {
        hasConsumer: () => true,
        report: () => {},
      });
      dispatchMount(root, { value: 1 }, undefined, { deferValidation: true });
      dispatchSetValue(getDispatchNode(root, 'value'), 2);
      expect(root.__outputValue__).toEqual({ value: 2 });
    });
  });
});
