import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { FieldNode } from '@/schema-form/core/surface';
import { SetValueOption } from '@/schema-form/core/surface';

import { nodeFromJSONSchema } from '../../../__tests__/fixtures/nodeFromJSONSchema';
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

/** Apply a step through the public nodes. An address without a live node takes no input. */
function applyStep(root: FieldNode, step: Record<string, unknown>): void {
  const [mode, argument] = Object.entries(step)[0]!;
  if (mode === 'merge' || mode === 'overwrite')
    return void root.setValue(
      argument,
      mode === 'merge' ? SetValueOption.Merge : SetValueOption.Overwrite,
    );
  const [target, ...args] = argument as [
    string | (string | number)[],
    ...unknown[],
  ];
  const node: any = root.find('/' + [target].flat().join('/'));
  if (!node) return;
  if (mode === 'set') node.setValue(args[0]);
  else if (mode === 'delete') node.setValue(undefined);
  else node[mode](...args);
}

/** Replay a form and name the first difference, or the refusal. */
function judge(answer: ModelAnswer): string {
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
      // The input of an object or array without a value still shows the empty container.
      if (wanted === '~' && /^(\{\}|\[0\])$/.test(JSON.stringify(given) ?? ''))
        continue;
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
      applyStep(root, step);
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
  gate: 398,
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
  /^\d+ input \d+ \/rows(\/\d+: "~" for undefined|: \[\d+\] for "~")$/.test(
    verdict,
  );

it('settles every served form as the model answers', () => {
  const refused: Record<string, number> = {};
  const different: string[] = [];
  let emptyPlaces = 0;
  for (const answer of readModelAnswers()) {
    const verdict = judge(answer);
    if (verdict === 'same') continue;
    if (verdict.startsWith('refused '))
      refused[verdict.slice(8)] = (refused[verdict.slice(8)] ?? 0) + 1;
    else if (hasEmptyPlace(answer, verdict)) emptyPlaces++;
    else different.push(verdict);
  }
  expect({ different, emptyPlaces, refused }).toEqual({
    different: [],
    emptyPlaces: 2,
    refused: REFUSED,
  });
});
