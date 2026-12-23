import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { FieldNode } from '@/schema-form/core/surface';

import { nodeFromJSONSchema } from '../../../__tests__/fixtures/nodeFromJSONSchema';
import { applyAnswerStep } from './fixtures/applyAnswerStep';
import {
  type ModelAnswer,
  installAnswerHandlers,
  readModelAnswers,
} from './fixtures/modelAnswers';

/** Spell an own value as the answers do. */
function spell(value: unknown): unknown {
  if (value === undefined) return '~';
  if (Array.isArray(value)) return [value.length];
  return typeof value === 'object' && value !== null ? {} : value;
}
/** Spell a whole value: a vacant position is `"~"`. */
const spellOutput = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value ?? null, (_, item) =>
      Array.isArray(item)
        ? item.map((entry) => (entry === undefined ? '~' : entry))
        : item,
    ),
  );

/** Read every live field by address. */
function readOwn(root: FieldNode): Record<string, unknown> {
  const own: Record<string, unknown> = {};
  const visit = (node: FieldNode): void => {
    for (const child of node.children ?? []) {
      own[child.path] = spell(child.value);
      visit(child);
    }
  };
  visit(root);
  return own;
}

/**
 * Replay a form and name the first difference, or the refusal.
 * @param answer - The form with the answers.
 * @param emptyContainers - Gains the form when an object or array without a value shows an empty container.
 */
function judge(answer: ModelAnswer, emptyContainers: Set<ModelAnswer>): string {
  let root: FieldNode;
  const compare = (index: number): string | undefined => {
    const expected = answer.reads[index]!;
    const own = readOwn(root);
    for (const path of new Set([
      ...Object.keys(expected.own),
      ...Object.keys(own),
    ])) {
      const [given, wanted] = [own[path], expected.own[path]];
      if (JSON.stringify(given) === JSON.stringify(wanted)) continue;
      if (
        wanted === '~' &&
        /^(\{\}|\[0\])$/.test(JSON.stringify(given) ?? '')
      ) {
        emptyContainers.add(answer);
        continue;
      }
      return `${answer.name} input ${index} ${path}: ${JSON.stringify(given)} for ${JSON.stringify(wanted)}`;
    }
    const output = spellOutput(root.outputValue);
    try {
      expect(output).toEqual(expected.output ?? null);
      return undefined;
    } catch {
      return `${answer.name} input ${index} output: ${JSON.stringify(output)} for ${JSON.stringify(expected.output)}`;
    }
  };
  try {
    root = nodeFromJSONSchema({
      jsonSchema: installAnswerHandlers(answer) as any,
      defaultValue: answer.initial as any,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
  } catch (error) {
    const { refusal } =
      (error as { details?: { refusal?: string } }).details ?? {};
    if (refusal) return 'refused ' + refusal;
    return `${answer.name} load: ${(error as Error).message}`;
  }
  let difference = compare(0);
  for (const [index, step] of answer.steps.entries()) {
    if (difference) return difference;
    try {
      applyAnswerStep(root, step);
    } catch (error) {
      return `${answer.name} input ${index + 1}: ${(error as Error).message}`;
    }
    difference = compare(index + 1);
  }
  return difference ?? 'same';
}

/** Forms the engine refuses, by the name of the refusal. */
const REFUSED = {
  array: 1,
  'controls.inject': 268,
  gate: 450,
  nullableObject: 1,
  'options.omitEmpty': 89,
  'options.omitTrailingEmpty': 10,
  overlay: 53,
  ref: 26,
  tuple: 4,
  union: 46,
};

/**
 * Tell whether a form differs because a declared `prefixItems` position holds a field without data: the model has a
 * position only where the array holds one (DECISIONS.md, prefixItems).
 */
const hasEmptyPlace = ({ schema }: ModelAnswer, verdict: string): boolean =>
  JSON.stringify(schema).includes('"prefixItems"') &&
  /^(rows )?\d+ input \d+ \/rows(\/\d+\/sub)*(\/\d+: "~" for undefined|: \[\d+\] for ("~"|\[0\]))$/.test(
    verdict,
  );

/**
 * Forms whose answer waits for a question in OPEN-QUESTIONS.md: how loaded data is first read where the types of
 * declarations differ, and whether a default fills below a source that is no object.
 */
const QUESTIONED = [
  'kinds 47 input 0',
  'kinds 85 input 3',
  'kinds 152 input 0',
  'kinds 206 input 0',
];

it('settles every served form as the model answers', () => {
  const refused: Record<string, number> = {};
  const different: string[] = [];
  let emptyPlaces = 0;
  // The input of an object or array without a value still shows the empty container.
  const emptyContainers = new Set<ModelAnswer>();
  for (const answer of readModelAnswers()) {
    const verdict = judge(answer, emptyContainers);
    if (verdict === 'same') continue;
    if (verdict.startsWith('refused '))
      refused[verdict.slice(8)] = (refused[verdict.slice(8)] ?? 0) + 1;
    else if (hasEmptyPlace(answer, verdict)) emptyPlaces++;
    else different.push(verdict);
  }
  expect({
    different: different.map((verdict) => verdict.split(' ', 4).join(' ')),
    emptyContainers: emptyContainers.size,
    emptyPlaces,
    refused,
  }).toEqual({
    different: QUESTIONED,
    emptyContainers: 232,
    emptyPlaces: 34,
    refused: REFUSED,
  });
});
