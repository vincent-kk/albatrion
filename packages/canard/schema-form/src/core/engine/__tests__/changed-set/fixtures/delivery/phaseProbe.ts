import type { PublishedReadings } from '../../../../settle/types/solvedState';

/** The phases design 4 section 2.3 lists, in its order; `strategy` and `changed` share phase 3. */
export const PHASES = [
  'reset scope',
  'suspended',
  'strategy',
  'changed',
  'children',
  'group children',
  'root',
  'cleared interaction',
  'misfit',
] as const;

/** One phase name. */
export type Phase = (typeof PHASES)[number];

/** Position of a phase in the design's sequence; `strategy` and `changed` are one phase. */
export const phaseIndex = (phase: Phase): number =>
  phase === 'strategy' ? PHASES.indexOf('changed') : PHASES.indexOf(phase);

/** One record a publication member added to its changed set, in insertion order. */
export interface PhasedRecord {
  /** Record path when the member finished. */
  readonly path: string;
  /** Phase whose code first added the record. */
  readonly phase: Phase;
}

/** One publication member: its changed records and the two views its phases order by. */
export interface PublicationMember {
  /** Changed records in the member's insertion order. */
  readonly records: readonly PhasedRecord[];
  /** The view before the member: the preceding baseline, or its diagnostic. */
  readonly previous: PublishedReadings;
  /** The view the member publishes. */
  readonly published: PublishedReadings;
  /** Changed set the member is delivered with: its own, or the open batch edge's. */
  readonly target: ReadonlySet<object>;
}

/** State shared by the delivery-phase mocks of one test worker. */
export const phaseProbe: {
  /** Labels of the member being published, by record. */
  labels?: Map<object, Phase>;
  /** Changed set of the member being published. */
  changedNodes?: Set<object>;
  /** The views of the member being published, set when its publication starts. */
  views?: Pick<PublicationMember, 'previous' | 'published'>;
  /** Called when a member finishes publishing. */
  onMember?: (member: PublicationMember) => void;
} = {};

/**
 * Label every record a phase function added to the member's changed set and that no inner
 * phase labelled.
 * @param phase - Phase of the function that returned
 * @param changedNodes - The member's changed set
 * @param before - Its size when the function was called
 */
export function labelAdded(
  phase: Phase | ((node: object) => Phase),
  changedNodes: Set<object> | undefined,
  before: number,
): void {
  const labels = phaseProbe.labels;
  if (!labels || !changedNodes || changedNodes.size === before) return;
  let index = 0;
  for (const node of changedNodes) {
    if (index++ < before || labels.has(node)) continue;
    labels.set(node, typeof phase === 'function' ? phase(node) : phase);
  }
}
