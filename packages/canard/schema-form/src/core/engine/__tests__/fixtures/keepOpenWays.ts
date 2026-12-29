/** A schema of the judged forms, read by key. */
type Written = Readonly<Record<string, unknown>>;

/** The value of a form. */
type RootValue = Readonly<Record<string, unknown>>;

/** The keywords whose values are schemas by name. */
const NAMED = ['properties', '$defs'];

/**
 * Write a form with the pieces and branches alone that are open for a value, each without its condition. Every way to a
 * definition that is left is open then, so nothing in the form depends on a condition.
 * @param schema - The form. Its conditions compare a field of the root with a number.
 * @param root - The value of the form.
 */
export function keepOpenWays(schema: unknown, root: RootValue): unknown {
  if (typeof schema !== 'object' || schema === null) return schema;
  const { controls, oneOf, allOf, ...rest } = schema as Written;
  const { active: _active, discriminator, ...own } = (controls ?? {}) as Written;
  const kept: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest))
    kept[key] = NAMED.includes(key)
      ? Object.fromEntries(
          Object.entries(value as Written).map(([name, child]) => [name, keepOpenWays(child, root)]),
        )
      : Array.isArray(value)
        ? value.map((child) => keepOpenWays(child, root))
        : keepOpenWays(value, root);
  if (Object.keys(own).length) kept.controls = own;
  const pieces = ((allOf ?? []) as Written[]).filter((piece) => isOpen(piece, root));
  const branches = ((oneOf ?? []) as Written[]).flatMap((branch) =>
    dropTag(branch, String(discriminator), root),
  );
  if (allOf || oneOf)
    kept.allOf = [...pieces, ...branches].map((piece) => keepOpenWays(piece, root));
  return kept;
}

/** Decide the condition of a piece. */
function isOpen({ controls }: Written, root: RootValue): boolean {
  const active = (controls as Written | undefined)?.active;
  if (typeof active !== 'string') return active !== false;
  const [, name, sign, number] = /^\.?\/(\w+) (===|!==) (\d+)$/.exec(active)!;
  return (root[name] === Number(number)) === (sign === '===');
}

/** Give a branch without its tag where the tag chooses it. */
function dropTag(branch: Written, tag: string, root: RootValue): Written[] {
  const { [tag]: chosen, ...properties } = branch.properties as Record<string, Written>;
  return chosen.const === root[tag] ? [{ ...branch, properties }] : [];
}
