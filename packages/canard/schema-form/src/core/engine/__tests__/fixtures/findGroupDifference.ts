import { isDeepStrictEqual } from 'node:util';

import { type FieldNode, mountFieldNode } from '@/schema-form/core/surface';

import { applyAnswerStep } from './applyAnswerStep';
import { applyAndSettle } from './model-answers/applyAndSettle';
import { compareReading } from './model-answers/compareReading';
import type { ModelAnswer } from './modelAnswers';
import { openAnswerForm } from './openAnswerForm';

/** A live group: its address, what it shows, and the values of the members its declaration names. */
interface GroupReading {
  readonly path: string;
  readonly shown: unknown;
  readonly members: readonly unknown[];
}

/**
 * Judge a form with virtual groups. The model gives a group no value, so the other fields and the output are compared
 * with its answer, and each group with the members its declaration names.
 * @param answer - The form with one model reading per input. Each group name is declared once in it.
 * @returns The first difference as `input <index> <address>`, the refusal of a form that does not open, or undefined.
 */
export function findGroupDifference(answer: ModelAnswer): string | undefined {
  const root = openAnswerForm(answer);
  if (typeof root === 'string') return 'refused ' + root;
  for (const [index, expected] of answer.reads.entries()) {
    applyAndSettle(() =>
      index
        ? applyAnswerStep(root, structuredClone(answer.steps[index - 1]!))
        : mountFieldNode(root),
    );
    const groups = listGroups(root, answer.schema);
    const stale = groups.find(
      ({ shown, members }) => !isDeepStrictEqual(shown, members),
    );
    if (!groups.length) return `input ${index} no group`;
    if (stale) return `input ${index} ${stale.path}`;
    const own = { ...expected.own };
    for (const { path, members } of groups) own[path] = [members.length];
    const difference = compareReading(root, { ...expected, own }, index);
    if (difference) return `input ${index} ${difference.path}`;
  }
  return undefined;
}

/** List the live groups below a node with the values their members show beside them. */
function listGroups(
  node: FieldNode,
  schema: ModelAnswer['schema'],
): GroupReading[] {
  const children = node.children ?? [];
  return children.flatMap((child) => {
    if (child.type !== 'virtual') return listGroups(child, schema);
    const fields = findFields(schema, child.name) ?? [];
    const members = fields.map(
      (name) => children.find((sibling) => sibling.name === name)?.value,
    );
    return [{ path: child.path, shown: child.value, members }];
  });
}

/** Find the member names a schema declares for a group. */
function findFields(schema: unknown, group: string): string[] | undefined {
  if (typeof schema !== 'object' || schema === null) return undefined;
  const { options } = schema as {
    options?: { virtual?: Record<string, { fields: string[] }> };
  };
  if (options?.virtual?.[group]) return options.virtual[group].fields;
  for (const part of Object.values(schema)) {
    const fields = findFields(part, group);
    if (fields) return fields;
  }
  return undefined;
}
