import { hasOwnProperty } from '@winglet/common-utils/lib';

import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';

/**
 * Order the own keys of one caller container the way the write recognizes them.
 * @param value - Plain object or array supplied by the caller
 * @param list - Whether the value is an array
 * @param template - Branch template the value is written to, when known
 * @returns Keys to read with the template of each child: without a template every own key in
 * own-key order; under an object template its declared keys present in the value in declaration
 * order, each name once with the template of its first declaration however many alternatives
 * declare it, then the enumerable undeclared keys; under an array template every own index with
 * its first item template
 */
export function readInputKeyOrder(
  value: object,
  list: boolean,
  template?: BlueprintNode,
): readonly (readonly [string, BlueprintNode | undefined])[] {
  const own = Object.getOwnPropertyNames(value).filter(
    (key) => !list || key !== 'length',
  );
  if (!template || template.strategy !== 'branch')
    return own.map((key) => [key, undefined] as const);
  if (list)
    return own.map(
      (key) => [key, getItemEntries(template, Number(key))[0]?.node] as const,
    );
  const declared = template.childEntries.filter(
    ({ name }, index, entries) =>
      hasOwnProperty(value, name) &&
      entries.findIndex((entry) => entry.name === name) === index,
  );
  const undeclared = own.filter(
    (key) =>
      !declared.some(({ name }) => name === key) &&
      Object.getOwnPropertyDescriptor(value, key)?.enumerable,
  );
  return [
    ...declared.map(({ name, node }) => [name, node] as const),
    ...undeclared.map((key) => [key, undefined] as const),
  ];
}
