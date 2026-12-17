import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { FormErrorCode } from '@/schema-form/errors';

import { settlementScenes } from '../../../../__tests__/boundary-scenes/fixtures/scenes/settlement';
import { ABSENT } from '../../../../__tests__/boundary-scenes/fixtures/types';
import { runSceneSteps } from '../../../../__tests__/boundary-scenes/fixtures/utils/runSceneSteps';

it('applies the departure replacement when a live field leaves through a throwing gate', async () => {
  const scene = {
    schema: {
      type: 'object',
      properties: {
        gate: { type: 'string' },
        branch: {
          type: 'string',
          controls: {
            active: '@.permit(../gate)',
            inactiveValue: 'replacement',
          },
        },
      },
    },
    load: { gate: 'fail', branch: 'held' },
    context: {
      permit: (value: unknown) => {
        if (value === 'fail' || value === 'still fails')
          throw new Error('gate failure');
        return value === 'on';
      },
    },
    steps: [
      { note: 'failed load' },
      { set: '/gate', value: 'on' },
      { note: 'successful gate' },
      { set: '/gate', value: 'fail' },
      { note: 'failed departure' },
      { set: '/gate', value: 'still fails' },
    ],
    probes: ['find /branch', 'inactive /branch', 'thrown', 'reports'],
    modes: ['sequential'],
    id: 'gate-failure',
    origin: 'Gate failures at mount and after admission',
  } satisfies Parameters<typeof runSceneSteps>[0];
  const { observation } = await runSceneSteps(scene, false);
  expect(observation).toMatchObject({
    'failed load: find /branch': false,
    'successful gate: find /branch': true,
    'failed departure: find /branch': false,
    'failed departure: inactive /branch': ['replacement'],
    'find /branch': false,
    'inactive /branch': ['replacement'],
    thrown: [
      `load ${FormErrorCode.ExpressionThrew}`,
      `3 ${FormErrorCode.ExpressionThrew}`,
      `5 ${FormErrorCode.ExpressionThrew}`,
    ],
  });
  expect(observation.reports).toEqual([
    `error ${FormErrorCode.ExpressionThrew} load`,
    `error ${FormErrorCode.ExpressionThrew} write`,
    `error ${FormErrorCode.ExpressionThrew} write`,
  ]);
});

it('keeps a held formula value and discards a throwing handler while other rules write', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      input: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) => {
            if (value === 'fail') throw new Error('handler failure');
            return { '/log': value };
          },
        },
      },
      computed: {
        type: 'string',
        controls: {
          derived:
            '(../input) === "fail" ? (() => { throw Error("formula failure"); })() : ../input',
        },
      },
      log: { type: 'string' },
      receipt: {
        type: 'string',
        controls: { derived: '../input' },
      },
    },
  });
  root.setValue({ input: 'first' });
  expect(() => root.find('/input')?.setValue('fail')).toThrow();
  expect(root.outputValue).toEqual({
    input: 'fail',
    computed: 'first',
    log: 'first',
    receipt: 'fail',
  });
  root.find('/input')?.setValue('next');
  expect(root.outputValue).toEqual({
    input: 'next',
    computed: 'next',
    log: 'next',
    receipt: 'next',
  });
});

it('retries a still-throwing gate on a write outside its reads', async () => {
  const scene = {
    schema: {
      type: 'object',
      properties: {
        gate: { type: 'string' },
        branch: { type: 'string', controls: { active: '@.permit(../gate)' } },
        unrelated: { type: 'number' },
      },
    },
    load: { gate: 'fail', branch: 'held', unrelated: 0 },
    context: {
      permit: (value: unknown) => {
        if (value === 'fail') throw new Error('gate failure');
        return true;
      },
    },
    steps: [{ set: '/unrelated', value: 1 }],
    probes: [
      'find /branch',
      'inactive /branch',
      'value /unrelated',
      'thrown',
      'reports',
      'status',
    ],
    modes: ['sequential'],
    id: 'retry-failed-gate-on-unrelated-write',
    origin: 'A surviving declaration failure is reported on every operation',
  } satisfies Parameters<typeof runSceneSteps>[0];
  const { observation } = await runSceneSteps(scene, false);
  expect(observation).toMatchObject({
    'find /branch': false,
    'inactive /branch': ['held'],
    'value /unrelated': 1,
    thrown: [
      `load ${FormErrorCode.ExpressionThrew}`,
      `0 ${FormErrorCode.ExpressionThrew}`,
    ],
    reports: [
      `error ${FormErrorCode.ExpressionThrew} load`,
      `error ${FormErrorCode.ExpressionThrew} write`,
    ],
    status: 'degraded',
  });
});

const throwingScenes = settlementScenes.filter(
  ({ id }) =>
    id.includes('root-gate-throws') ||
    id.endsWith('derived-reevaluates-successfully-after-a-default'),
);

it.each(throwingScenes)('records the engine outcome of $id', async (scene) => {
  const { observation } = await runSceneSteps(scene, false);
  const isFormula = scene.id.includes('derived-reevaluates');
  const isAbsent = scene.id.includes('stays-absent');
  const hasError = isAbsent;
  expect(observation).toStrictEqual({
    ...(isFormula
      ? { 'value /a': 'B', 'value /b': 'B' }
      : {
          'value /f': isAbsent ? undefined : 'B',
          'value /sub/x': isAbsent ? ABSENT : 'y',
        }),
    thrown: hasError ? [`load ${FormErrorCode.ExpressionThrew}`] : [],
    reports: hasError ? [`error ${FormErrorCode.ExpressionThrew} load`] : [],
    status: hasError ? 'degraded' : 'stable',
  });
});
