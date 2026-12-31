import type { Optional } from '@aileron/declare';

import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import type { FieldNode } from '@/schema-form/core';

/**
 * Read the strategy whose change replaces the input of a field. The strategy of a union follows the kind of its value, which the input
 * itself can write, so a replacement would take the caret away while the user types.
 * @param node - Field whose input is bound
 * @returns The strategy; undefined for a union, whose input stays
 */
export const readInputStrategy = (
  node: FieldNode,
): Optional<FieldNode['strategy']> =>
  node.type === NODE_TYPE_UNION ? undefined : node.strategy;
