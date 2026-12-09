// Contract review of slice 6 S3b, claim 2 (finding M1): readPublicChildCount falls back to
// `field.children.length` for a field without direct-children information. Per form and width (8, 64,
// 512), the measured operation only: the children read from contribution lists while the view walk
// runs and while its close runs (the counters of closeAsked.test.ts), the child counts the routing
// reads, and those that took the fallback with the count they returned. Each count wraps a product
// module or method and returns its result unchanged.
import { describe, expect, it, vi } from 'vitest';

import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import { BranchContributions } from '../../settle/solve/utils/projection/recipes/BranchContributions';
import { PageContributions } from '../../settle/solve/utils/projection/recipes/PageContributions';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusRoot } from './fixtures/corpus/types';
import { requireAt } from './fixtures/corpus/writeAt';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

/** The counts of one measured operation. */
interface FallbackCounts {
  solves: number;
  walkChildrenRead: number;
  closeChildrenRead: number;
  countReads: number;
  /** Count reads with no direct-children information, and the counts they returned. */
  fallbacks: number;
  fallbackChildren: number;
  /** `<pointer> <live|not live>` of each fallback. */
  fallbackFields: string[];
}

const probe = vi.hoisted((): { counts?: FallbackCounts; phase: 'none' | 'walk' | 'close' } => ({
  phase: 'none',
}));

vi.mock('../../settle/solve/utils/view/collectSolvedView', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/view/collectSolvedView')>();
  const collectSolvedView: typeof actual.collectSolvedView = (...args) => {
    if (probe.counts) probe.counts.solves++;
    void args[1].root.output;
    probe.phase = 'walk';
    try {
      return actual.collectSolvedView(...args);
    } finally {
      probe.phase = 'none';
    }
  };
  return { ...actual, collectSolvedView };
});

vi.mock('../../settle/solve/utils/projection/utils/readPublicChildCount', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/projection/utils/readPublicChildCount')>();
  const { directProjectedChildren } = await import('../../settle/solve/utils/projection/utils/projectionReadings');
  const readPublicChildCount: typeof actual.readPublicChildCount = (field) => {
    const counts = probe.counts;
    const isFallback = directProjectedChildren.get(field) === undefined;
    const count = actual.readPublicChildCount(field);
    if (counts) {
      counts.countReads++;
      if (isFallback) {
        counts.fallbacks++;
        counts.fallbackChildren += count;
        counts.fallbackFields.push(`${field.pointer || '(root)'} ${field.isLive ? 'live' : 'not live'}`);
      }
    }
    return count;
  };
  return { ...actual, readPublicChildCount };
});

const finishCoordinates = CheckpointRows.prototype.finishCoordinates;
CheckpointRows.prototype.finishCoordinates = function (publishesReadings = true) {
  if (probe.phase !== 'walk') return finishCoordinates.call(this, publishesReadings);
  probe.phase = 'close';
  try {
    return finishCoordinates.call(this, publishesReadings);
  } finally {
    probe.phase = 'walk';
  }
};

for (const contributions of [BranchContributions.prototype, PageContributions.prototype]) {
  const fields = contributions.fields;
  contributions.fields = function* (...args: Parameters<typeof fields>) {
    for (const field of fields.apply(this, args)) {
      const counts = probe.counts;
      if (counts && probe.phase === 'walk') counts.walkChildrenRead++;
      if (counts && probe.phase === 'close') counts.closeChildrenRead++;
      yield field;
    }
  };
}

/** Properties p0 .. p<width - 1>, numbers. */
const members = (width: number) =>
  Object.fromEntries(
    Array.from({ length: width }, (_, index) => [`p${index}`, { type: 'number' } as const]),
  );
const zeros = (width: number) =>
  Object.fromEntries(Array.from({ length: width }, (_, index) => [`p${index}`, 0]));

/** A form at one width, mounted, and the measured operation. */
interface FallbackForm {
  readonly mount: (width: number) => CorpusRoot;
  readonly run: (root: CorpusRoot, width: number) => void;
}

const forms: Readonly<Record<string, FallbackForm>> = {
  'opaque object: a member written through the object': {
    mount: (width) =>
      mountForm(
        {
          type: 'object',
          properties: {
            box: { type: 'object', options: { terminal: true }, properties: members(width) },
            x: { type: 'number' },
          },
        },
        { box: zeros(width), x: 0 },
      ),
    run: (root, width) => requireAt(root, '/box').setValue({ ...zeros(width), p0: 1 }),
  },
  'opaque object: a leaf write beside it': {
    mount: (width) =>
      mountForm(
        {
          type: 'object',
          properties: {
            box: { type: 'object', options: { terminal: true }, properties: members(width) },
            x: { type: 'number' },
          },
        },
        { box: zeros(width), x: 0 },
      ),
    run: (root) => requireAt(root, '/x').setValue(1),
  },
  'object with a virtual group: a leaf write of a constituent': {
    mount: (width) =>
      mountForm(
        {
          type: 'object',
          properties: {
            g: {
              type: 'object',
              properties: members(width),
              options: { virtual: { vg: { fields: ['p0', 'p1'] } } },
            },
            x: { type: 'number' },
          },
        },
        { g: zeros(width), x: 0 },
      ),
    run: (root) => requireAt(root, '/g/p1').setValue(1),
  },
  'object with a virtual group: a write of the group': {
    mount: (width) =>
      mountForm(
        {
          type: 'object',
          properties: {
            g: {
              type: 'object',
              properties: members(width),
              options: { virtual: { vg: { fields: ['p0', 'p1'] } } },
            },
            x: { type: 'number' },
          },
        },
        { g: zeros(width), x: 0 },
      ),
    run: (root) => requireAt(root, '/g/vg').setValue([2, 3]),
  },
  'opaque object with a virtual group: a member written through the object': {
    mount: (width) =>
      mountForm(
        {
          type: 'object',
          properties: {
            box: {
              type: 'object',
              properties: members(width),
              options: { terminal: true, virtual: { vg: { fields: ['p0', 'p1'] } } },
            },
            x: { type: 'number' },
          },
        },
        { box: zeros(width), x: 0 },
      ),
    run: (root, width) => requireAt(root, '/box').setValue({ ...zeros(width), p1: 1 }),
  },
  'tuple: a leaf write of an element': {
    mount: (width) =>
      mountForm(
        {
          type: 'object',
          properties: {
            t: {
              type: 'array',
              prefixItems: Array.from({ length: width }, () => ({ type: 'number' })),
            },
            x: { type: 'number' },
          },
        },
        { t: Array.from({ length: width }, () => 0), x: 0 },
      ),
    run: (root) => requireAt(root, '/t/0').setValue(1),
  },
};

const WIDTHS = [8, 64, 512] as const;

/** Pinned counts per form and width, measured on d45965a1c. */
const FALLBACK_PINS: Readonly<Record<string, Record<number, FallbackCounts>>> = {
  'opaque object: a member written through the object': {
    8: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 2, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/box live'] },
    64: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 2, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/box live'] },
    512: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 2, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/box live'] },
  },
  'opaque object: a leaf write beside it': {
    8: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 3, fallbacks: 2, fallbackChildren: 0, fallbackFields: ['/box live', '/x live'] },
    64: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 3, fallbacks: 2, fallbackChildren: 0, fallbackFields: ['/box live', '/x live'] },
    512: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 3, fallbacks: 2, fallbackChildren: 0, fallbackFields: ['/box live', '/x live'] },
  },
  'object with a virtual group: a leaf write of a constituent': {
    8: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 4, fallbacks: 2, fallbackChildren: 0, fallbackFields: ['/g/p1 live', '/g/vg live'] },
    64: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 4, fallbacks: 2, fallbackChildren: 0, fallbackFields: ['/g/p1 live', '/g/vg live'] },
    512: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 4, fallbacks: 2, fallbackChildren: 0, fallbackFields: ['/g/p1 live', '/g/vg live'] },
  },
  'object with a virtual group: a write of the group': {
    8: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 5, fallbacks: 3, fallbackChildren: 0, fallbackFields: ['/g/p0 live', '/g/p1 live', '/g/vg live'] },
    64: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 5, fallbacks: 3, fallbackChildren: 0, fallbackFields: ['/g/p0 live', '/g/p1 live', '/g/vg live'] },
    512: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 5, fallbacks: 3, fallbackChildren: 0, fallbackFields: ['/g/p0 live', '/g/p1 live', '/g/vg live'] },
  },
  'opaque object with a virtual group: a member written through the object': {
    8: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 2, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/box live'] },
    64: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 2, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/box live'] },
    512: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 2, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/box live'] },
  },
  'tuple: a leaf write of an element': {
    8: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 3, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/t/0 live'] },
    64: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 3, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/t/0 live'] },
    512: { solves: 1, walkChildrenRead: 0, closeChildrenRead: 0, countReads: 3, fallbacks: 1, fallbackChildren: 0, fallbackFields: ['/t/0 live'] },
  },
};

describe('claim 2: children built for the child count of a container without direct-children information', () => {
  it.each(Object.keys(forms))('%s', (name) => {
    const observed: Record<number, FallbackCounts> = {};
    for (const width of WIDTHS) {
      const root = forms[name].mount(width);
      const counts: FallbackCounts = {
        solves: 0,
        walkChildrenRead: 0,
        closeChildrenRead: 0,
        countReads: 0,
        fallbacks: 0,
        fallbackChildren: 0,
        fallbackFields: [],
      };
      try {
        probe.counts = counts;
        forms[name].run(root, width);
      } finally {
        probe.counts = undefined;
      }
      observed[width] = counts;
    }
    dumpObserved(name, observed);
    expect(observed).toEqual(FALLBACK_PINS[name]);
  });
});
