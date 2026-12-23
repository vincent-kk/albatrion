import { expect, it, vi } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormWarningCode } from '@/schema-form/errors';

import { restateVacantItems } from '../../fixtures/restateVacantItems';
import { equalMisfitWriteCases } from '../equalMisfitWriteCases';
import { step } from '../step';

it.each(
  equalMisfitWriteCases
    // An undefined entry of a handler clears its target, a whole write ends what it covers and leaves out, and a write
    // that reads the same replaces the source. The step reference leaves all three alone.
    .filter(
      ({ title }) =>
        !title.endsWith('injection yields an undefined entry') &&
        !title.startsWith('keeps an unread child') &&
        !title.startsWith('keeps the accepted spelling'),
    )
    .map((scenario) => [scenario.title, scenario] as const),
)('%s', (_title, { schema, load, writes, path, source, misfit }) => {
  const { root, thrownErrors, reports } = startSceneRun({ schema }, load);
  let reference = step(schema, undefined, { kind: 'load', value: load });
  for (const write of writes) {
    const target = root.find(write.path);
    if (!target) throw new Error('Missing target ' + write.path);
    target.setValue(write.value);
    reference = step(schema, reference.state, write);
  }
  const node = root.find(path);
  const reading = reference.readings.get(path);
  expect(thrownErrors).toEqual([]);
  expect(reports.filter(({ code }) => code !== FormWarningCode.Misfit)).toEqual(
    [],
  );
  expect(reference.error).toBeUndefined();
  expect(root.outputValue).toEqual(
    restateVacantItems(reference.readings).get('')?.output,
  );
  expect(node?.value).toEqual(reading?.value);
  expect(reading?.keptSource).toEqual(source);
  expect(reading?.isMisfit === true).toBe(misfit);
  expect([node?.source, node?.isMisfit]).toEqual([source, misfit]);
});

it.each([
  ['', '/n', { n: 'x', k: 1 }],
  ['/box', '/box/n', { box: { n: 'x', k: 1 } }],
])(
  'ends an unread child when "%s" is written its own output',
  (at, path, load) => {
    const fields = { n: { type: 'number' }, k: { type: 'number' } };
    const box = { type: 'object', properties: fields };
    const schema = at ? { type: 'object', properties: { box } } : box;
    const { root } = startSceneRun({ schema }, load);
    const target = at ? root.find(at)! : root;
    const { outputValue } = root;
    target.setValue(target.outputValue);
    const node = root.find(path);
    expect([node?.source, node?.isMisfit]).toEqual([undefined, false]);
    expect(root.outputValue).toEqual(outputValue);
  },
);

it('delivers one change at the number field when undefined clears its misfit', () => {
  const { root } = startSceneRun(
    { schema: { type: 'object', properties: { n: { type: 'number' } } } },
    { n: 'x' },
  );
  const node = root.find('/n')!;
  const listener = vi.fn();
  node.subscribe(listener);
  node.setValue(undefined);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(root.outputValue).toEqual({});
});

it('keeps delivery and revisions unchanged when a handler repeats an unread source', () => {
  const inject = vi.fn(() => ({ '': 'x' }));
  const { root, reports, thrownErrors } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: { n: { type: 'number', controls: { inject } } },
      },
    },
    { n: 'x' },
  );
  const node = root.find('/n')!;
  expect(inject).toHaveBeenCalledTimes(1);
  const listener = vi.fn();
  root.subscribe(listener);
  node.subscribe(listener);
  const revisions = [root.revision(), node.revision()];
  node.setValue('x');
  expect(thrownErrors).toEqual([]);
  expect(reports.map(({ code }) => code)).toEqual([FormWarningCode.Misfit]);
  expect([root.revision(), node.revision()]).toEqual(revisions);
  expect(listener).not.toHaveBeenCalled();
  expect(inject).toHaveBeenCalledTimes(1);
  expect([node.source, node.isMisfit]).toEqual(['x', true]);
});

it('retains the unread source through writes to a detached property', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      n: { type: 'number', controls: { active: '../open === true' } },
    },
  } as const;
  const load = { open: true, n: 'x' };
  const { root, thrownErrors } = startSceneRun({ schema }, load);
  const loaded = step(schema, undefined, { kind: 'load', value: load });
  const instance = loaded.readings.get('/n')!.instance;
  const held = root.find('/n')!;
  root.find('/open')!.setValue(false);
  const closed = step(schema, loaded.state, { path: '/open', value: false });
  expect(root.find('/n')).toBeNull();

  held.setValue(undefined);
  held.setValue(5);
  const echoed = step(schema, closed.state, { path: '/n', value: undefined });
  const refused = step(schema, echoed.state, {
    kind: 'setHeld',
    instance,
    value: 5,
  });
  root.find('/open')!.setValue(true);
  const reopened = step(schema, refused.state, { path: '/open', value: true });
  const field = root.find('/n')!;
  const expected = reopened.readings.get('/n');
  expect(thrownErrors).toEqual([]);
  expect(expected?.keptSource).toBe('x');
  expect(field.source).toBe(expected?.keptSource);
  expect(field.isMisfit).toBe(expected?.isMisfit === true);
});

it.each([5, 'x'])(
  'clears %j when injection yields an undefined entry',
  (source) => {
    const { root, reports, thrownErrors } = startSceneRun(
      {
        schema: {
          type: 'object',
          properties: {
            trigger: {
              type: 'boolean',
              controls: {
                inject: (value: unknown) => ({
                  '/n': value === true ? source : undefined,
                }),
              },
            },
            n: { type: 'number' },
          },
        },
      },
      { trigger: false },
    );
    const field = root.find('/n')!;
    root.find('/trigger')!.setValue(true);
    expect([field.source, field.isMisfit]).toEqual([source, source === 'x']);
    root.find('/trigger')!.setValue(false);
    expect([field.source, field.isMisfit]).toEqual([undefined, false]);
    expect(root.outputValue).toEqual({ trigger: false });
    expect(thrownErrors).toEqual([]);
    expect(
      reports.filter(({ code }) => code !== FormWarningCode.Misfit),
    ).toEqual([]);
  },
);

it('replaces the source of a number with the number written, and tells no one', () => {
  const { root } = startSceneRun(
    { schema: { type: 'object', properties: { n: { type: 'number' } } } },
    { n: '3' },
  );
  const node = root.find('/n')!;
  const listener = vi.fn();
  root.subscribe(listener);
  node.subscribe(listener);
  const revisions = [root.revision(), node.revision()];
  node.setValue(3);
  expect([node.source, node.value]).toEqual([3, 3]);
  expect(listener).not.toHaveBeenCalled();
  expect([root.revision(), node.revision()]).toEqual(revisions);
});
