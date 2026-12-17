import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PlainNode } from '../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type {
  BlueprintOptions,
  BlueprintSchema,
} from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import {
  dispatchMount,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../dispatch';
import { settleFieldNodeMount } from '../processes/translate';
import { compareSettlementOutputs } from './fixtures/compareSettlementOutputs';
import { pinPresentReadings } from './fixtures/pinPresentReadings';
import { runOnStepReference } from './fixtures/runOnStepReference';

afterEach(() => vi.restoreAllMocks());

/**
 * Mount a form through the settlement entry in one commit, compared with the model's reference unless the form uses
 * a control or a blueprint option the reference does not model.
 * @param schema - Authored record schema of the tree and the reference
 * @param input - Source mounted
 * @param option - Mount option
 * @param options - Blueprint options of the tree; a non-default option runs without the reference
 * @param then - Further public writes inside the compared history
 * @param comparison - `outputs` for a virtual group, whose types the engine publishes in another shape; `none` for a
 * handler or control outside the reference's subset
 * @returns The root and the error the mount threw, if any
 */
const mountOnReference = (
  schema: BlueprintSchema,
  input?: unknown,
  option = WriteOption.Overwrite,
  options: BlueprintOptions = {},
  then?: (root: PlainNode) => void,
  comparison: 'full' | 'outputs' | 'none' = 'full',
): { actual: PlainNode; actualError: unknown } => {
  const history = () => {
    const actual = createTestTree(schema, undefined, options).root;
    let actualError: unknown;
    try {
      settleFieldNodeMount(actual, input, option);
    } catch (error) {
      actualError = error;
    }
    expect(actual.runtime.commitNumber).toBe(1);
    then?.(actual);
    return { actual, actualError };
  };
  if (
    comparison === 'none' ||
    Object.keys(options).length > 0 ||
    JSON.stringify(schema).includes('"visible"')
  )
    return history();
  return runOnStepReference(
    schema,
    history,
    comparison === 'outputs' ? { compare: compareSettlementOutputs } : {},
  );
};

describe('first mount with static defaults', () => {
  it('matches flat defaults, integer and escaped names, required and subsequent writes', () => {
    mountOnReference(
      {
        type: 'object',
        required: ['2'],
        properties: {
          'a/b': { type: 'string', default: 'a' },
          '2': { type: 'number', default: 2 },
          '1': { type: 'boolean', default: false },
          '~tail': { type: 'string' },
        },
      },
      undefined,
      WriteOption.Overwrite,
      {},
      (actual) => {
        const sibling = actual.__childrenByName__!['2'];
        for (const value of ['b', 'a', 'a']) {
          writeSettlementFixture(
            actual.__childrenByName__!['a/b'],
            value,
            FieldNodeWriteKind.Input,
            WriteOption.Overwrite,
          );
          expect(actual.__childrenByName__!['2']).toBe(sibling);
        }
      },
    );
  });

  it('matches nested parent/child defaults and partial input', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        group: {
          type: 'object',
          default: { leaf: 'parent' },
          properties: {
            leaf: { type: 'string', default: 'child' },
            count: { type: 'number', default: 4 },
          },
        },
        tail: { type: 'string', default: 'tail' },
      },
    };
    mountOnReference(schema);
    mountOnReference(schema, { group: { count: 9 } });
  });

  it.each([0, 1, 3])('matches array defaults with %i items', (count) => {
    const { actual, actualError } = mountOnReference({
      type: 'object',
      properties: {
        items: {
          type: 'array',
          default: Array.from({ length: count }, (_, index) => ({
            value: index,
          })),
          items: {
            type: 'object',
            properties: {
              value: { type: 'number' },
              label: { type: 'string', default: 'item' },
            },
          },
        },
      },
    });
    expect(actualError).toBeUndefined();
    expect(actual.runtime.diagnostics).toEqual({ status: 'stable' });
    expect(actual.__outputValue__).toEqual(
      count === 0
        ? {}
        : {
            items: Array.from({ length: count }, (_, value) => ({
              value,
              label: 'item',
            })),
          },
    );
  });

  it('admits a dense literal array default with an extra own property to the static-first load', () => {
    mountOnReference({
      type: 'object',
      properties: {
        list: {
          type: 'array',
          default: Object.assign(['x'], { extra: 1 }),
          items: { type: 'string' },
        },
      },
    });
  });

  it('matches disabled automatic writes', () => {
    mountOnReference(
      {
        type: 'object',
        properties: {
          items: { type: 'array', default: [1], items: { type: 'number' } },
          leaf: { type: 'string', default: 'x' },
        },
      },
      undefined,
      WriteOption.DisableAutomaticWrites,
    );
  });

  it('matches static references and conjunctive declarations', () => {
    mountOnReference({
      type: 'object',
      $defs: { text: { type: 'string', default: 'ref' } },
      properties: { value: { $ref: '#/$defs/text' } },
      allOf: [{ properties: { number: { type: 'number', default: 1 } } }],
    });
  });

  it('matches explicit null, undefined and wrong-kind fallback inputs', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        value: { type: 'number', default: 1 },
        nullable: { type: ['string', 'null'] },
      },
    };
    mountOnReference(schema, { value: undefined, nullable: null });
    mountOnReference(schema, { value: 'not-a-number' });
    mountOnReference(schema, null);
  });

  it('matches dependent and control-default fallback', () => {
    mountOnReference({
      type: 'object',
      properties: {
        source: { type: 'number', default: 1 },
        derived: { type: 'number', controls: { derived: '../source + 1' } },
        value: {
          type: 'string',
          default: 'schema',
          controls: { default: 'control' },
        },
      },
    });
  });

  it('matches gate fallback', () => {
    mountOnReference({
      type: 'object',
      properties: {
        value: { type: 'string', default: 'x', controls: { active: 'true' } },
      },
    });
  });

  it('matches root container defaults, empty distributed objects, tuple tails and extras', () => {
    mountOnReference({
      type: 'object',
      default: { group: {}, extra: 'retained' },
      properties: {
        group: {
          type: 'object',
          default: { child: 'parent' },
          properties: {
            child: { type: 'string', default: 'child' },
          },
        },
        tuple: {
          type: 'array',
          default: [1, 'tail', true],
          prefixItems: [{ type: 'number' }],
          items: false,
        },
      },
    });
  });

  it('matches a literal null container default without filling its children', () => {
    const { actual } = mountOnReference({
      type: 'object',
      properties: {
        account: {
          type: ['object', 'null'],
          default: null,
          properties: { kind: { type: 'string', default: 'a' } },
        },
      },
    });
    expect(actual.__outputValue__).toEqual({ account: null });
    expect(
      actual.__childrenByName__?.account?.__childrenByName__?.kind?.source,
    ).toBeUndefined();
  });

  it('matches literal null and wrong-kind defaults with ordered warning records', () => {
    mountOnReference({
      type: 'object',
      properties: {
        nullable: { type: ['string', 'null'], default: null },
        first: { type: 'number', default: 'wrong' },
        last: { type: 'boolean', default: { nested: 'wrong' } },
      },
    });
  });

  it.each([
    ['control-default', { default: 'control' }],
    ['undefined-control-default', { default: undefined }],
    ['inject', { injectTo: () => '/target' }],
    ['watch', { watch: ['../target'] }],
    ['state-expression', { visible: 'true' }],
  ] as const)(
    'matches %s fallback without spending an extra commit',
    (_name, controls) => {
      mountOnReference(
        {
          type: 'object',
          properties: {
            target: { type: 'string', default: 'target' },
            value: { type: 'string', default: 'schema', controls },
          },
        },
        undefined,
        WriteOption.Overwrite,
        {},
        undefined,
        'injectTo' in controls ? 'none' : 'full',
      );
    },
  );

  it('matches virtual and whole-value fallback', () => {
    mountOnReference(
      {
        type: 'object',
        properties: { value: { type: 'string', default: 'x' } },
        options: { virtual: { combined: { fields: ['value'] } } },
      },
      undefined,
      WriteOption.Overwrite,
      {},
      undefined,
      'outputs',
    );
    mountOnReference(
      { type: 'object', default: { value: 'whole' } },
      undefined,
      WriteOption.Overwrite,
      { isTerminal: () => true },
    );
  });

  it('matches finite recursive-array fallback and retains stable diagnostics', () => {
    const { actualError } = mountOnReference({
      type: 'object',
      $defs: {
        branch: {
          type: 'object',
          properties: {
            children: {
              type: 'array',
              default: [],
              items: { $ref: '#/$defs/branch' },
            },
          },
        },
      },
      properties: { tree: { $ref: '#/$defs/branch' } },
    });
    expect(actualError).toBeUndefined();
  });

  it('does not expose intermediate values to a synchronous reporter during first load', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        group: {
          type: 'object',
          properties: { mismatch: { type: 'number', default: 'bad' } },
        },
        tail: { type: 'number', default: 2 },
      },
    });
    const observed: unknown[] = [];
    const report = vi.fn(() =>
      observed.push({
        value: root.__value__,
        commit: root.runtime.commitNumber,
        revisions: root.__revisionLedger__,
      }),
    );
    root.runtime.errorReporter = { hasConsumer: () => true, report };
    const warning = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
    expect(report).not.toHaveBeenCalled();
    expect(warning).not.toHaveBeenCalled();
    expect(observed).toEqual([]);
    expect(root.__value__).toEqual({ tail: 2 });
    expect(
      [...(root.runtime.pendingWarningRecords?.values() ?? [])].map(
        (record) => record.path,
      ),
    ).toEqual(['/group/mismatch']);
  });

  it('finishes every revision before any queued delivery can be observed', () => {
    const { actual } = mountOnReference({
      type: 'object',
      properties: {
        first: { type: 'number', default: 1 },
        last: { type: 'number', default: 2 },
      },
    });
    const nodes = [...(actual.runtime.deliveries ?? [])];
    for (const _delivery of nodes)
      for (const node of nodes) {
        expect(node.__isDeliveryInitialized__).toBe(true);
        expect(node.__pendingRevisionMask__).toBe(0);
        expect(node.__revisionLedger__[FieldNodeEventType.UpdateValue]).toBe(1);
      }
  });

  it('delivers listener payloads after all nodes and global state are final', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        '2': { type: 'number', default: 2 },
        '1': { type: 'number', default: 1 },
        nested: {
          type: 'object',
          properties: { leaf: { type: 'string', default: 'leaf' } },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      root.runtime.validationMode = 0;
      root.__state__ = { touched: true };
      const delivered: unknown[] = [];
      const listen = (node: PlainNode) =>
        subscribeFieldNode(node, (event) => {
          expect(root.runtime.globalState).toEqual({ touched: true });
          delivered.push({ path: node.path, event });
        });
      listen(root);
      const factory = root.runtime.nodeFactory;
      root.runtime.nodeFactory = (entry, parent, runtime) => {
        const node = factory(entry, parent, runtime);
        listen(node);
        return node;
      };
      dispatchMount(root, undefined, WriteOption.Overwrite, {
        deferValidation: true,
      });
      for (const value of ['again', 'leaf', 'leaf'])
        dispatchSetValue(
          root.__childrenByName__!.nested.__childrenByName__!.leaf,
          value,
          WriteOption.Overwrite,
        );
      pinPresentReadings({ delivered });
    });
  });
});
