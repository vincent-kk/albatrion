import { expect, it } from 'vitest';

import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import { referenceAction } from '../../../__tests__/differential-probe/reference/referenceAction';
import type { ProbeOperation } from '../../../__tests__/differential-probe/types';
import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import type { State } from '../../../__tests__/step-reference/types';
import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

it('compares loads and effective writes from every pinned probe form', () => {
  const provider = ajvConditionProvider();
  const loaded: string[] = [];
  let compared = 0;
  const mismatches: string[] = [];
  const forms = generateCorpus(false);
  for (const form of forms) {
    const operations = form.operations?.slice(0, 2) ?? [];
    const { description, ...structuralSchema } = form.schema;
    const oracleSchema =
      form.name === 'schema-metadata' ? structuralSchema : form.schema;
    let state: State | undefined;
    let saved: unknown;
    const first = {
      kind: 'load',
      value: form.data,
      context: form.context,
    } satisfies ProbeOperation;
    for (const [index, operation] of [first, ...operations].entries()) {
      const referenceOperation =
        'kind' in operation && operation.kind === 'batch'
          ? {
              kind: 'batch' as const,
              writes: operation.writes.map(referenceAction),
            }
          : referenceAction(
              'kind' in operation && operation.kind === 'reload-output'
                ? { kind: 'load', value: saved }
                : operation,
            );
      try {
        const result = recordFirstReferenceSolves(
          () =>
            step(oracleSchema, state, referenceOperation, {
              conditionProvider: provider,
            }),
          (incoming, facts) => {
            const { actual } = expectReferenceState(
              form.schema,
              incoming,
              facts,
              `probe ${form.name} operation ${index}`,
              provider,
            );
            if (index === 0) loaded.push(form.name);
            if (form.name === 'schema-metadata') {
              if (actual.kind !== 'solved')
                throw new Error('Expected complete schema metadata solution');
              expect(
                [...actual.view.fields.values()][0]?.context.jsonSchema,
              ).toMatchObject({ description });
            }
            compared++;
          },
        );
        state = result.state;
        saved = result.readings.get('')?.output;
      } catch (error) {
        mismatches.push(`${form.name} operation ${index}: ${String(error)}`);
        break;
      }
    }
  }
  expect(mismatches).toEqual([]);
  expect(loaded).toEqual(forms.map(({ name }) => name));
  console.log(
    'PROBE_FIRST_SOLVE_COVERAGE',
    JSON.stringify({ loads: loaded.length, compared }),
  );
});
