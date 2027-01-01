import { expect, it } from 'vitest';

import { type FieldNode, mountFieldNode } from '@/schema-form/core/surface';

import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { divideForms } from './fixtures/divideForms';
import { applyAndSettle } from './fixtures/model-answers/applyAndSettle';
import { type ModelAnswer, readBoundaryAnswers } from './fixtures/modelAnswers';
import { openAnswerForm } from './fixtures/openAnswerForm';
import { readGivenValue } from './fixtures/readGivenValue';

/** Open a form with some data. */
const open = (form: ModelAnswer, initial: unknown): FieldNode | undefined => {
  const root = openAnswerForm({ ...form, initial });
  // `boundaryAnswers.workload.test.ts` judges which forms may be refused.
  if (typeof root === 'string') return undefined;
  applyAndSettle(() => mountFieldNode(root as any));
  return root;
};

/** Read what every node shows, by its address. */
const readNodes = (root: FieldNode) => {
  const nodes: Record<string, unknown> = {};
  const visit = (node: FieldNode): void => {
    const { path, type, strategy, children, jsonSchema } = node;
    nodes[path] = [
      type,
      strategy,
      children?.map(({ name }) => name),
      typeof jsonSchema === 'object' && jsonSchema.type,
    ];
    for (const child of children ?? []) visit(child as FieldNode);
  };
  visit(root);
  return nodes;
};

// A handler writes by what it saw before, which a form opened anew has not seen.
const { parts, names, judged } = divideForms(
  ['several-kinds', 'mixed-branches', 'partners']
    .flatMap((origin) => readBoundaryAnswers(origin))
    .filter(({ inject }) => !inject),
  100,
);

/**
 * A new form has another value where the turned one has used up a default, keeps a key beside a hidden field of its name, or was given what
 * the form itself cannot read. Those inputs are not compared.
 */
const inputs = { all: 0, compared: 0 };

it.each(parts)(
  'have the nodes of a form opened with the same value after every input, from %s on',
  (_first, part) => {
    const different: unknown[] = [];
    for (const form of part) {
      const root = open(form, structuredClone(form.initial));
      if (!root) continue;
      for (const [index, step] of form.steps.entries()) {
        applyAndSettle(() => applyAnswerStep(root, structuredClone(step)));
        const nodes = readNodes(root);
        const other = open(form, structuredClone(readGivenValue(root)))!;
        const anew = readNodes(other);
        inputs.all++;
        if (JSON.stringify(other.value) !== JSON.stringify(root.value)) continue;
        inputs.compared++;
        // What a hidden field keeps is not in the value, so only the addresses of both are compared.
        for (const [path, shown] of Object.entries(nodes))
          if (path in anew && JSON.stringify(shown) !== JSON.stringify(anew[path]))
            different.push([form.name, index, path, shown, anew[path]]);
      }
    }
    expect(different).toEqual([]);
  },
);

/** Collected by the tests above, so it holds only when all of them run. */
it('compares every form once, and nearly all its inputs', () => {
  expect(judged).toEqual(names);
  expect(inputs.compared / inputs.all).toBeGreaterThan(0.93);
});
