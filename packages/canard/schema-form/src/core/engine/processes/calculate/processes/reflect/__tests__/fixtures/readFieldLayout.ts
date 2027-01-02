import type { FieldNode } from '../../../../../../../surface';

/**
 * Read how the field `p` of a form is shown (`openFieldForm`).
 * @returns Its type, its strategy, the names of its children or null where it has none, and its value.
 */
export const readFieldLayout = (root: FieldNode) => {
  const { type, strategy, children, value } = root.find('/p')!;
  return [type, strategy, children?.map(({ name }) => name) ?? null, value];
};
