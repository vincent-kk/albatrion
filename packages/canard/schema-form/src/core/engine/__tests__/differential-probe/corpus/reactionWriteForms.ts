import {
  hiddenOverlap,
  inactiveNestedWrite,
  inactiveTupleWrite,
  revivalThenDeparture,
} from '../../step-reference/fixtures/inactiveReactionForms';
import { transientAlternatives } from '../../step-reference/fixtures/transientAlternatives';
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
      inactiveResolvers: [{ path: '/o/y', resolve: () => 'resolved' }],
      operations: [
        { path: '', value: revivalThenDeparture.write, merge: true },
      ],
    },
    ...transientAlternatives.map(({ name, schema, initial }) => ({
      name,
      schema,
      data: initial,
      operations: [
        { path: '/numeric', value: false },
        { path: '/phase', value: 1 },
        { path: '/numeric', value: true },
      ],
    })),
  ];
}
