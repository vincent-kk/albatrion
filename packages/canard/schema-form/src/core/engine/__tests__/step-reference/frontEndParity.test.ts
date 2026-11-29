import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint/blueprint';
import type { BlueprintDiagnostic } from '../../blueprint/types/blueprint';
import { OutsideReferenceError } from './OutsideReferenceError';
import { compileSchema } from './compileSchema';
import { defaultPlacements } from './defaultPlacements';
import { annotateGeneratedSchema } from './front-end-parity/annotateGeneratedSchema';
import type { DeclarationObservation } from './front-end-parity/declarationObservation';
import { parityCases } from './front-end-parity/parityCases';
import { readBlueprintDeclarations } from './front-end-parity/readBlueprintDeclarations';
import { readReferenceDeclarations } from './front-end-parity/readReferenceDeclarations';
import { isRecord } from './isRecord';
import { same } from './same';
import { expectedClasses } from './scene-comparison/expectedClasses';
import { stripUnsetValue } from './scene-comparison/stripUnsetValue';

/** A mismatch at a concrete field or a parameterized item occurrence. */
interface Difference {
  /** Reproducible generator seed or authored scene. */
  name: string;
  /** Data address of the field under comparison. */
  path: string;
  /** Engine blueprint record. */
  engine?: DeclarationObservation[];
  /** Independent reference record. */
  reference?: DeclarationObservation[];
}

/** Catalogue forms classified `unset`; they author `unsetValue`, which the reference rejects. */
const unsetForms = new Set(
  expectedClasses.flatMap((row) => {
    const [file, line, , classification] = row.split(' | ');
    return classification === 'unset' ? [file + ' | ' + line] : [];
  }),
);

it('records the engine’s missing root kind for each unannotated reference generator seed', () => {
  const forms = parityCases().filter(({ generated }) => generated);
  expect(forms).toHaveLength(800);
  for (const { name, schema } of forms) {
    if (!isRecord(schema)) throw new TypeError('Invalid fixture ' + name);
    expect(() => compileSchema(schema), name).not.toThrow();
    const diagnostics: BlueprintDiagnostic[] = [];
    expect(
      () =>
        blueprint(schema, {
          collect: (diagnostic) => diagnostics.push(diagnostic),
        }),
      name,
    ).toThrow();
    expect(
      diagnostics.filter(({ level }) => level === 'error'),
      name,
    ).toEqual([
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        schemaPath: '#',
      }),
    ]);
  }
});

/**
 * Compares authored declaration kinds, addressed groups, reads and relative order.
 * Generated forms receive explicit types, so both rows read type from the same schema
 * without testing type decisions. The comparison omits watch and virtual views.
 * It checks injectTo presence without observing write destinations or handler reads.
 */
it('compares declaration kinds, targets, dependency lists and order across generated forms and scenes', () => {
  const differences: Difference[] = [];
  const observedUnsetForms: string[] = [];
  for (const { name, schema, generated } of parityCases()) {
    if (!isRecord(schema)) throw new TypeError('Invalid fixture ' + name);
    const authored = generated ? annotateGeneratedSchema(schema) : schema;
    const analysis = blueprint(authored);
    const hasRemovedControl = unsetForms.has(name);
    if (hasRemovedControl) {
      expect(() => compileSchema(authored), name).toThrow(
        new OutsideReferenceError('unsetValue'),
      );
      observedUnsetForms.push(name);
    }
    const referenceSchema = hasRemovedControl
      ? stripUnsetValue(authored).schema
      : authored;
    const expected = readBlueprintDeclarations(analysis);
    const actual = readReferenceDeclarations(compileSchema(referenceSchema));
    for (const path of new Set([...expected.keys(), ...actual.keys()]))
      if (!same(actual.get(path), expected.get(path)))
        differences.push({
          name,
          path,
          reference: actual.get(path),
          engine: expected.get(path),
        });
  }
  expect([...observedUnsetForms].sort()).toEqual([...unsetForms].sort());
  expect(differences).toEqual([]);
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
