import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { isDeepSame } from '../processes/calculate/structures/state/utils/values/isDeepSame';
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
/** How a schema is written, and not what it says for a row; `properties` tells the fields of a row and not the row. */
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
  const { prefixItems, items, additionalItems } = list.jsonSchema as Schema;
  const [tuple, rest] = Array.isArray(items)
    ? [items, additionalItems]
    : [(prefixItems ?? []) as unknown[], items];
  return position < tuple.length ? tuple[position] : rest;
};

const forms = ORIGINS.flatMap(readBoundaryAnswers).filter(({ schema }) =>
  /"(items|prefixItems)"/.test(JSON.stringify(schema)),
);
const { parts, names, judged } = divideForms(forms, 300);
const counted = { rows: 0, conditional: 0 };

/**
 * The expectation is a row that is there, in the same form with every piece switched off that a value of a row chooses. It
 * uses nothing that shows a row that is not there.
 */
it.each(parts)(
  'shows on a list what holds for every row, from %s on',
  (_, part) => {
    for (const answer of part) {
      const authored = createAnswerSchema(answer) as Schema;
      const schema = switchOffRowPieces(authored);
      if (!schema) continue;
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
        if (!isDeepSame(shown.value, expected.value)) return;
        // A row that is there is outside of the rows below it, and its pieces are switched off as well.
        for (const list of listLists(shown, !isConditional)) {
          const rows = expected.find(list.path)?.children ?? [];
          for (const row of rows) {
            counted.rows++;
            if (isConditional) counted.conditional++;
            expect(
              readSaid(readPlace(list, Number(row.name))),
              `${answer.name}, input ${at}, ${row.path}`,
            ).toEqual(readSaid(row.jsonSchema));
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
  expect(counted.conditional).toBeGreaterThan(1_000);
});
