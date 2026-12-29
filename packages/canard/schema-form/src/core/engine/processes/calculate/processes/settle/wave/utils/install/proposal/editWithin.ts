import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

import type { ReactionPath } from '../../../../../../structures/state/types/reactionPath';
import type { Proposal, ProposalNode } from '../../../types/proposal';
import { openToEdit } from './editWithin/openToEdit';
import { markFresh } from './markFresh';

/** What a node without a whole value starts from. */
const NOTHING = { value: undefined, hasOpened: undefined, isEdited: undefined };

/**
 * Write inside the whole value of a node. A key asks for an object and a position for a list; where it does not stand, the
 * write makes it, and a list it makes has no position yet. A container is copied once in a wave and edited in place after
 * that, so many writes into one do not copy it again.
 * @param proposal - The proposal. The containers it may edit gain the copied and the new ones, and the fresh objects those
 *   that no longer go on with what stood there.
 * @param node - The node; becomes whole, and a copy replaces its value at the first edit.
 * @param path - The steps below the node, at least one.
 * @param value - The value, undefined to take the key away or to empty the position.
 * @returns False when a list on the way does not have the position the address names.
 */
export function editWithin(
  { copies, fresh }: Pick<Proposal, 'copies' | 'fresh'>,
  node: ProposalNode,
  path: ReactionPath,
  value: unknown,
): boolean {
  const {
    value: standing,
    hasOpened,
    isEdited,
  } = node.edit.form === 'whole' ? node.edit : NOTHING;
  const edit = { form: 'whole' as const, value: standing, hasOpened, isEdited };
  const open = (held: unknown, step: string | number) => {
    const isList = typeof step === 'number';
    if (!(isList ? isArray(held) : isPlainObject(held))) edit.hasOpened = true;
    const opened = openToEdit(copies, held, isList);
    if (!isList && (!isPlainObject(held) || fresh.has(held))) fresh.add(opened);
    return opened;
  };
  let holder = open(standing, path[0]);
  edit.value = holder;
  node.edit = edit;
  const names = path.map(String);
  for (const [index, name] of names.entries()) {
    if (isArray(holder) && Number(name) >= holder.length) return false;
    if (index === names.length - 1) break;
    const below = open(getOwnProperty(holder, name), path[index + 1]);
    setDataProperty(holder, name, below);
    holder = below;
  }
  const last = names[names.length - 1];
  markFresh(fresh, value, getOwnProperty(holder, last));
  if (value === undefined && !isArray(holder)) delete holder[last];
  else setDataProperty(holder, last, value);
  return true;
}
