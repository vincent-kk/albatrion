import { describe, expect, it } from 'vitest';

import { PathKeyedSet } from '@/schema-form/core/engine/foundations/utils/pathIndex/PathKeyedSet';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import type { BlueprintNode } from '@/schema-form/core/engine/structures/blueprint';
import { EMPTY_REVISION_LEDGER } from '@/schema-form/core/engine/structures/record/constants/emptyRevisionLedger';
import type { Behavior } from '@/schema-form/core/engine/structures/record/types/behavior';
import type { FieldNodeRecord } from '@/schema-form/core/engine/structures/record/types/record';

import { BEHAVIORS } from '../behaviors';
import { getStaticChoices } from '../utils/options/getStaticChoices';

const {
  string: { terminal: stringBehavior },
  number: { terminal: numberBehavior },
  boolean: { terminal: booleanBehavior },
  union: { terminal: unionBehavior },
} = BEHAVIORS;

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
  __itemCount__: 0,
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
        const row = Object.entries<{
          readonly branch?: Behavior;
          readonly terminal?: Behavior;
        }>(BEHAVIORS).find(([kind]) => kind === type)?.[1];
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

  it('shares the unchanged input finish of number and boolean', () => {
    expect(numberBehavior.finishInput).toBe(booleanBehavior.finishInput);
  });

  it('trims the finished input and leaves the source', () => {
    const node = makeRecord(stringBehavior, '  text  ', { trim: true });
    expect(stringBehavior.finishInput(node)).toBe('text');
    expect(node.source).toBe('  text  ');
    const choices = getStaticChoices(node.__schema__);
    expect(getStaticChoices(node.__schema__)).toBe(choices);
  });

  it('trims the finished input of a union', () => {
    expect(
      unionBehavior.finishInput(
        makeRecord(unionBehavior, '  a ', { trim: true }),
      ),
    ).toBe('a');
  });
});
