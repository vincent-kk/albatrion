import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';
import { thrown } from '../claims/createFailureScenes';
import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot } from '../corpus/types';
import { writeAt } from '../corpus/writeAt';
import type { FlagReadingScene } from './createFlagReadingScenes';
import { createFlagContext } from './flagCallLog';

/** A scene of the proof review, with its schema so that its final data can be loaded fresh. */
export interface FlagReviewScene extends FlagReadingScene {
  /** Authored schema the scene mounts. */
  readonly schema: object;
  /** Pointers whose delivered flags are read after each step and after the fresh load. */
  readonly watched: readonly string[];
  /** Mount the final data fresh; `mountForm` with the probe context when absent. */
  readonly mountFresh?: (value: unknown) => CorpusRoot;
}

/**
 * Mount like `mountForm`, but keep the root when the load throws and record the error in `thrown`.
 * @param schema - Authored schema
 * @param value - Load input
 * @returns The root, mounted as far as its load went
 */
const mountKeepingRoot = (schema: object, value: unknown): CorpusRoot => {
  const root = buildFieldNodeTree({
    jsonSchema: schema as AuthoredSchema,
    defaultValue: value,
    validationMode: ValidationMode.OnChange,
    validator: createTestValidator(),
    context: createFlagContext(),
  });
  try {
    mountFieldNode(root, undefined, undefined, { deferValidation: false });
  } catch (error) {
    thrown.push(`load threw ${error instanceof Error ? error.message : String(error)}`);
  }
  return root;
};

/** A review scene mounted with the probe context. */
const scene = (
  name: string,
  schema: object,
  value: unknown,
  rest: Partial<FlagReviewScene> & Pick<FlagReviewScene, 'watched'>,
): FlagReviewScene => ({
  name,
  schema,
  mount: () => mountForm(schema, value, createFlagContext()),
  steps: [],
  ...rest,
});

/** P1's `x`: a plain `oneOf[0]` holding `first`, beside a `oneOf[1]` gated by `/on` with a minLength. */
const plainBesideGated = (first: object) => ({
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    x: {
      type: 'string',
      oneOf: [first, { minLength: 1, controls: { active: '../on === true' } }],
    },
  },
});

/** P2's form: `f` declared before `x`, whose `oneOf[0]` keeps an empty value beside a gated branch. */
const emptyBesideGated = (f: object) => ({
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    f,
    x: {
      type: 'string',
      oneOf: [
        { options: { omitEmpty: false } },
        { minLength: 1, controls: { active: '../on === true' } },
      ],
    },
  },
});

/** P3's form: `/arr` grows to one item in a second layout, which makes `c` inactive. */
const grownArray = (c: object, controls?: object) => ({
  type: 'object',
  properties: {
    arr: { type: 'array', items: { type: 'string' }, controls: { derived: '["x"]' } },
    c,
  },
  ...(controls && { controls }),
});

/** P4's form: a loop that diverges while `on` holds, and flags reading its member `x`. */
const exhaustedLoop = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    x: { type: 'number', controls: { derived: '../on ? (../y ?? 0) + 1 : 0' } },
    y: { type: 'number', controls: { derived: '../on ? (../x ?? 0) + 1 : 0' } },
    c: { type: 'string', controls: { visible: '../x === 0' } },
    d: { type: 'string', controls: { readOnly: '../x > 0' } },
    e: { type: 'string', controls: { visible: '@.big(../x)' } },
  },
};

/**
 * The scenes the proof review of design-flags-as-readers names (sections 1 to 4).
 * @returns The scenes by key
 */
export function createFlagReviewScenes(): Record<string, FlagReviewScene> {
  return {
    'P1 flag': scene('P1 flag', plainBesideGated({ controls: { visible: '@.off(0)' } }), { on: true, x: 'a' }, {
      steps: [writeAt('/on', false)],
      watched: ['/x'],
    }),
    'P1 twin gate in oneOf[0]': scene(
      'P1 twin gate in oneOf[0]',
      plainBesideGated({ controls: { visible: '@.off(0)', active: '@.t(0)' } }),
      { on: true, x: 'a' },
      { steps: [writeAt('/on', false)], watched: ['/x'] },
    ),
    'P1 formula in oneOf[0]': scene(
      'P1 formula in oneOf[0]',
      plainBesideGated({ controls: { derived: '"d"' } }),
      { on: true, x: 'a' },
      { steps: [writeAt('/on', false)], watched: ['/x'] },
    ),
    'P2 flag': scene('P2 flag', emptyBesideGated({ type: 'string', controls: { visible: '../x === ""' } }), { on: true, x: '' }, {
      watched: ['/f', '/x'],
    }),
    'P2 gate': scene('P2 gate', emptyBesideGated({ type: 'string', controls: { active: '../x === ""' } }), { on: true, x: '' }, {
      watched: ['/f', '/x'],
    }),
    'P2 formula': scene('P2 formula', emptyBesideGated({ type: 'boolean', controls: { derived: '../x === ""' } }), { on: true, x: '' }, {
      watched: ['/f', '/x'],
    }),
    'P3 root fields flag': scene(
      'P3 root fields flag',
      grownArray(
        { type: 'string', controls: { active: '../arr/0 === undefined' } },
        { fields: [{ targets: ['c'], controls: { visible: '@.chk(./arr/0)' } }] },
      ),
      {},
      { watched: ['/c'], layoutPaths: ['/arr', '/arr/0'] },
    ),
    'P3 gate under c': scene(
      'P3 gate under c',
      grownArray({
        type: 'object',
        controls: { active: '../arr/0 === undefined' },
        properties: { d: { type: 'string', controls: { active: '@.chk(../../arr/0)' } } },
      }),
      {},
      { watched: ['/c', '/c/d'], layoutPaths: ['/arr', '/arr/0'] },
    ),
    'P4 a loop exhausted at load': scene('P4 a loop exhausted at load', exhaustedLoop, { on: true }, {
      mount: () => mountKeepingRoot(exhaustedLoop, { on: true }),
      mountFresh: (value) => mountKeepingRoot(exhaustedLoop, value),
      watched: ['/c', '/d', '/e'],
    }),
    'P4 a loop that does not diverge at load': scene('P4 a loop that does not diverge at load', {
      type: 'object',
      properties: {
        a: { type: 'number', controls: { derived: '../b + 1' } },
        b: { type: 'number', controls: { derived: '../a + 1' } },
        c: { type: 'string', controls: { visible: '../a === 0' } },
      },
    }, { a: 0, b: 0 }, { watched: ['/c'] }),
  };
}
