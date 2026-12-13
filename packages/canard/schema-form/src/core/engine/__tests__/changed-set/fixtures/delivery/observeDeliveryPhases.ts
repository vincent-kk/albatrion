import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { PublishedReadings } from '../../../../settle/types/solvedState';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { compareWalkPosition } from '../order/compareWalkPosition';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';
import {
  type PhasedRecord,
  type PublicationMember,
  phaseIndex,
  phaseProbe,
} from './phaseProbe';

/** What design 4 scene c records for one corpus scene. */
export interface DeliveryPhaseObservation {
  /** Deliveries whose changed records differ from the design's sequence, with both sequences. */
  readonly differences: string[];
  /** Deliveries compared, so that an empty comparison is visible. */
  readonly deliveries: number;
  /** Deliveries no labelled member reached (the mount's publication), by step. */
  readonly unlabelled: string[];
  /** Records delivered per phase, over the scene. */
  readonly phases: Record<string, number>;
}

/** Rank of each live record's address in a view. */
const indexRanks = (view: PublishedReadings) =>
  new Map(
    [...view.fields.values()].map((reading) => [
      joinPointer(reading.path.map(String)),
      reading.rank,
    ]),
  );

/**
 * The order design 4 section 2.3 states for one member: phases in order, each phase in walk
 * order over its view (the previous view for suspended records, the published view otherwise,
 * the previous one for a record that left), a record at its first mention.
 * @param member - The member's labelled records and its two views
 * @returns The records in the design's order, and those no view ranks
 */
function orderByDesign(member: PublicationMember): PhasedRecord[] {
  const previous = indexRanks(member.previous);
  const published = indexRanks(member.published);
  const rankOf = ({ path, phase }: PhasedRecord) =>
    (phase === 'suspended' ? previous.get(path) : published.get(path)) ??
    previous.get(path);
  return [...member.records].sort((left, right) => {
    const byPhase = phaseIndex(left.phase) - phaseIndex(right.phase);
    if (byPhase !== 0) return byPhase;
    const leftRank = rankOf(left);
    const rightRank = rankOf(right);
    if (!leftRank || !rightRank) return 0;
    return compareWalkPosition(leftRank, rightRank);
  });
}

/** Text of a record with its phase. */
const show = ({ path, phase }: PhasedRecord) => `${path || '/'} (${phase})`;

/**
 * Scene c's probe: label every changed record of every publication member with the phase that
 * added it, compute the design's sequence per delivery (members in call order, first mention
 * kept) and compare it with the delivered `changedNodes`.
 * @param scene - Corpus scene to run
 * @returns The differing deliveries with both sequences, and the phase counts
 */
export async function observeDeliveryPhases(
  scene: CorpusScene,
): Promise<DeliveryPhaseObservation> {
  const observation = {
    differences: [] as string[],
    deliveries: 0,
    unlabelled: [] as string[],
    phases: {} as Record<string, number>,
  };
  let step = '';
  const pending = new Map<ReadonlySet<object>, PublicationMember[]>();
  phaseProbe.onMember = (member) => {
    const members = pending.get(member.target);
    if (members) members.push(member);
    else pending.set(member.target, [member]);
  };
  engineProbe.onDelivery = (paths, changedNodes) => {
    const members = pending.get(changedNodes);
    pending.delete(changedNodes);
    if (!members) {
      observation.unlabelled.push(`${step}: ${paths.length} records`);
      return;
    }
    observation.deliveries++;
    const labels = new Map<string, PhasedRecord>();
    const expected: PhasedRecord[] = [];
    for (const member of members)
      for (const record of orderByDesign(member))
        if (!labels.has(record.path)) {
          labels.set(record.path, record);
          expected.push(record);
        }
    for (const { phase } of expected)
      observation.phases[phase] = (observation.phases[phase] ?? 0) + 1;
    const actual = paths.map(
      (path) => labels.get(path) ?? { path, phase: 'misfit' as const },
    );
    const isSame =
      actual.length === expected.length &&
      actual.every((record, index) => record.path === expected[index].path) &&
      paths.every((path) => labels.has(path));
    if (!isSame)
      observation.differences.push(
        `${step}: trunk ${paths.map((path) => (labels.has(path) ? show(labels.get(path)!) : `${path || '/'} (unlabelled)`)).join(', ')}; design ${expected.map(show).join(', ')}`,
      );
  };
  try {
    await runScene(scene, (next) => {
      step = next;
    });
  } finally {
    disarmEngineProbe();
    phaseProbe.onMember = undefined;
  }
  return observation;
}
