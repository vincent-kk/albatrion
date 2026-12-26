import { isDeepStrictEqual } from 'node:util';

import { isArray } from '@winglet/common-utils/filter';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { applyAnswerStep } from './applyAnswerStep';
import { type ModelAnswer, installAnswerHandlers } from './modelAnswers';

/** The load has index zero. An absent field differs from a live field whose value is "~". */
export interface Difference {
  readonly kind: 'different';
  readonly index: number;
  readonly path: string;
  readonly model: unknown;
  readonly engine: unknown;
  readonly error?: string;
}

/** Refusals have a name, while unexpected errors are differences at the input that raised them. */
type Verdict =
  | Difference
  | { kind: 'same' }
  | { kind: 'refused'; refusal: string };

/** Spell an own value as the answers do. */
function spell(value: unknown): unknown {
  if (value === undefined) return '~';
  if (isArray(value)) return [value.length];
  return typeof value === 'object' && value !== null ? {} : value;
}
/** Spell a whole value: a vacant position is `"~"`. */
const spellOutput = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value ?? null, (_, item) =>
      isArray(item)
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

/** Compare the load or one accepted input, keeping the first divergent live field before checking the output. */
function compare(
  root: FieldNode,
  expected: ModelAnswer['reads'][number],
  index: number,
): Difference | undefined {
  const own = readOwn(root);
  for (const path of new Set([
    ...Object.keys(expected.own),
    ...Object.keys(own),
  ])) {
    const model = expected.own[path];
    const engine = own[path];
    if (!isDeepStrictEqual(engine, model))
      return {
        kind: 'different',
        index,
        path,
        model: model === undefined ? { absent: true } : model,
        engine: engine === undefined ? { absent: true } : engine,
      };
  }
  const engine = spellOutput(root.outputValue);
  const model = expected.output ?? null;
  if (!isDeepStrictEqual(engine, model))
    return { kind: 'different', index, path: 'output', engine, model };
  return undefined;
}

/**
 * Judge a complete record without deriving any expectation from the engine.
 * @param answer - One model reading per input, including the initial load.
 * @returns The first difference, a named refusal, or agreement on every reading.
 */
export function judgeModelAnswer(answer: ModelAnswer): Verdict {
  if (answer.reads.length !== answer.steps.length + 1)
    throw new Error(`Incomplete model answer for ${answer.name}`);
  let index = 0;
  try {
    const root = buildFieldNodeTree({
      jsonSchema: installAnswerHandlers(answer) as any,
      defaultValue: structuredClone(answer.initial) as any,
      context: answer.context,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
    acceptConflict(() => mountFieldNode(root));
    for (const expected of answer.reads) {
      if (index > 0)
        acceptConflict(() =>
          applyAnswerStep(root, structuredClone(answer.steps[index - 1]!)),
        );
      const difference = compare(root, expected, index);
      if (difference) return difference;
      index++;
    }
    return { kind: 'same' };
  } catch (cause) {
    const refusal = (cause as { details?: { refusal?: string } })?.details
      ?.refusal;
    if (refusal) return { kind: 'refused', refusal };
    const error = cause instanceof Error ? cause.message : String(cause);
    return {
      kind: 'different',
      index,
      path: index ? 'input' : 'load',
      engine: { error },
      model: answer.reads[index],
      error,
    };
  }
}
