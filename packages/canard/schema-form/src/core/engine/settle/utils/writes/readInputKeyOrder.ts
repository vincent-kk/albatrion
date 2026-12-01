import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import { readObjectInputKeys } from './readObjectInputKeys';

/**
 * Order the own keys of one caller container the way the write recognizes them.
 * @param value - Plain object or array supplied by the caller
 * @param list - Whether the value is an array
 * @param templates - All templates this value can be written to, when known
 * @returns Each recognized key once with all its candidate templates. Objects recognize
 * declared own keys and enumerable extras, including when no template declares any keys.
 * Arrays carry all item candidates at each own index.
 */
export function readInputKeyOrder(
  value: object,
  list: boolean,
  templates?: readonly BlueprintNode[],
): readonly (readonly [string, readonly BlueprintNode[] | undefined])[] {
  if (!list)
    return [
      ...readObjectInputKeys(
        value,
        templates?.filter(({ strategy }) => strategy === 'branch') ??
          EMPTY_ARRAY,
      ),
    ];
  const own = Object.getOwnPropertyNames(value).filter(
    (key) => key !== 'length',
  );
  return own.map(
    (key) =>
      [
        key,
        templates?.flatMap((template) =>
          readItemTemplates(template, Number(key)),
        ),
      ] as const,
  );
}

/**
 * Identify the layouts a tuple member or ordinary array item can supply.
 * @param template - Candidate layout of the array or virtual group.
 * @param index - Own item position in the incoming array.
 * @returns The authored candidates at this position.
 */
function readItemTemplates(template: BlueprintNode, index: number) {
  if (template.kind !== 'virtual')
    return template.strategy === 'branch'
      ? getItemEntries(template, index).map(({ node }) => node)
      : [];
  const member = template.fields?.[index];
  return template.childEntries.flatMap(({ name, node }) =>
    name === member ? [node] : [],
  );
}
