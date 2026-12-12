import { writeFileSync } from 'node:fs';
import { inspect } from 'node:util';

import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { step } from '@/schema-form/core/engine/__tests__/step-reference/step';

import { blueprint } from '../../blueprint';
import { describeBlueprint } from '../../settle/blueprintInput';
import { compileFormInput } from '../../settle/propagation/graph';
import { createForm } from '../../settle/propagation/operation/utils/createForm';
import { write } from '../../settle/propagation/operation/utils/inputs/write';
import { findOccurrence } from '../../settle/propagation/utils/address/findOccurrence';
import { buildOutput } from '../../settle/propagation/utils/readings/buildOutput';

it('observes the result of writing a Date to an object field with children', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'number', default: 1 },
      h: {
        type: 'object',
        properties: {
          i: { type: 'string' },
          j: { type: 'number', controls: { derived: '(../../a ?? 0) + 1' } },
        },
      },
    },
  };
  const value = new Date(0);
  const { root, thrownErrors } = startSceneRun({ schema }, {});
  expect(thrownErrors).toEqual([]);
  const field = root.find('/h');
  if (!field) throw new Error('Missing product /h');
  field.setValue(value);

  const before = step(schema, undefined, { kind: 'load', value: {} });
  const after = step(schema, before.state, { path: '/h', value });
  expect(after.error).toBeUndefined();
  const reference = after.readings.get('/h');
  if (!reference) throw new Error('Missing reference /h');

  const compiled = compileFormInput(describeBlueprint(blueprint(schema)));
  if (typeof compiled === 'string') throw new Error(compiled);
  const form = createForm(compiled.graph, {}, {});
  const h = findOccurrence(form, '/h');
  const a = findOccurrence(form, '/a');
  if (h === null || a === null) throw new Error('Missing copy fields');
  write(form, h, value);
  const firstWrite = {
    product: field.value,
    productOutput: field.outputValue,
    reference: reference.value,
    referenceOutput: reference.output,
    solved: form.solved[h],
    buildOutput: buildOutput(form, h),
  };
  write(form, a, 3);
  writeFileSync(new URL('../t2-date-values.txt', import.meta.url), inspect({
    ...firstWrite,
    copyAfterAWrite: form.solved[h],
  }) + '\n');
});
