import type { Optional } from '@aileron/declare';

import { BIT_MASK_NONE } from '@/schema-form/constants/bitmask';
import { ENGINE_REFRESH_REVISION } from '@/schema-form/constants/engineRefreshRevision';
import { type FieldNode, FieldNodeEventType } from '@/schema-form/core';
import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';

import type { ChildInputOwnership } from '../type';
import { readInputStrategy } from './readInputStrategy';

/**
 * Read the applied refresh generation and optionally combine it with tracked input properties.
 * @param node - Field whose input is keyed
 * @param controlled - `true` when the input draws from `value` alone
 * @param ownership - Current child ownership and the last engine revision that may affect this key
 * @param tracking - Property and child-list revisions to include in a snapshot
 * @returns Combined revision with the strategy that replaces the input in its low bit.
 */
export const readFieldInputGeneration = (
  node: FieldNode,
  controlled: Optional<boolean>,
  ownership?: ChildInputOwnership,
  tracking = BIT_MASK_NONE,
): number => {
  const strategy = readInputStrategy(node);
  const strategyBit = Number(strategy === NODE_STRATEGY_BRANCH);
  if (controlled === true)
    return 2 * (tracking ? node.revision(tracking) : 0) + strategyBit;
  let revision = node.revision(tracking | FieldNodeEventType.RequestRefresh);
  const pinned =
    ownership?.strategy === strategy
      ? ownership?.engineRefreshRevision
      : undefined;
  if (pinned !== undefined)
    revision -= node.revision(ENGINE_REFRESH_REVISION) - pinned;
  return 2 * revision + strategyBit;
};
