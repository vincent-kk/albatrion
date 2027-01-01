import { getValue } from '@winglet/json/pointer';

import type { FieldNode } from '@/schema-form/core/surface';

/** The `const` errors of a union on the tag that chooses its branches, for one value of the form. */
interface TagErrors {
  /** The address of the tag. */
  readonly path: string;
  /** The addresses of the errors the validator gives it, by the rule of the form the ones to show. */
  readonly expected: readonly string[];
  /** The ones it shows. */
  readonly shown: readonly string[];
}

const TAG_CONST = /^(.*\/oneOf)\/(\d+)\/properties\/([^/]+)\/const$/;

/**
 * Compare the errors a tag shows with those it has to show: the errors of every branch while the tag chooses none, and no
 * error while it chooses one or a branch does not state the tag. The value of the tag alone decides, never the engine.
 * @param root - The form after its validation.
 * @param schema - Its schema.
 */
export function listTagErrors(root: FieldNode, schema: object): TagErrors[] {
  const issues = new Map<string, { union: string; tag: string; at: string[] }>();
  for (const { dataPath, schemaPath = '' } of root.globalErrors) {
    const match = TAG_CONST.exec(followReferences(schema, schemaPath));
    if (!match) continue;
    const [, union, index, tag] = match;
    // A validator can begin an address anew at a definition; then it names no branch of the form.
    if (readTag(getValue(schema, `${union}/${index}`), tag) === undefined) continue;
    const key = `${dataPath} ${union}`;
    const known = issues.get(key) ?? { union, tag, at: [] };
    issues.set(key, known);
    if (!known.at.includes(schemaPath)) known.at.push(schemaPath);
  }
  return [...issues].flatMap(([key, { union, tag, at }]) => {
    const path = key.slice(0, key.indexOf(' '));
    const node = root.find(path);
    if (!node) return [];
    const tags = (getValue(schema, union) as unknown[]).map((each) => readTag(each, tag));
    const isChosen = tags.includes(node.value) || tags.includes(undefined);
    const shown = node.errors.flatMap(({ schemaPath = '' }) =>
      at.includes(schemaPath) ? [schemaPath] : [],
    );
    return [{ path, expected: isChosen ? [] : at.sort(), shown: shown.sort() }];
  });
}

/** Read the value of the tag that a branch states. */
const readTag = (branch: unknown, tag: string): unknown =>
  branch && getValue(branch as object, `#/properties/${tag}/const`);

/** Write an address that passes a reference as one below the definition. */
const followReferences = (schema: object, address: string): string =>
  address
    .split('/$ref/')
    .reduce(
      (at, rest) =>
        `${(getValue(schema, at) as { $ref?: string } | undefined)?.$ref}/${rest}`,
    );
