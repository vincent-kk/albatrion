import {
  hiddenOverlap,
  inactiveNestedWrite,
  inactiveTupleWrite,
  revivalThenDeparture,
} from '../../step-reference/fixtures/inactiveReactionForms';
import type { ProbeForm } from '../types';

/**
 * Replay reaction writes to hidden sources and the resolver of a departing live field.
 * @returns Shared engine and reference workloads for inactive source retention.
 */
export function reactionWriteForms(): ProbeForm[] {
  return [
    {
      name: 'overlapping-reactions-write-hidden-child',
      schema: hiddenOverlap.schema,
      data: hiddenOverlap.initial,
      operations: [{ path: '', value: hiddenOverlap.write, merge: true }],
    },
    {
      name: 'whole-reaction-writes-inactive-descendant',
      schema: inactiveNestedWrite.schema,
      data: inactiveNestedWrite.initial,
      operations: [{ path: '/source', value: true }],
    },
    {
      name: 'virtual-reaction-writes-hidden-members',
      schema: inactiveTupleWrite.schema,
      data: inactiveTupleWrite.initial,
      operations: [{ path: '/source', value: true }],
    },
    {
      name: 'final-departure-resolver-replaces-revival-write',
      schema: revivalThenDeparture.schema,
      data: revivalThenDeparture.initial,
      inactiveResolver: { path: '/o/y', resolve: () => 'resolved' },
      operations: [
        { path: '', value: revivalThenDeparture.write, merge: true },
      ],
    },
  ];
}
