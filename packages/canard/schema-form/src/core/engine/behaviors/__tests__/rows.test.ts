import { describe, expect, it } from 'vitest';

import { booleanBehavior } from '@/schema-form/core/engine/behaviors/booleanBehavior';
import { nullBehavior } from '@/schema-form/core/engine/behaviors/nullBehavior';
import { numberBehavior } from '@/schema-form/core/engine/behaviors/numberBehavior';
import { objectBehavior } from '@/schema-form/core/engine/behaviors/objectBehavior';
import { stringBehavior } from '@/schema-form/core/engine/behaviors/stringBehavior';
import { unionBehavior } from '@/schema-form/core/engine/behaviors/unionBehavior';
import { virtualBehavior } from '@/schema-form/core/engine/behaviors/virtualBehavior';
import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import { blueprint } from '@/schema-form/core/engine/blueprint';
import type {
  Behavior,
  FieldNodeRecord,
  UnionSpec,
} from '@/schema-form/core/engine/record';
import { EMPTY_REVISION_LEDGER } from '@/schema-form/core/engine/record';
import { PathKeyedSet } from '@/schema-form/core/engine/utils/pathIndex/PathKeyedSet';

import { BEHAVIORS } from '../behaviors';
import { getStaticChoices } from '../utils/options/getStaticChoices';

/** Stable analyzed object template for calculation-only row fixtures. */
const OBJECT_ANALYSIS = blueprint({
  type: 'object',
  properties: { first: { type: 'string' }, second: { type: 'string' } },
});
/** Object template of the row fixture's real analysis. */
const OBJECT_TEMPLATE = OBJECT_ANALYSIS.root;

/** Build a complete record with no engine instance or settlement mutation. */
const makeRecord = (
  behavior: Behavior,
  source: unknown,
  options: Record<string, unknown> = {},
  blueprintNode: BlueprintNode = OBJECT_TEMPLATE,
): FieldNodeRecord<unknown> => ({
  __behavior__: behavior,
  get behavior() {
    return this.__behavior__;
  },
  runtime: {
    blueprint: OBJECT_ANALYSIS,
    diagnostics: { status: 'stable' },
    context: {},
    nodeFactory: () => undefined,
    globalStateCounts: new Map(),
    globalState: {},
    loadSnapshot: undefined,

    misfitPaths: new PathKeyedSet(),
  },
  blueprintNode,
  __blueprintNode__: blueprintNode,
  __parent__: null,
  rootNode: undefined,
  name: '',
  escapedName: '',
  path: '',
  depth: 0,
  isRequired: false,
  isNullable: false,
  schemaType: blueprintNode.schemaType,
  __childrenByName__: null,
  children: null,
  __itemKey__: null,
  __itemCount__: 0,
  __nextItemKey__: 0,
  source,
  extras: undefined,
  isActive: true,
  isVisible: true,
  isReadOnly: false,
  isDisabled: false,
  __value__: undefined,
  __outputValue__: undefined,
  __divergenceCurrent__: undefined,
  __divergencePath__: undefined,
  __divergenceSegments__: undefined,
  __divergenceBase__: undefined,
  __isDivergent__: false,
  __schema__: { schema: { options }, hasTypeConflict: false },
  __state__: {},
  __revisionLedger__: EMPTY_REVISION_LEDGER,
  __isDeliveryInitialized__: false,
  __deliveryChanges__: 0,
  __pendingRevisionMask__: 0,
  isDetached: false,
  isDisposed: false,
  __interactionEpoch__: 0,
});

/** Construct the read-only scalar interpretation restriction. */
const spec = (kinds: UnionSpec['kinds']): UnionSpec => ({
  kinds,
  mask: 0,
  isNullable: false,
});

describe('behavior rows', () => {
  it('TEST-069 row combinations covers every kind and strategy choice', () => {
    const types = [
      'string',
      'number',
      'boolean',
      'null',
      'object',
      'array',
      'virtual',
      'union',
    ];
    const strategies = ['branch', 'terminal'];
    const present: string[] = [];
    for (const type of types)
      for (const strategy of strategies) {
        const row = Object.entries(BEHAVIORS).find(
          ([kind]) => kind === type,
        )?.[1];
        const selected = strategy === 'branch' ? row?.branch : row?.terminal;
        if (selected) present.push(`${type}.${strategy}`);
      }
    expect(present).toEqual([
      'string.terminal',
      'number.terminal',
      'boolean.terminal',
      'null.terminal',
      'object.branch',
      'object.terminal',
      'array.branch',
      'array.terminal',
      'virtual.branch',
      'union.branch',
      'union.terminal',
    ]);
  });

  it('shares scalar interpretation and unchanged terminal slots', () => {
    expect(stringBehavior.interpret).toBe(numberBehavior.interpret);
    expect(numberBehavior.interpret).toBe(booleanBehavior.interpret);
    expect(booleanBehavior.interpret).toBe(unionBehavior.interpret);
    expect(stringBehavior.assemble).toBe(numberBehavior.assemble);
    expect(numberBehavior.declareChildren).toBe(
      booleanBehavior.declareChildren,
    );
    expect(numberBehavior.finishInput).toBe(booleanBehavior.finishInput);
    expect(numberBehavior.project).toBe(booleanBehavior.project);
    expect(nullBehavior.project).toBe(numberBehavior.project);
    expect(objectBehavior.branch.interpret).toBe(
      objectBehavior.terminal.interpret,
    );
    expect(objectBehavior.branch.project).toBe(objectBehavior.terminal.project);
    expect(objectBehavior.branch.declareChildren).toBe(
      virtualBehavior.declareChildren,
    );
    expect(stringBehavior.interpret(3, spec('string'))).toBe('3');
    expect(numberBehavior.interpret('12', spec('number'))).toBe(12);
    expect(booleanBehavior.interpret('false', spec('boolean'))).toBe(false);
  });

  it('separates empty string projection and trim from the source input', () => {
    const node = makeRecord(stringBehavior, '  text  ', { trim: true });
    expect(stringBehavior.assemble(node, [])).toBe('  text  ');
    expect(stringBehavior.finishInput(node)).toBe('text');
    expect(node.source).toBe('  text  ');
    expect(stringBehavior.project(node, '')).toBeUndefined();
    const choices = getStaticChoices(node.__schema__);
    expect(getStaticChoices(node.__schema__)).toBe(choices);
    node.__schema__ = {
      schema: { options: { omitEmpty: false } },
      hasTypeConflict: false,
    };
    expect(stringBehavior.project(node, '')).toBe('');
  });

  it('leaves null inputs and opaque union values unchanged', () => {
    const object = { nested: [1] };
    const node = makeRecord(unionBehavior, object);
    expect(nullBehavior.interpret(object, spec('number'))).toBe(object);
    expect(unionBehavior.interpret(object, spec(['object', 'string']))).toBe(
      object,
    );
    expect(unionBehavior.assemble(node, [])).toBe(object);
    expect(unionBehavior.project(node, object)).toBe(object);
    expect(
      unionBehavior.finishInput(
        makeRecord(unionBehavior, '  a ', { trim: true }),
      ),
    ).toBe('a');
  });

  it('assembles virtual sibling values but emits no virtual field', () => {
    const node = makeRecord(
      virtualBehavior,
      undefined,
      {},
      {
        ...OBJECT_TEMPLATE,
        fields: ['first', 'second'],
      },
    );
    const first = { value: 1 };
    const second = { value: 'two' };
    node.__childrenByName__ = { first, second };
    const tuple = virtualBehavior.assemble(node, [first, second]);
    expect(tuple).toEqual([1, 'two']);
    node.__value__ = tuple;
    expect(virtualBehavior.assemble(node, [first, second])).toBe(tuple);
    expect(virtualBehavior.project(node, tuple)).toBeUndefined();
    expect(virtualBehavior.declareChildren(node)).toBe(
      node.blueprintNode.childEntries,
    );
  });

  it('preserves terminal object identity and omits only an empty object', () => {
    const object = { first: 1 };
    const node = makeRecord(objectBehavior.terminal, object);
    expect(objectBehavior.terminal.assemble(node, [])).toBe(object);
    expect(objectBehavior.terminal.project(node, object)).toBe(object);
    expect(objectBehavior.terminal.declareChildren(node)).toEqual([]);
    expect(objectBehavior.terminal.project(node, {})).toBeUndefined();
    node.source = 17;
    expect(objectBehavior.terminal.project(node, object)).toBe(17);
  });

  it('returns static and gated blueprint child declarations without evaluating gates', () => {
    const template = blueprint({
      type: 'object',
      properties: { always: { type: 'string' } },
      if: { required: ['flag'] },
      then: { properties: { conditional: { type: 'number' } } },
    }).root;
    const node = makeRecord(objectBehavior.branch, {}, {}, template);
    const declared = objectBehavior.branch.declareChildren(node);
    expect(declared).toBe(template.childEntries);
    expect(declared.map((entry) => entry.name)).toEqual([
      'always',
      'conditional',
    ]);
    expect(
      declared.some((entry) =>
        entry.declarations.some((declaration) => declaration.gates.length > 0),
      ),
    ).toBe(true);
  });

  it('assembles current object children in propertyOrder, declaration, extras order', () => {
    const node = makeRecord(objectBehavior.branch, undefined, {
      propertyOrder: ['second'],
    });
    const children = [
      { name: 'first', __outputValue__: 1 },
      { name: 'second', __outputValue__: 2 },
    ];
    node.extras = { other: 3 };
    const value = objectBehavior.branch.assemble(node, children);
    if (value === null || typeof value !== 'object')
      throw new Error('object assembly returned a scalar');
    expect(Object.keys(value)).toEqual(['second', 'first', 'other']);
    expect(value).toEqual({ second: 2, first: 1, other: 3 });
    node.__value__ = value;
    expect(objectBehavior.branch.assemble(node, children)).toBe(value);
    children[0].__outputValue__ = 4;
    const changed = objectBehavior.branch.assemble(node, children);
    expect(changed).not.toBe(value);
    expect(changed).toEqual({ second: 2, first: 4, other: 3 });
    node.__value__ = changed;
    node.extras = { other: 3, last: 5 };
    const expanded = objectBehavior.branch.assemble(node, children);
    if (expanded === null || typeof expanded !== 'object')
      throw new Error('object assembly returned a scalar');
    expect(Object.keys(expanded)).toEqual(['second', 'first', 'other', 'last']);
  });
});
