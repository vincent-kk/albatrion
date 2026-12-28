import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';

import type { Proposal, ProposalNode } from '../../../types/proposal';
import { openToEdit } from './editWithin/openToEdit';

/**
 * Write inside the whole value of a node. A name is a key of an object and a position of a list. Where neither stands, a
 * decimal name asks for a list, which has no position yet, and any other name for an object. A container is copied once
 * in a wave and edited in place after that, so many writes into one do not copy it again.
 * @param copies - The containers the proposal may edit; gains the copied and the new ones.
 * @param node - The node; its value is replaced by a copy at the first edit.
 * @param names - The names below the node, at least one.
 * @param value - The value, undefined to take the key away or to empty the position.
 * @returns False when a list on the way does not have the position the address names.
 */
export function editWithin(
  copies: Proposal['copies'],
  node: ProposalNode,
  names: readonly string[],
  value: unknown,
): boolean {
  const open = (held: unknown, name: string) => {
    const isList = !isPlainObject(held) && isCanonicalArrayIndex(name);
    if (!(isList ? isArray(held) : isPlainObject(held))) node.isOpened = true;
    return openToEdit(copies, held, isList);
  };
  let holder = open(node.value, names[0]);
  node.value = holder;
  for (const [index, name] of names.entries()) {
    if (isArray(holder) && Number(name) >= holder.length) return false;
    if (index === names.length - 1) break;
    const below = open(getOwnProperty(holder, name), names[index + 1]);
    setDataProperty(holder, name, below);
    holder = below;
  }
  const last = names[names.length - 1];
  if (value === undefined && !isArray(holder)) delete holder[last];
  else setDataProperty(holder, last, value);
  return true;
}
