import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PlainNode } from '../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '../../../foundations/types/value';
import type {
  BlueprintOptions,
  BlueprintSchema,
} from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import {
  dispatchMount,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../dispatch';
import { settleFieldNodeMount } from '../processes/translate';
import { compareSettlementOutputs } from './fixtures/compareSettlementOutputs';
import { pinPresentReadings } from './fixtures/pinPresentReadings';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runOnWaveReference } from './fixtures/runOnWaveReference';

afterEach(() => vi.restoreAllMocks());

/**
 * Mount a form through the settlement entry in one commit, compared with the model's reference unless the form uses
 * a control or a blueprint option the reference does not model.
 * @param schema - Authored record schema of the tree and the reference
 * @param input - Source mounted
 * @param options - Blueprint options of the tree; a non-default option runs without the reference
 * @param then - Further public writes inside the compared history
 * @param comparison - `outputs` for a virtual group, whose types the engine publishes in another shape; `none` for a
 * handler or control outside the reference's subset, `waves` for the wave reference, whose child defaults precede
 * their parent's
 * @returns The root and the error the mount threw, if any
 */
const mountOnReference = (
  schema: BlueprintSchema,
  input?: unknown,
  options: BlueprintOptions = {},
  then?: (root: PlainNode) => void,
  comparison: 'full' | 'outputs' | 'none' | 'waves' = 'full',
): { actual: PlainNode; actualError: unknown } => {
  const history = () => {
    const actual = createTestTree(schema, undefined, options).root;
    let actualError: unknown;
    try {
      settleFieldNodeMount(actual, input);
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
  if (comparison === 'waves') return runOnWaveReference(schema, history);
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
    const load = (input?: unknown) =>
      mountOnReference(schema, input, {}, undefined, 'waves').actual;
    const filled = load();
    expect(filled.__outputValue__).toStrictEqual({
      group: { leaf: 'child', count: 4 },
      tail: 'tail',
    });
    // A default a field takes is its source.
    const group = filled.__childrenByName__!.group;
    expect(group.__childrenByName__!.leaf.source).toBe('child');
    expect(group.__childrenByName__!.count.source).toBe(4);
    expect(filled.__childrenByName__!.tail.source).toBe('tail');
    expect(load({ group: { count: 9 } }).__outputValue__).toStrictEqual({
      group: { leaf: 'child', count: 9 },
      tail: 'tail',
    });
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
    const schema: BlueprintSchema = {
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
    };
    const { actual } = mountOnReference(
      schema,
      undefined,
      {},
      undefined,
      'waves',
    );
    expect(actual.__outputValue__).toStrictEqual({
      group: { child: 'child' },
      tuple: [1, 'tail', true],
      extra: 'retained',
    });
    expect(actual.__childrenByName__!.tuple.source).toStrictEqual([
      1,
      'tail',
      true,
    ]);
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

  it('matches literal null and refuses wrong-kind defaults with ordered warning records', () => {
    // The reference stores a default the field cannot read, so only the outputs are compared.
    const { actual } = mountOnReference(
      {
        type: 'object',
        properties: {
          nullable: { type: ['string', 'null'], default: null },
          first: { type: 'number', default: 'wrong' },
          last: { type: 'boolean', default: { nested: 'wrong' } },
        },
      },
      undefined,
      {},
      undefined,
      'outputs',
    );
    expect(
      actual.runtime.misfitRecords?.map(({ path, received, source }) => [
        path,
        received,
        source,
      ]),
    ).toEqual([
      ['/first', 'string', 'fill'],
      ['/last', 'object', 'fill'],
    ]);
    expect(actual.runtime.misfitPaths.size).toBe(0);
  });

  it.each([
    ['control-default', { default: 'control' }],
    ['undefined-control-default', { default: undefined }],
    ['inject', { inject: () => '/target' }],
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
        {},
        undefined,
        'inject' in controls ? 'none' : 'full',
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
      {},
      undefined,
      'outputs',
    );
    mountOnReference(
      { type: 'object', default: { value: 'whole' } },
      undefined,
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
    settleFieldNodeMount(root, undefined);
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
      dispatchMount(root, undefined, {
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
