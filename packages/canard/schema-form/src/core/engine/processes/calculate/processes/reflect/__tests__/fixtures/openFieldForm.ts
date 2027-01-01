import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '../../../../../../../surface';

/**
 * Open a form with the field `p` beside two switches for its conditions, `on` and `hold`.
 * @param p - The schema of the field.
 * @param value - The data of the form.
 */
export const openFieldForm = (p: object, value: object): FieldNode => {
  const root = buildFieldNodeTree({
    jsonSchema: { type: 'object', properties: { on: { type: 'boolean' }, hold: { type: 'boolean' }, p } },
  } as Parameters<typeof buildFieldNodeTree>[0]) as unknown as FieldNode;
  mountFieldNode(root as never, value as never);
  return root;
};
