import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { LoadProtection } from '../../types/sourceState';
import { solve } from '../solve';
import { projectField } from '../utils/projection/projectField';
import { makeSolveInput } from './makeSolveInput';

it('reads completed default places without keeping the just-finished solve input', () => {
  const schema = {
    type: 'object',
    properties: { count: { type: 'integer', default: 7 } },
  } as const;
  const value = {};
  const base = makeSolveInput(schema, value);
  const load: LoadProtection = {
    scopes: [[]],
    anchors: [
      {
        source: { slot: '', path: [], value, template: base.blueprint.root.id },
        origin: { kind: 'input' },
      },
    ],
  };
  let canReadInput = true;
  const actual = solve({
    ...base,
    get load() {
      if (!canReadInput) throw Error('Completed view reread the Solve input');
      return load;
    },
  });
  canReadInput = false;
  if (actual.kind !== 'solved') throw Error('Expected a complete solution');
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(actual.view.defaultPlaces).toMatchObject([
    {
      path: ['count'],
      value: reference.readings.get('/count')?.value,
      isEffective: true,
    },
  ]);
});

it('keeps completed projection records free of working-store readers', () => {
  const schema = {
    type: 'object',
    properties: { x: { type: 'integer' } },
  } as const;
  const value = { x: 7 };
  const input = makeSolveInput(schema, value);
  const projected = projectField(
    {
      input,
      expressions: new Map(),
      schemaMemo: new WeakMap(),
      arrayPositions: new Map(),
      recursivePositions: new Map(),
      folds: new Map(),
      decisions: new Map(),
      computed: new Map(),
      tupleEvaluations: new Map(),
    },
    input.blueprint.root,
    [],
  );
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(projected.output).toEqual(reference.readings.get('')?.output);
  expect(
    Object.values(projected).filter((value) => typeof value === 'function'),
  ).toEqual([]);
});
