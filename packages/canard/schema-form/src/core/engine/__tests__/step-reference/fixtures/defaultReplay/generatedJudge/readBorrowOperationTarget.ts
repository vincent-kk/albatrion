import type { ReplayOperation, ReplayScene } from '../types';

import { readBorrowOperationTargets } from './readBorrowOperationTargets';

type Schema = ReplayScene['schema'];

/**
 * Resolve a generated operation's authored target, including item and alternative templates.
 * @param schema - Root authored schema
 * @param operation - Operation to classify
 * @returns A target category for the interaction census
 */
export function readBorrowOperationTarget(schema: Schema, operation: ReplayOperation): string {
  if (!('path' in operation) || !operation.path) return 'form';
  if (operation.kind === 'insert' || operation.kind === 'remove' || operation.kind === 'move' || operation.kind === 'update'
    || operation.kind === 'push' || operation.kind === 'pop' || operation.kind === 'clear')
    return /\/\d+\//.test(operation.path) ? 'array within item' : 'array';
  const declarations = readBorrowOperationTargets(schema, operation.path);
  const kinds = new Set(declarations.flatMap((part) => part.type ?? []));
  if (kinds.has('object') && kinds.has('array')) return 'split container';
  if (kinds.has('object')) return 'object';
  if (kinds.has('array')) return /\/\d+\//.test(operation.path) ? 'array within item' : 'array';
  return kinds.size === 0 ? 'untyped declaration' : 'field';
}
