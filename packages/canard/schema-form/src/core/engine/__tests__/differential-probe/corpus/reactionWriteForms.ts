import {
  hiddenOverlap,
  inactiveNestedWrite,
  inactiveTupleWrite,
  revivalThenDeparture,
} from '../../step-reference/fixtures/inactiveReactionForms';
import type { ProbeForm } from '../types';

/**
 * Replay reaction writes to hidden sources and the resolver of a departing live field.
 * @returns Shared engine and reference workloads for the two commit policies.
 */
export function reactionWriteForms(): ProbeForm[] {
  return [
    {
      name: 'hidden-reaction-write-reverted',
      schema: hiddenOverlap.schema,
      data: hiddenOverlap.initial,
      operations: [{ path: '', value: hiddenOverlap.write, merge: true }],
    },
    {
      name: 'inactive-throughout-drops-rule-writes',
      schema: inactiveNestedWrite.schema,
      data: inactiveNestedWrite.initial,
      operations: [{ path: '/source', value: true }],
    },
    {
      name: 'inactive-target-inject-discarded',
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
