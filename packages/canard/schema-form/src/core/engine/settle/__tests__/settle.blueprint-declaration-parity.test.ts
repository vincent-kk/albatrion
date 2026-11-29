import { expect, it } from 'vitest';

import { compileSchema } from '../../__tests__/step-reference/compileSchema';
import { annotateGeneratedSchema } from '../../__tests__/step-reference/front-end-parity/annotateGeneratedSchema';
import type { DeclarationObservation } from '../../__tests__/step-reference/front-end-parity/declarationObservation';
import { parityCases } from '../../__tests__/step-reference/front-end-parity/parityCases';
import { readBlueprintDeclarations } from '../../__tests__/step-reference/front-end-parity/readBlueprintDeclarations';
import { readReferenceDeclarations } from '../../__tests__/step-reference/front-end-parity/readReferenceDeclarations';
import { isRecord } from '../../__tests__/step-reference/isRecord';
import { same } from '../../__tests__/step-reference/same';
import { blueprint } from '../../blueprint';
import { getIfGateReadNames } from '../utils/gates/predicates/getIfGateReadNames';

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

/**
 * Compares authored declaration kinds, addressed groups, reads and relative order.
 * Generated forms receive explicit types, so both rows read type from the same schema
 * without testing type decisions. The comparison omits watch and virtual views.
 * It checks injectTo presence without observing write destinations or handler reads.
 */
it('compares declaration kinds, targets, dependency lists and order across generated forms and scenes', () => {
  const differences: Difference[] = [];
  for (const { name, schema, generated } of parityCases()) {
    if (!isRecord(schema)) throw new TypeError('Invalid fixture ' + name);
    const authored = generated ? annotateGeneratedSchema(schema) : schema;
    const analysis = blueprint(authored);
    const expected = readBlueprintDeclarations(analysis, getIfGateReadNames);
    const actual = readReferenceDeclarations(compileSchema(authored));
    for (const path of new Set([...expected.keys(), ...actual.keys()]))
      if (!same(actual.get(path), expected.get(path)))
        differences.push({
          name,
          path,
          reference: actual.get(path),
          engine: expected.get(path),
        });
  }
  expect(differences).toEqual([]);
});
