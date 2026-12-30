import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { SCHEMA_KEYWORD_PROPERTIES } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { ShownSite } from '../../../../../structures/contract/types/calculator';
import {
  omitProperties,
  readEffectiveSchema,
  readTupleKeyword,
  showChildren,
  takesNoObject,
} from '../../../../reflect';
import { copyInjectionMetadata } from './copyInjectionMetadata';
import { installLazyCopy } from './installLazyCopy';

/**
 * Copy what a field shows in the wave of a handler: its own settings, with the children that this form has, as its node puts them
 * together. The children are copied when the handler reads the keyword that holds them.
 * @param site - The schema facts of the field.
 * @returns The handler's own copy. The keyword of the children is undefined when it is read after the handler returned.
 */
export function copyShownSchema(site: ShownSite): unknown {
  const effective = readEffectiveSchema(site);
  const own =
    site.children && !site.children.isList
      ? omitProperties(effective).schema
      : effective.schema;
  const children = typeof own === 'object' ? readShownChildren(site, own) : undefined;
  const copy = copyInjectionMetadata(own);
  if (typeof own !== 'object' || !children || !isPlainObject(copy)) return copy;
  const keyword = children.isList
    ? readTupleKeyword(own)
    : SCHEMA_KEYWORD_PROPERTIES;
  if (children.isList && !isArray(own[keyword])) return copy;
  installLazyCopy(copy, keyword, () => {
    const listed = children.list();
    if (!listed) return undefined;
    const shown = listed.map(
      ([name, child]) => [name, copyShownSchema(child)] as const,
    );
    const settings = showChildren(own, children.isList, shown);
    return settings ? settings[keyword] : copyInjectionMetadata(own[keyword]);
  });
  return copy;
}

/**
 * Read the children that have a place in what a field shows. An object without a declared field shows its settings alone, as its
 * node does, and so does one whose types take no object now. In a recursion the leading declaration can write none where others
 * do, so the children that are there tell it too.
 */
function readShownChildren(
  { children, edge }: ShownSite,
  own: Readonly<Record<string, unknown>>,
): ShownSite['children'] {
  if (!children || children.isList) return children;
  if (takesNoObject(own)) return undefined;
  const declaresFields = edge.authored.node.childEntries.length > 0;
  return declaresFields || children.list()?.length ? children : undefined;
}
