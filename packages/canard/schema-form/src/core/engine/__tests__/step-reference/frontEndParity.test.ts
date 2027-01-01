import { expect, it } from 'vitest';

import { blueprint } from '../../processes/compile';
import { compileSchema } from './compileSchema';
import { defaultPlacements } from './defaultPlacements';
import { readConstruction } from './engine-readings/fixtures/readConstruction';
import { parityCases } from './front-end-parity/parityCases';
import { readBlueprintDeclarations } from './front-end-parity/readBlueprintDeclarations';
import { readReferenceDeclarations } from './front-end-parity/readReferenceDeclarations';
import { isRecord } from './isRecord';
import { same } from './same';

it('takes the kind of a root without a type from its fields on both sides for each generator seed', () => {
  const forms = parityCases().filter(({ generated }) => generated);
  expect(forms).toHaveLength(800);
  for (const { name, schema } of forms) {
    if (!isRecord(schema)) throw new TypeError('Invalid fixture ' + name);
    const untyped = { ...schema, type: undefined };
    delete untyped.type;
    expect(compileSchema(untyped).staticNodeTypes, name).toEqual(['object']);
    expect(
      readConstruction(() => blueprint(untyped)),
      name,
    ).toEqual(readConstruction(() => blueprint(schema)));
  }
});

it('detects a child control group moved after its competing declarations', () => {
  const schema = defaultPlacements('fields', 'fragment');
  const expected = readBlueprintDeclarations(blueprint(schema)).get('/value');
  const compiled = compileSchema(schema);
  expect(readReferenceDeclarations(compiled).get('/value')).toEqual(expected);

  const group = compiled.properties
    .get('value')
    ?.declarations.find(({ controlGroup }) => controlGroup);
  if (!group) throw new Error('Missing child control group');
  group.rank = [99];
  expect(
    same(readReferenceDeclarations(compiled).get('/value'), expected),
  ).toBe(false);
});
