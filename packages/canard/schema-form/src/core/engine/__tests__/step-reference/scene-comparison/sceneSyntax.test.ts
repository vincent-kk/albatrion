import { expect, it } from 'vitest';

import {
  controlsScenarios,
  structureFeatureScenarios,
} from '@aileron/schema-form-scenarios';

import { readScenario } from './readScenario';

it('reads an authored exit predicate against the previous live commit', () => {
  const scenario = controlsScenarios.find(
    ({ name }) => name === 'controls.expression-exit-previous-commit',
  );
  if (!scenario) throw Error('Missing previous-commit exit scene');
  expect(
    readScenario(scenario).map(({ probe, reference }) => [probe, reference]),
  ).toEqual([
    ['shape /secret', 'absent'],
    ['values /secret', undefined],
    ['outputValue', { shown: true }],
  ]);
});

it('keeps undeclared object keys opaque under additionalProperties', () => {
  const scenario = structureFeatureScenarios.find(
    ({ name }) => name === 'structure.object-properties-extras',
  );
  if (!scenario) throw Error('Missing opaque object keys scene');
  const readings = readScenario(scenario);
  expect(
    readings
      .filter(({ probe }) => probe === 'outputValue')
      .map(({ reference }) => reference),
  ).toEqual([
    { name: 'Lee', meta: { tag: 't', note: 'x' } },
    { name: 'Lee', meta: { tag: 't' }, stray: 1 },
    { meta: { tag: 't' }, stray: 1 },
    { meta: { tag: 't2', note: 'y', more: 'z' }, stray: 1 },
    { meta: { tag: 't2', bad: 3 }, stray: 1 },
  ]);
  expect(
    readings.filter(({ classification }) => classification === 'differs'),
  ).toEqual([]);
  expect(
    readings
      .filter(({ classification }) => classification === 'outside')
      .map(({ probe }) => probe),
  ).toEqual([
    'errors ',
    'errors /meta',
    'errors ',
    'errors /name',
    'errors /meta',
    'errors /meta',
    'errors /meta/tag',
  ]);
});
