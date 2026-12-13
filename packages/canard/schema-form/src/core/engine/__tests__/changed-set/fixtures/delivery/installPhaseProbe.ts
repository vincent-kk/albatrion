// Loaded through vi.hoisted by the delivery-phase judge before the engine loads; each vi.mock wraps
// a publication function that adds to a member's changed set and returns its result unchanged,
// labelling what it added with the phase of design 4 section 2.3.
import { vi } from 'vitest';

import { type Phase, labelAdded, phaseProbe } from './phaseProbe';

/** The member's changed set, when a call happens inside a member's publication. */
const readChangedNodes = () => phaseProbe.changedNodes;

/** The labels of the member being published, read after the call that may have set them. */
const readLabels = () => phaseProbe.labels;

/** The views of the member being published. */
const readViews = () => phaseProbe.views;

/**
 * Wrap a function so the records it adds are labelled with a phase.
 * @param run - The actual function
 * @param phase - Its phase, or a choice made from the added record
 * @returns The wrapped function
 */
function labelPhase<Args extends unknown[], Result>(
  run: (...args: Args) => Result,
  phase: Phase | ((node: object, args: Args) => Phase),
): (...args: Args) => Result {
  return (...args) => {
    const changedNodes = readChangedNodes();
    const before = changedNodes?.size ?? 0;
    const result = run(...args);
    labelAdded(
      typeof phase === 'function' ? (node) => phase(node, args) : phase,
      changedNodes,
      before,
    );
    return result;
  };
}

vi.mock(
  '../../../../settle/publish/utils/delivery/createRecordDelivery',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/delivery/createRecordDelivery')
      >();
    const createRecordDelivery: typeof actual.createRecordDelivery = (
      ...args
    ) => {
      const delivery = actual.createRecordDelivery(...args);
      phaseProbe.changedNodes = delivery.changedNodes;
      phaseProbe.labels = new Map();
      return delivery;
    };
    return { ...actual, createRecordDelivery };
  },
);

vi.mock(
  '../../../../settle/publish/utils/delivery/publishRecordOutcome',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/delivery/publishRecordOutcome')
      >();
    const publishRecordOutcome: typeof actual.publishRecordOutcome = (
      ...args
    ) => {
      const [, , , before, outcome] = args;
      phaseProbe.changedNodes = undefined;
      phaseProbe.labels = undefined;
      phaseProbe.views = {
        previous: before.diagnostic ?? before.baseline,
        published: outcome.published,
      };
      try {
        actual.publishRecordOutcome(...args);
      } finally {
        phaseProbe.changedNodes = undefined;
        phaseProbe.labels = undefined;
        phaseProbe.views = undefined;
      }
    };
    return { ...actual, publishRecordOutcome };
  },
);

// A member staged inside an open batch is delivered with the edge's changed set.
vi.mock(
  '../../../../settle/publish/utils/delivery/stagePublication',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/delivery/stagePublication')
      >();
    const stagePublication: typeof actual.stagePublication = (
      member,
      screen,
    ) => {
      const { runtime } = member.root;
      const edge = runtime.batchDepth ? runtime.pendingPublication : undefined;
      const labels = readLabels();
      const views = readViews();
      // The member's last phase, the cleared interactions, adds in publishRecordOutcome's body.
      if (labels && views && readChangedNodes() === member.changedNodes) {
        labelAdded('cleared interaction', member.changedNodes, 0);
        phaseProbe.onMember?.({
          records: [...member.changedNodes].map((node) => ({
            path: String(Reflect.get(node, 'path')),
            phase: labels.get(node)!,
          })),
          ...views,
          target: (edge ?? member).changedNodes,
        });
      }
      actual.stagePublication(member, screen);
    };
    return { ...actual, stagePublication };
  },
);

vi.mock(
  '../../../../settle/publish/utils/record/advanceLoadInteractionEpochs',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/record/advanceLoadInteractionEpochs')
      >();
    return {
      ...actual,
      advanceLoadInteractionEpochs: labelPhase(
        actual.advanceLoadInteractionEpochs,
        'reset scope',
      ),
    };
  },
);

// The body of publishRecordReadings adds a suspended record (made inactive), a record whose
// strategy changed (still active) and the root when the publication has no live field.
vi.mock(
  '../../../../settle/publish/utils/record/publishRecordReadings',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/record/publishRecordReadings')
      >();
    return {
      ...actual,
      publishRecordReadings: labelPhase(
        actual.publishRecordReadings,
        (node, [, , published]) =>
          published.fields.size === 0 && Reflect.get(node, 'path') === ''
            ? 'root'
            : Reflect.get(node, 'isActive') === false
              ? 'suspended'
              : 'strategy',
      ),
    };
  },
);

vi.mock(
  '../../../../settle/publish/utils/record/publishRecordField',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/record/publishRecordField')
      >();
    return {
      ...actual,
      publishRecordField: labelPhase(actual.publishRecordField, 'changed'),
    };
  },
);

vi.mock(
  '../../../../settle/publish/utils/record/publishRecordChildren',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/record/publishRecordChildren')
      >();
    return {
      ...actual,
      publishRecordChildren: labelPhase(
        actual.publishRecordChildren,
        (_node, [owner]) =>
          Reflect.get(Object(Reflect.get(owner, 'behavior')), 'type') ===
          'virtual'
            ? 'group children'
            : 'children',
      ),
    };
  },
);

vi.mock(
  '../../../../settle/publish/utils/delivery/publishMisfitReadings',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/delivery/publishMisfitReadings')
      >();
    return {
      ...actual,
      publishMisfitReadings: labelPhase(actual.publishMisfitReadings, 'misfit'),
    };
  },
);
