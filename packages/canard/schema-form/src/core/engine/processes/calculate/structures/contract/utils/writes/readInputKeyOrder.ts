import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { ARRAY_LENGTH_PROPERTY } from '@/schema-form/constants/arrayProperty';
import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { getItemEntries } from '../../../../../../structures/blueprint';
import type { BlueprintNode } from '../../../../../../structures/blueprint';
import type { NodeStrategy } from '../../../../../../foundations/types/strategy';
import { readObjectInputKeys } from './readObjectInputKeys';

/**
 * Order the own keys of one caller container the way the write recognizes them.
 * @param value - Plain object or array supplied by the caller
 * @param list - Whether the value is an array
 * @param templates - Authored layout candidates at this address
 * @param strategy - Strategy the write addresses at the aligned slot, when held
 * @returns Each recognized key once with all its candidate templates. Objects recognize
 * declared own keys and enumerable extras, including when no template declares any keys.
 * Arrays carry all item candidates at each own index.
 */
export function readInputKeyOrder(
  value: object,
  list: boolean,
  templates?: readonly BlueprintNode[],
  strategy?: NodeStrategy,
): readonly (readonly [string, readonly BlueprintNode[] | undefined])[] {
  if (!list)
    return [
      ...readObjectInputKeys(
        value,
        templates ?? EMPTY_ARRAY,
        strategy === NODE_STRATEGY_TERMINAL,
      ),
    ];
  const own = Object.getOwnPropertyNames(value).filter(
    (key) => key !== ARRAY_LENGTH_PROPERTY,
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
function readItemTemplates(
  template: BlueprintNode,
  index: number,
): readonly BlueprintNode[] {
  if (template.kind !== NODE_TYPE_VIRTUAL)
    return template.item || template.prefixItems || template.materializeChildren
      ? getItemEntries(template, index).map(({ node }) => node)
      : EMPTY_ARRAY;
  const member = template.fields?.[index];
  return template.childEntries.flatMap(({ name, node }) =>
    name === member ? [node] : [],
  );
}
