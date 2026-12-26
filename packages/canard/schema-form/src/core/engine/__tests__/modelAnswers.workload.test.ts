import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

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

/** Tell whether an error reports only conflicts of types, one or several. */
function isConflict(error: unknown): boolean {
  const { code, details } = error as {
    code?: string;
    details?: { errors?: readonly unknown[] };
  };
  if (code === FormErrorCode.MultipleErrors)
    return details?.errors?.every(isConflict) === true;
  return code === FormErrorCode.SharedNodeConflict;
}

/** Run an input. The report of a conflict of types leaves the input applied, so its values are compared as well. */
function acceptConflict(run: () => void): void {
  try {
    run();
  } catch (error) {
    if (!isConflict(error)) throw error;
  }
}

/**
 * Replay a form and name the first difference, or the refusal.
 * @param answer - The form with the answers.
 */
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
    root = buildFieldNodeTree({
      jsonSchema: installAnswerHandlers(answer) as any,
      defaultValue: answer.initial as any,
      context: answer.context,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
    acceptConflict(() => mountFieldNode(root));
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
      acceptConflict(() => applyAnswerStep(root, step));
    } catch (error) {
      return `${answer.name} input ${index + 1}: ${(error as Error).message}`;
    }
    difference = compare(index + 1);
  }
  return difference ?? 'same';
}

/** Forms the engine refuses, by the name of the refusal. */
const REFUSED = {
  array: 9,
  arrayProperties: 15,
  'controls.inject': 464,
  gate: 209,
  'options.terminal': 195,
  overlay: 10,
  'position-container': 114,
  'position-feeds-items': 76,
  'position-gated-chain': 90,
  'position-reader-inside': 63,
  ref: 53,
  union: 6,
};

/**
 * Forms whose answer the engine does not give yet, deferred in KNOWN-DEFECTS.md.
 */
const DEFERRED = [
  'moved-row-with-list-of-two-fragments input 1 output:',
  'list-over-leaving-object input 2 /c/0:',
  'rows-declared-after-leaving input 2 /s/0:',
  'condition-reads-place-hidden-by-its-fragment input 0 /q:',
  'moved-row-onto-null-row input 2 output:',
  'list-over-leaving-number input 2 /c/0:',
  'rows-written-as-their-list-hides input 2 output:',
  'condition-reads-below-a-number-of-a-fragment input 0 /q:',
  'output-setting-beside-a-reference input 0 output:',
  'rules-read-below-a-number-or-object-that-holds-a-list input 0 /q:',
  'list-written-as-a-number-leaves-and-returns-a-list input 1 /d/0:',
  'undeclared-row-of-a-list-a-number-held input 1 output:',
  'undeclared-row-read-by-the-input-that-writes-it input 1 /o:',
  'row-condition-reads-a-key-beside-another-row-type input 1 /d/0/f:',
  'formula-in-rows-of-a-list-that-loses-its-value input 1 /d:',
  'object-given-a-number-where-nothing-was-declared input 1 /p:',
  'rows-of-a-list-another-type-held input 1 /d/0/g:',
  'row-fragment-applied-as-its-list-hides input 2 /d/0/v:',
  'list-in-a-row-whose-fragment-declares-its-items input 1 output:',
  // The cause of `condition-reads-place-hidden-by-its-fragment`.
  'arrivals 108 input 0',
  'terminals 53 load: UNKNOWN_JSON_SCHEMA',
  // The cause of `rules-read-below-a-number-or-object-that-holds-a-list`.
  'listArrivals 181 input 0',
];

it('settles every served form as the model answers', () => {
  const refused: Record<string, number> = {};
  const different: string[] = [];
  for (const answer of readModelAnswers()) {
    const verdict = judge(answer);
    if (verdict === 'same') continue;
    if (verdict.startsWith('refused '))
      refused[verdict.slice(8)] = (refused[verdict.slice(8)] ?? 0) + 1;
    else different.push(verdict);
  }
  expect({
    different: different.map((verdict) => verdict.split(' ', 4).join(' ')),
    refused,
  }).toEqual({
    different: DEFERRED,
    refused: REFUSED,
  });
});
