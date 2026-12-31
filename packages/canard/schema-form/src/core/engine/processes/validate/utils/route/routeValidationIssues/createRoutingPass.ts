import type { Fn } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../types/issue';
import { createValidationScope } from '../createValidationScope';
import { type IssueOwner, createIssueOwnerReader } from './createIssueOwnerReader';

/** What one routing pass asks of the tree, shared by its steps so that each path is walked once. */
export interface RoutingPass<Self> {
  /** Find who shows an issue. */
  readonly findOwner: Fn<[issue: ValidationIssue], IssueOwner<Self> | undefined>;
  /** Tell whether the pass covers a node. */
  readonly inScope: Fn<[node: Self], boolean>;
}

/**
 * Create the questions of one routing pass.
 * @param root - Live form root.
 * @param targets - What the pass covers.
 */
export const createRoutingPass = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  targets: readonly Self[],
): RoutingPass<Self> => ({
  findOwner: createIssueOwnerReader(root),
  inScope: createValidationScope(targets),
});
