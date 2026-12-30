import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { divideForms } from './fixtures/divideForms';
import {
  APPLIED,
  applyAndSettle,
} from './fixtures/model-answers/applyAndSettle';
import { createAnswerSchema, readBoundaryAnswers } from './fixtures/modelAnswers';
import { readRefusal } from './fixtures/readRefusal';

type Schema = Record<string, unknown>;

/** Origins with fields that come, go and change by conditions, references, handlers, lists and recursion. */
const ORIGINS = [
  'cut-containers',
  'gate-audit',
  'gate-review',
  'handled-regions',
  'leaving-recheck',
  'mixed-kinds',
  'own-name',
];

const give = (run: () => void): unknown =>
  applyAndSettle(run, [...APPLIED, FormErrorCode.BudgetExceeded]);

const { parts, names, judged } = divideForms(
  ORIGINS.flatMap((origin) => readBoundaryAnswers(origin)),
  400,
);
let children = 0;

/** The child itself is the expectation: its parent shows the same object under its name or at its place. */
const compare = (node: FieldNode, form: string): void => {
  const shown = node.jsonSchema as Schema;
  expect(node.jsonSchema, form).toBe(shown);
  const below = (node.children ?? []) as readonly FieldNode[];
  const fields = below.filter(({ type }) => type !== 'virtual');
  if (node.type === 'object' && fields.length)
    expect(Object.keys(shown.properties as Schema), form).toEqual(
      fields.map(({ name }) => name),
    );
  const places = (
    Array.isArray(shown.items) ? shown.items : (shown.prefixItems ?? [])
  ) as unknown[];
  for (const child of fields) {
    children++;
    const place = `${child.path} in ${form}`;
    if (node.type === 'object')
      expect((shown.properties as Schema)[child.name], place).toBe(
        child.jsonSchema,
      );
    else if (node.type === 'array' && Number(child.name) < places.length)
      expect(places[Number(child.name)], place).toBe(child.jsonSchema);
    compare(child, form);
  }
};

it.each(parts)(
  'shows at a parent the object each child shows, after every input, from %s on',
  (_, part) => {
    for (const answer of part) {
      let root: FieldNode;
      try {
        root = buildFieldNodeTree({
          jsonSchema: createAnswerSchema(answer) as never,
          defaultValue: structuredClone(answer.initial) as never,
          context: answer.context,
          validator: createTestValidator(),
        }) as unknown as FieldNode;
        give(() => mountFieldNode(root));
      } catch (error) {
        expect(readRefusal(error), String(answer.name)).toBeDefined();
        continue;
      }
      compare(root, `${answer.name}, load`);
      answer.steps.forEach((step, index) => {
        give(() => applyAnswerStep(root, structuredClone(step)));
        compare(root, `${answer.name}, input ${index + 1}`);
      });
    }
  },
);

it('judged every form once', () => {
  expect(judged).toEqual(names);
  expect(children).toBeGreaterThan(50_000);
});
