import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { describe, expect, it } from 'vitest';

import { booleanBehavior } from '@/schema-form/core/engine/structures/record/behaviors/booleanBehavior';
import { nullBehavior } from '@/schema-form/core/engine/structures/record/behaviors/nullBehavior';
import { numberBehavior } from '@/schema-form/core/engine/structures/record/behaviors/numberBehavior';
import { objectBehavior } from '@/schema-form/core/engine/structures/record/behaviors/objectBehavior';
import { stringBehavior } from '@/schema-form/core/engine/structures/record/behaviors/stringBehavior';
import { unionBehavior } from '@/schema-form/core/engine/structures/record/behaviors/unionBehavior';
import { virtualBehavior } from '@/schema-form/core/engine/structures/record/behaviors/virtualBehavior';
import type {
  BlueprintNode,
} from '@/schema-form/core/engine/structures/blueprint';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import type {
  Behavior,
} from '@/schema-form/core/engine/structures/record/types/behavior';
import type {
  FieldNodeRecord,
} from '@/schema-form/core/engine/structures/record/types/record';
import {
  EMPTY_REVISION_LEDGER,
} from '@/schema-form/core/engine/structures/record/constants/emptyRevisionLedger';
import { PathKeyedSet } from '@/schema-form/core/engine/foundations/utils/pathIndex/PathKeyedSet';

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

/** Construct the read-only scalar interpretation restriction. */
const spec = (kinds: string | readonly string[]) => ({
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
    expect(readRetiredObservation(stringBehavior, 'interpret')).toBe(readRetiredObservation(numberBehavior, 'interpret'));
    expect(readRetiredObservation(numberBehavior, 'interpret')).toBe(readRetiredObservation(booleanBehavior, 'interpret'));
    expect(readRetiredObservation(booleanBehavior, 'interpret')).toBe(readRetiredObservation(unionBehavior, 'interpret'));
    expect(readRetiredObservation(stringBehavior, 'assemble')).toBe(readRetiredObservation(numberBehavior, 'assemble'));
    expect(readRetiredObservation(numberBehavior, 'declareChildren')).toBe(
      readRetiredObservation(booleanBehavior, 'declareChildren'),
    );
    expect(numberBehavior.finishInput).toBe(booleanBehavior.finishInput);
    expect(readRetiredObservation(numberBehavior, 'project')).toBe(readRetiredObservation(booleanBehavior, 'project'));
    expect(readRetiredObservation(nullBehavior, 'project')).toBe(readRetiredObservation(numberBehavior, 'project'));
    expect(readRetiredObservation(objectBehavior.branch, 'interpret')).toBe(
      readRetiredObservation(objectBehavior.terminal, 'interpret'),
    );
    expect(readRetiredObservation(objectBehavior.branch, 'project')).toBe(readRetiredObservation(objectBehavior.terminal, 'project'));
    expect(readRetiredObservation(objectBehavior.branch, 'declareChildren')).toBe(
      readRetiredObservation(virtualBehavior, 'declareChildren'),
    );
    expect(readRetiredObservation(stringBehavior, 'interpret')(3, spec('string'))).toBe('3');
    expect(readRetiredObservation(numberBehavior, 'interpret')('12', spec('number'))).toBe(12);
    expect(readRetiredObservation(booleanBehavior, 'interpret')('false', spec('boolean'))).toBe(false);
  });

  it('separates empty string projection and trim from the source input', () => {
    const node = makeRecord(stringBehavior, '  text  ', { trim: true });
    expect(readRetiredObservation(stringBehavior, 'assemble')(node, [])).toBe('  text  ');
    expect(stringBehavior.finishInput(node)).toBe('text');
    expect(node.source).toBe('  text  ');
    expect(readRetiredObservation(stringBehavior, 'project')(node, '')).toBeUndefined();
    const choices = getStaticChoices(node.__schema__);
    expect(getStaticChoices(node.__schema__)).toBe(choices);
    node.__schema__ = {
      schema: { options: { omitEmpty: false } },
      hasTypeConflict: false,
    };
    expect(readRetiredObservation(stringBehavior, 'project')(node, '')).toBe('');
  });

  it('leaves null inputs and opaque union values unchanged', () => {
    const object = { nested: [1] };
    const node = makeRecord(unionBehavior, object);
    expect(readRetiredObservation(nullBehavior, 'interpret')(object, spec('number'))).toBe(object);
    expect(readRetiredObservation(unionBehavior, 'interpret')(object, spec(['object', 'string']))).toBe(
      object,
    );
    expect(readRetiredObservation(unionBehavior, 'assemble')(node, [])).toBe(object);
    expect(readRetiredObservation(unionBehavior, 'project')(node, object)).toBe(object);
    expect(
      unionBehavior.finishInput(
        makeRecord(unionBehavior, '  a ', { trim: true }),
      ),
    ).toBe('a');
  });

});
