import { type FieldNode, mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { applyAnswerStep } from '../../fixtures/applyAnswerStep';
import { applyAndSettle } from '../../fixtures/model-answers/applyAndSettle';
import type { ModelAnswer } from '../../fixtures/modelAnswers';
import { openAnswerForm } from '../../fixtures/openAnswerForm';

/** A form without the answers of the model. */
export type Form = Omit<ModelAnswer, 'reads'>;
/** What a form shows after one input. */
export interface InputReading {
  /** The code of the error that ended the input. */
  readonly failure: string | undefined;
  /** The value of every live field by address. */
  readonly values: Readonly<Record<string, unknown>>;
  readonly output: unknown;
}

/** A write from a function the form called is refused and reported, and the input is applied. */
const REPORTS = [
  FormErrorCode.SharedNodeConflict,
  FormErrorCode.ExpressionThrew,
  FormErrorCode.WriteInObserver,
];

/**
 * Give a form its inputs and read it after each.
 * @param form - The form and its inputs.
 * @param createContext - Gives the form context from the root.
 * @param observe - Called with the root after each input.
 * @returns A reading for the load and every step, or the refusal of a form that does not open.
 */
export function playForm(
  form: Form,
  createContext?: Parameters<typeof openAnswerForm>[1],
  observe?: (root: FieldNode) => void,
): readonly InputReading[] | string {
  const root = openAnswerForm({ reads: [], ...form }, createContext);
  if (typeof root === 'string') return root;
  const read = (run: () => void): InputReading => {
    const failure = readFailure(run);
    observe?.(root);
    return {
      failure,
      values: readValues(root),
      output: structuredClone(root.outputValue),
    };
  };
  return [
    read(() => mountFieldNode(root as any)),
    ...form.steps.map((step) =>
      read(() => applyAnswerStep(root, structuredClone(step))),
    ),
  ];
}

/** Tell the code of the error that ended an input; undefined for an applied one. An error without a code is thrown. */
function readFailure(run: () => void): string | undefined {
  try {
    applyAndSettle(run, REPORTS);
    return undefined;
  } catch (error) {
    const { code } = error as { code?: string };
    if (code) return code;
    throw error;
  }
}

/** Read the value of every live field below the root by address. */
function readValues(root: FieldNode): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  const open = [...(root.children ?? [])];
  for (const node of open) {
    values[node.path] = structuredClone(node.value);
    open.push(...(node.children ?? []));
  }
  return values;
}
