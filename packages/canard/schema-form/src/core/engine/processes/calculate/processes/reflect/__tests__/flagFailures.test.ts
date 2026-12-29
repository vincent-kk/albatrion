import { describe, expect, it, vi } from 'vitest';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import {
  type DispatchTestNode,
  createDispatchTree,
} from '../../../../../__tests__/fixtures/createDispatchTree';
import type { AuthoredSchema } from '../../../../../foundations/types/jsonSchema';
import {
  dispatchMount,
  dispatchResetForm,
  dispatchResetSubtree,
  dispatchSetValue,
} from '../../../../dispatch';

/** A rule of presentation never decides whether a form exists: at a load its failure is reported, and nothing is thrown. */
const number = { type: 'number' };
const THROWING = '(../h).toFixed(0) === "1"';
const X = { ...number, controls: { readOnly: THROWING } };

const mount = (properties: object, value: object, more: object = {}) => {
  const { root, runtime } = createDispatchTree({
    type: 'object',
    properties: { h: number, k: number, ...properties },
    ...more,
  } as AuthoredSchema);
  const report = vi.fn();
  runtime.errorReporter = { hasConsumer: () => true, report };
  /** Run an input and list what it reported, and what it threw. */
  const run = (input: () => void) => {
    report.mockClear();
    let thrown: unknown;
    try {
      input();
    } catch (error) {
      thrown = error;
    }
    const { errors = thrown ? [thrown] : [] } =
      thrown instanceof SchemaFormError
        ? (thrown.details as { errors?: unknown[] })
        : {};
    return {
      reported: report.mock.calls
        .map(([record]) => record)
        .filter(({ code }) => code === FormErrorCode.ExpressionThrew)
        .map(({ level, origin, schemaPath }) =>
          [level, origin, schemaPath.replace(/.*\/controls\//, '')].join(' '),
        ),
      thrown: errors.map((error) =>
        String((error as SchemaFormError).details.schemaPath).replace(
          /.*\/controls\//,
          '',
        ),
      ),
    };
  };
  const find = (path: string) => {
    let node: DispatchTestNode | null | undefined = root;
    for (const name of path.split('/').slice(1))
      node = node?.__childrenByName__?.[name] ?? node?.children?.[Number(name)];
    return node!;
  };
  return {
    root,
    runtime,
    run,
    find,
    loaded: run(() => dispatchMount(root, value)),
  };
};
const readFlags = ({
  isVisible,
  isReadOnly,
  isDisabled,
}: Pick<DispatchTestNode, 'isVisible' | 'isReadOnly' | 'isDisabled'>) => [
  isVisible,
  isReadOnly,
  isDisabled,
];
const UNSTATED = [true, false, false];

describe('a flag that throws at the load', () => {
  it.each(['visible', 'readOnly', 'disabled'])(
    'lets the form open and reads as not stated: %s',
    (name) => {
      const x = { ...number, controls: { [name]: THROWING } };
      const { root, runtime, find, loaded } = mount({ x }, { x: 2 });
      expect(loaded).toEqual({ reported: [`error load ${name}`], thrown: [] });
      expect(root.__outputValue__).toEqual({ x: 2 });
      expect(readFlags(find('/x'))).toEqual(UNSTATED);
      expect(runtime.diagnostics).toMatchObject({
        status: 'degraded',
        cause: 'expression',
      });
    },
  );

  it('stated by a piece, and in a row', () => {
    const piece = { allOf: [{ properties: { x: X } }] };
    expect(mount({ x: number }, { x: 2 }, piece).loaded).toEqual({
      reported: ['error load readOnly'],
      thrown: [],
    });
    const items = { type: 'object', properties: { h: number, x: X } };
    const rows = mount(
      { rows: { type: 'array', items } },
      { rows: [{ x: 1 }, { h: 1, x: 2 }] },
    );
    expect(rows.loaded).toEqual({
      reported: ['error load readOnly'],
      thrown: [],
    });
    expect(readFlags(rows.find('/rows/0/x'))).toEqual(UNSTATED);
    expect(readFlags(rows.find('/rows/1/x'))).toEqual([true, true, false]);
  });

  it('leaves a literal beside it and another flag as they are', () => {
    const literal = {
      ...number,
      readOnly: true,
      controls: { visible: THROWING, disabled: true },
    };
    const beside = mount({ x: literal }, { x: 2 });
    expect(beside.loaded.reported).toEqual(['error load visible']);
    expect(readFlags(beside.find('/x'))).toEqual([true, true, true]);
    const two = {
      ...number,
      controls: { readOnly: THROWING, visible: '../k !== undefined' },
    };
    const both = mount({ x: two }, { x: 2 });
    expect(both.loaded.reported).toEqual(['error load readOnly']);
    expect(readFlags(both.find('/x'))).toEqual([false, false, false]);
  });

  it.each([
    ['active', { active: THROWING }],
    ['derived', { derived: '(../h).toFixed(0).length' }],
  ])(
    'is reported in its order beside a failing %s, which is thrown',
    (name, controls) => {
      const { loaded } = mount({ x: X, y: { ...number, controls } }, { x: 2 });
      expect(loaded).toEqual({
        reported: ['error load readOnly', `error load ${name}`],
        thrown: [name],
      });
    },
  );
});

it('throws at a later input, which is applied, until the expression returns', () => {
  const { root, runtime, run, find } = mount({ x: X }, { x: 2 });
  const failed = { reported: ['error write readOnly'], thrown: ['readOnly'] };
  expect(run(() => dispatchSetValue(find('/k'), 1))).toEqual(failed);
  expect(root.__outputValue__).toEqual({ k: 1, x: 2 });
  const passed = { reported: [], thrown: [] };
  expect(run(() => dispatchSetValue(find('/h'), 1))).toEqual(passed);
  expect(readFlags(find('/x'))).toEqual([true, true, false]);
  expect(runtime.diagnostics).toEqual({ status: 'stable' });
  // It failed again: the flag is the one of a field that states none, not the one before.
  expect(run(() => dispatchSetValue(find('/h'), undefined))).toEqual(failed);
  expect(readFlags(find('/x'))).toEqual(UNSTATED);
});

it('goes by the origin: a reset of the form is a load, one of a part is a write', () => {
  const { root, run, find } = mount({ x: X }, { x: 2 });
  expect(run(() => dispatchResetForm(root, { x: 3 }))).toEqual({
    reported: ['error load readOnly'],
    thrown: [],
  });
  expect(root.__outputValue__).toEqual({ x: 3 });
  expect(run(() => dispatchResetSubtree(find('/x')))).toEqual({
    reported: ['error write readOnly'],
    thrown: ['readOnly'],
  });
});
