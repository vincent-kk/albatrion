import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { type FieldNode, mountFieldNode } from '@/schema-form/core/surface';

import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { divideForms } from './fixtures/divideForms';
import { applyAndSettle } from './fixtures/model-answers/applyAndSettle';
import { type ModelAnswer, readBoundaryAnswers } from './fixtures/modelAnswers';
import { openAnswerForm } from './fixtures/openAnswerForm';
import { readGivenValue } from './fixtures/readGivenValue';

/** The field of the forms that takes values of several kinds. */
const FIELD = '/p';

/**
 * List the places at which the validator finds fault: every address that the form ever shows at the field and below it, and a name that
 * no declaration has. The verdict is always the same, so only the nodes decide who shows it.
 */
const listFaults = ({ reads }: ModelAnswer): readonly string[] => [
  ...new Set(
    reads
      .flatMap(({ own }) => Object.keys(own))
      .filter((path) => path === FIELD || path.startsWith(FIELD + '/')),
  ),
  FIELD + '/unknown',
];

/** Open a form with some data and let the validator judge it once. */
const openJudged = async (form: ModelAnswer, initial: unknown) => {
  const issues = listFaults(form).map((dataPath) => ({
    dataPath,
    message: dataPath,
  }));
  const root = openAnswerForm(
    { ...form, initial },
    {
      validator: { ...createTestValidator(), compile: () => () => issues },
    },
  );
  // `boundaryAnswers.workload.test.ts` judges which forms may be refused.
  if (typeof root === 'string') return undefined;
  applyAndSettle(() => mountFieldNode(root as any));
  await root.validate();
  return root;
};

/** Read which errors the field and the nodes below it show, by their address, as far as a verdict goes on. */
const readErrors = (root: FieldNode, isInForce = (_path: string) => true) => {
  const shown: Record<string, readonly (readonly string[])[]> = {};
  const visit = (node: FieldNode): void => {
    const { path, errors, unboundErrors, children } = node;
    shown[path] = [errors, unboundErrors].map((list) =>
      list.map(({ dataPath }) => dataPath).filter(isInForce),
    );
    for (const child of children ?? []) visit(child as FieldNode);
  };
  const field = root.find(FIELD);
  if (field) visit(field as FieldNode);
  return shown;
};

// A handler writes by what it saw before, which a form opened anew has not seen.
const { parts, names, judged } = divideForms(
  ['several-kinds', 'mixed-branches', 'partners']
    .flatMap((origin) => readBoundaryAnswers(origin))
    .filter(({ inject }) => !inject),
  100,
);

/**
 * Inputs that turn the field, and those of them after which a form opened anew has the same value. The verdict of a place ends with the
 * first input after which no node of the new form shows it, so every input asks a new form.
 */
const inputs = { turned: 0, compared: 0 };

it.each(parts)(
  'go to the fields that edit the value now after every turn, from %s on',
  async (_first, part) => {
    const different: unknown[] = [];
    for (const form of part) {
      const root = await openJudged(form, structuredClone(form.initial));
      if (!root) continue;
      let inForce = Object.values(readErrors(root)).flat(2);
      for (const [index, step] of form.steps.entries()) {
        const before = root.find(FIELD);
        const strategy = before?.strategy;
        applyAndSettle(() => applyAnswerStep(root, structuredClone(step)));
        const after = root.find(FIELD);
        if (!before || !after) break;
        const isTurned = before !== after || strategy !== after.strategy;
        if (isTurned) inputs.turned++;
        const other = await openJudged(form, structuredClone(readGivenValue(root)));
        if (!other) continue;
        // Without the new form nobody tells which verdicts have ended here, so nothing after this input can be judged.
        if (JSON.stringify(other.value) !== JSON.stringify(root.value)) break;
        if (isTurned) inputs.compared++;
        const edited = Object.values(readErrors(other)).flat(2);
        inForce = inForce.filter((path) => edited.includes(path));
        const shown = readErrors(root);
        const anew = readErrors(other, (path) => inForce.includes(path));
        if (JSON.stringify(shown) !== JSON.stringify(anew))
          different.push([form.name, index, shown, anew]);
      }
    }
    expect(different).toEqual([]);
  },
);

/** Collected by the tests above, so it holds only when all of them run. */
it('compares every form once, and nearly all its turns', () => {
  expect(judged).toEqual(names);
  expect(inputs.turned).toBeGreaterThan(names.length);
  expect(inputs.compared / inputs.turned).toBeGreaterThan(0.93);
});
