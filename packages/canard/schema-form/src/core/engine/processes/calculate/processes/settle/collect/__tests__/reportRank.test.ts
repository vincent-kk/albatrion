import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import { mount, NUMBER, run } from '../../operate/utils/__tests__/fixtures/drawnInputs';
import { nameClause, orderByRule, type WrittenSchema } from './fixtures/orderByRule';

/**
 * The model does not tell the order of reports, so no answer table can judge it. These forms of the boundary table have two
 * or more handlers whose ranks depend on the way in effect; here a formula that throws stands in place of each handler. Left
 * out are three that spell their conditions as tags for the engine: `ctrl/…` holds the same forms without them.
 */
interface Form {
  readonly name: string;
  readonly schema: WrittenSchema;
  readonly initial: Record<string, unknown>;
  readonly steps: readonly { readonly overwrite?: Record<string, unknown> }[];
  readonly inject: Readonly<Record<string, unknown>>;
}
const TABLE = fileURLToPath(
  new URL('../../../../../../../../../tools/model-scenes/boundary-answers.jsonl', import.meta.url),
);
const FORMS = readFileSync(TABLE, 'utf8')
  .split('\n')
  .filter((line) => /^\{"name":"(handlers-by-way|placed-handlers-review)\//.test(line))
  .map((line): Form => JSON.parse(line))
  .filter((form) => !('engineSchema' in form));

/** Put a formula that throws while `go` is 1 where the form has a handler. */
function failInstead({ schema, inject }: Form): WrittenSchema {
  const copy = JSON.parse(JSON.stringify(schema));
  copy.properties = { ...copy.properties, go: NUMBER };
  for (const address of Object.keys(inject)) {
    const steps = address.split('/').slice(1);
    const at = steps.reduce((node, step) => node[step], copy);
    at.controls = { derived: '#/go === 1 ? JSON.parse("{") : 0' };
  }
  return copy;
}

/** Let every rule throw and list the failures as they are told. */
function listFailures(schema: WrittenSchema, value: Record<string, unknown>): string[] {
  const form = mount(compileForm(schema as Parameters<typeof compileForm>[0]), value);
  const outcome = run(form, {
    kind: 'write',
    origin: 'call',
    mode: 'replace',
    target: { segments: ['go'] },
    value: 1,
  } satisfies OperationInput);
  if (outcome.kind !== 'settled') throw new Error(outcome.kind);
  return outcome.reports.flatMap((report) =>
    'host' in report ? [nameClause(report.host.path, report.schemaPath ?? '')] : [],
  );
}

it('finds the forms in the table', () => {
  expect(FORMS.length).toBeGreaterThanOrEqual(151);
});

it.each(FORMS.map((form) => [form.name, form] as const))(
  'tells the failures in the order the declarations are written: %s',
  (_, form) => {
    const schema = failInstead(form);
    const values = [
      form.initial,
      ...form.steps.flatMap(({ overwrite }) => (overwrite ? [overwrite] : [])),
    ];
    for (const value of values) {
      const given = { ...value, go: 0 };
      const told = listFailures(schema, given);
      expect(told).toEqual(orderByRule(schema, given, told));
    }
  },
);
