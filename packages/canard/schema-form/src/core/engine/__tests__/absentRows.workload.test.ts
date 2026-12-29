import { isDeepStrictEqual } from 'node:util';

import { isPlainObject } from '@winglet/common-utils/filter';
import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { readEffectiveSchema } from '../processes/calculate/processes/reflect/utils/schema/readEffectiveSchema';
import { readBoundEngine } from '../processes/calculate/structures/binding/utils/readBoundEngine';
import { openListsInRows } from './fixtures/absentRows.setup';
import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { divideForms } from './fixtures/divideForms';
import {
  APPLIED,
  applyAndSettle,
} from './fixtures/model-answers/applyAndSettle';
import {
  type ModelAnswer,
  createAnswerSchema,
  readBoundaryAnswers,
} from './fixtures/modelAnswers';
import { readRefusal } from './fixtures/readRefusal';
import { switchOffRowPieces } from './fixtures/switchOffRowPieces';

type Schema = Record<string, unknown>;

/** Origins of the boundary table whose lists have rows with references, pieces and conditions of every kind. */
const ORIGINS = [
  'alternatives-by-way',
  'chained-settings-review',
  'gate-audit',
  'gate-review',
  'null-piece-reference',
];
/** How a schema is written, and not what it says for a row. The fields of a row are compared apart. */
const WRITTEN: readonly string[] = [
  '$ref',
  'allOf',
  'oneOf',
  'anyOf',
  'if',
  'then',
  'else',
  'controls',
  'properties',
];

/** Give a form an input, which it can also refuse for good where the model does not settle it. */
const give = (run: () => void): unknown =>
  applyAndSettle(run, [...APPLIED, FormErrorCode.BudgetExceeded]);
const readSaid = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(readSaid)
    : typeof value === 'object' && value !== null
      ? Object.fromEntries(
          Object.entries(value)
            .filter(([key]) => !WRITTEN.includes(key))
            .map(([key, each]) => [
              key,
              /^(items|prefixItems|additionalItems)$/.test(key)
                ? readSaid(each)
                : each,
            ]),
        )
      : value;
const open = (answer: ModelAnswer, schema: Schema): FieldNode => {
  const root = buildFieldNodeTree({
    jsonSchema: schema as never,
    defaultValue: structuredClone(answer.initial) as never,
    context: answer.context,
    validator: createTestValidator(),
  }) as unknown as FieldNode;
  give(() => mountFieldNode(root));
  return root;
};
/** Collect the lists below a field; those inside of rows only on demand. */
const listLists = (
  node: FieldNode,
  hasInner: boolean,
): readonly FieldNode[] => [
  ...(node.type === 'array' ? [node] : []),
  ...(node.type === 'array' && !hasInner ? [] : (node.children ?? [])).flatMap(
    (child) => listLists(child as FieldNode, hasInner),
  ),
];
const readPlace = (list: FieldNode, position: number): unknown => {
  // Where a row is there, the node shows it, so what the list says of a new one is read from the facts of the engine.
  const { binding } = readBoundEngine(list as never)!;
  const facts = binding.readings.get(binding.refs.get(list)!)!;
  const { prefixItems, items, additionalItems } = readEffectiveSchema(facts)
    .schema as Schema;
  const [tuple, rest] = Array.isArray(items)
    ? [items, additionalItems]
    : [(prefixItems ?? []) as unknown[], items];
  return position < tuple.length ? tuple[position] : rest;
};

/** What one place of a list shows, beside the row that is there in the other form. */
const compareRow = (
  shown: unknown,
  row: FieldNode,
  hasFields: boolean,
  place: string,
): void => {
  counted.rows++;
  expect(readSaid(shown), place).toEqual(readSaid(row.jsonSchema));
  // A row without an object has no fields that could be there.
  if (!hasFields || row.type !== 'object' || !isPlainObject(row.value)) return;
  const { properties = {} } = shown as { properties?: Schema };
  const fields = (row.children ?? []) as readonly FieldNode[];
  expect(Object.keys(properties), place).toEqual(
    fields.map(({ name }) => name),
  );
  for (const field of fields) {
    counted.fields++;
    compareRow(properties[field.name], field, true, field.path + ' in ' + place);
  }
};

const forms = ORIGINS.flatMap(readBoundaryAnswers).filter(({ schema }) =>
  /"(items|prefixItems)"/.test(JSON.stringify(schema)),
);
const { parts, names, judged } = divideForms(forms, 300);
const counted = { rows: 0, fields: 0, conditional: 0 };

/**
 * The expectation is a row that is there, in the same form with every piece switched off that a value of a row chooses. It
 * uses nothing that shows a row that is not there.
 */
it.each(parts)(
  'shows on a list what holds for every row, from %s on',
  (_, part) => {
    for (const answer of part) {
      const authored = createAnswerSchema(answer) as Schema;
      const switchedOff = switchOffRowPieces(authored);
      if (!switchedOff) continue;
      const { schema, isWhole } = switchedOff;
      let pair: readonly [shown: FieldNode, expected: FieldNode];
      try {
        pair = [open(answer, authored), open(answer, schema)];
      } catch (error) {
        expect(readRefusal(error), String(answer.name)).toBeDefined();
        continue;
      }
      const [shown, expected] = pair;
      const isConditional = JSON.stringify(schema).includes('"active":false');
      const compare = (at: number) => {
        // Pieces of a row can hold formulas and defaults, so the rest of the two forms can part.
        if (!isDeepStrictEqual(shown.value, expected.value)) return;
        // A row that is there is outside of the rows below it, and its pieces are switched off as well.
        for (const list of listLists(shown, !isConditional)) {
          const rows = expected.find(list.path)?.children ?? [];
          for (const row of rows) {
            if (isConditional) counted.conditional++;
            compareRow(
              readPlace(list, Number(row.name)),
              row as FieldNode,
              isWhole,
              `${answer.name}, input ${at}, ${row.path}`,
            );
          }
        }
      };
      compare(0);
      answer.steps.forEach((step, index) => {
        for (const root of pair)
          give(() => applyAnswerStep(root, structuredClone(step)));
        compare(index + 1);
      });
    }
  },
);

it('judged every form once, and rows with and without such pieces', () => {
  expect(judged).toEqual(names);
  expect(counted.rows).toBeGreaterThan(10_000);
  expect(counted.fields).toBeGreaterThan(1_000);
  expect(counted.conditional).toBeGreaterThan(1_000);
});

it('gives each of 64 lists its old object when a condition of the outside returns', () => {
  const { root, lists } = openListsInRows(64);
  const before = lists.map(({ jsonSchema }) => jsonSchema);
  expect(new Set(before.map((shown) => (shown as Schema).items)).size).toBe(64);
  for (const on of [1, 0]) root.find('/on')!.setValue(on as never);
  const renewed = lists.filter(({ jsonSchema }, at) => jsonSchema !== before[at]);
  expect(renewed.map(({ path }) => path)).toEqual([]);
});
