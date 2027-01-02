import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';
import { createSeedSampler } from './fixtures/createSeedSampler';

/*
 * Reference model for where a declarative value lands and for a reset whose target its own batch hides. The expected values
 * come from closed-form rules, never from a second run of the product: a rule writes a field that shows when its wave begins,
 * also when that wave hides it, and leaves a field that is hidden then as it was; a field that returns shows what it kept; a
 * whole write drops what it does not name; and one entry holds everything below the outermost hidden address.
 *
 * Dimensions: a rule that writes the gate in the same round, a caller value for a hidden address followed by a rule naming it,
 * an exit a later rule cancels, a second exit and a second return, a rule that omits and hides a target a higher rule names, a
 * lower rule naming a descendant and a higher rule naming the whole of an object that leaves, a live whole write that also
 * closes the gate, two whole writes that omit and name the same child, and two resets. One batch or one root Merge write is
 * drawn per seed. The repeated exits need a write to the live object, which a second input makes.
 *
 * Locally and in pre-release, seeds 1 to 3000 draw the earlier dimensions and each whole-exit dimension has 360 consecutive
 * seeds. The pr tier runs the first 60 seeds of each of 32 classes, dimension times batch or Merge (each reset dimension
 * contributes 1 class without Merge; each composite-target dimension contributes 4, parent and virtual targets for each form;
 * the other dimensions contribute 2 each). The seeds of a virtual target run as a test of their own.
 */

type Root = ReturnType<typeof nodeFromJSONSchema>;
type Dimension =
  | 'gateRule'
  | 'callerThenRule'
  | 'exitCancelled'
  | 'exitRepeated'
  | 'exitRepeatedAndCancelled'
  | 'liveWholeExit'
  | 'omissionThenName'
  | 'nameThenOmission'
  | 'layered'
  | 'resetDetached'
  | 'reverseRank'
  | 'resetOverlap';

const DIMENSIONS: readonly Dimension[] = [
  'gateRule',
  'callerThenRule',
  'exitCancelled',
  'exitRepeated',
  'exitRepeatedAndCancelled',
  'layered',
  'resetDetached',
  'reverseRank',
  'resetOverlap',
];

/** Dimensions driven by calls with a subtree reset, which has no single Merge form. */
const RESET_DIMENSIONS: readonly Dimension[] = [
  'resetDetached',
  'resetOverlap',
];

/** Both repeated exits test placement through a composite declarative target. */
const REPEATED_EXIT_DIMENSIONS: readonly Dimension[] = [
  'exitRepeated',
  'exitRepeatedAndCancelled',
];

const WHOLE_EXIT_DIMENSIONS = [
  'liveWholeExit',
  'omissionThenName',
  'nameThenOmission',
] as const;

/** Both composite addresses route to the same stored value. */
const COMPOSITE_DIMENSIONS: readonly Dimension[] = [
  ...REPEATED_EXIT_DIMENSIONS,
  ...WHOLE_EXIT_DIMENSIONS,
];

/** The classes of the seeds whose rules write the object itself, or a virtual group that holds it. */
const readSeedClasses = (isVirtual: boolean) =>
  [...DIMENSIONS, ...WHOLE_EXIT_DIMENSIONS]
    .filter(
      (dimension) => !isVirtual || COMPOSITE_DIMENSIONS.includes(dimension),
    )
    .flatMap((dimension) =>
      (RESET_DIMENSIONS.includes(dimension) ? [false] : [false, true]).map(
        (isMerge) => `${dimension}:${isMerge}`,
      ),
    );

const PRIMARY_SEED_COUNT = 3000;
const SEEDS_PER_WHOLE_EXIT = 360;
const createSampler = (isVirtual: boolean) =>
  createSeedSampler(
    PRIMARY_SEED_COUNT + SEEDS_PER_WHOLE_EXIT * WHOLE_EXIT_DIMENSIONS.length,
    readSeedClasses(isVirtual),
    60,
  );

const rule = (target: string, value: (source: string) => unknown) => ({
  type: 'string' as const,
  controls: {
    inject: (source: unknown) =>
      typeof source === 'string' && source ? { [target]: value(source) } : {},
  },
});

/**
 * src carries `y:<value>` or `x:<value>`: the rule names y, or only its live sibling x. highOuter
 * carries `v:<value>` to name /outer/y in its whole value, or `none` to omit it; lowOuterY is
 * declared before it, so it is the lower winner.
 */
const createSchema = (isVirtual: boolean): AuthoredSchema => ({
  type: 'object',
  ...(isVirtual
    ? { options: { virtual: { roundTripGroup: { fields: ['roundTrip'] } } } }
    : {}),
  properties: {
    outerOn: { type: 'boolean' },
    lowOuterY: rule('../outer/y', () => 'low'),
    outer: {
      type: 'object',
      controls: { active: '/outerOn === true' },
      properties: {
        y: { type: 'string' },
        z: { type: 'string' },
      },
    },
    highOuter: rule('../outer', (source) =>
      source.startsWith('v:') ? { y: source.slice(2), z: 'hz' } : { z: 'hz' },
    ),
    low: rule('../object', () => ({ on: false, x: 'low' })),
    object: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        x: { type: 'string' },
        y: {
          type: 'string',
          controls: { active: '/object/on === true' },
        },
      },
    },
    src: {
      type: 'string',
      controls: {
        inject: (source: unknown) => {
          if (typeof source !== 'string' || !source) return {};
          const [key, value] = source.split(':');
          return { [`../object/${key}`]: value };
        },
      },
    },
    roundTripOn: { type: 'boolean' },
    writeRoundTrip: isVirtual
      ? rule('../roundTripGroup', (source) => [{ y: source }])
      : rule('../roundTrip', (source) => ({ y: source })),
    roundTrip: {
      type: 'object',
      controls: { active: '/roundTripOn === true' },
      properties: {
        y: { type: 'string' },
        z: { type: 'string' },
      },
    },
    reopenRoundTrip: rule('../roundTripOn', () => true),
    closeRoundTripAgain: {
      type: 'string',
      controls: {
        derived:
          '/roundTrip/y === /writeRoundTrip && /roundTrip/y != null ? "closed" : /closeRoundTripAgain',
        inject: (value: unknown) =>
          value === 'closed' ? { '../roundTripOn': false } : {},
      },
    },
    reopenRoundTripAgain: {
      type: 'string',
      controls: {
        derived:
          '/reopenTwice === true && /closeRoundTripAgain === "closed" && /roundTripOn === false ? "open" : /reopenRoundTripAgain',
        inject: (value: unknown) =>
          value === 'open' ? { '../roundTripOn': true } : {},
      },
    },
    reopenTwice: { type: 'boolean' },
    writeAndCloseRoundTrip: {
      type: 'string',
      controls: {
        inject: (source: unknown) =>
          typeof source === 'string' && source
            ? {
                '../roundTripOn': false,
                ...(isVirtual
                  ? { '../roundTripGroup': [{ y: source }] }
                  : { '../roundTrip': { y: source } }),
              }
            : {},
      },
    },
    omitRoundTripY: isVirtual
      ? rule('../roundTripGroup', (source) => [{ z: source }])
      : rule('../roundTrip', (source) => ({ z: source })),
    nameRoundTripY: isVirtual
      ? rule('../roundTripGroup', (source) => [{ y: source }])
      : rule('../roundTrip', (source) => ({ y: source })),
    closeAfterWhole: {
      type: 'string',
      controls: {
        derived:
          '/omitRoundTripY != null && /roundTrip/z === /omitRoundTripY ? "name:" + /omitRoundTripY : /nameRoundTripY != null && /roundTrip/y === /nameRoundTripY ? "omit" : /closeAfterWhole',
        inject: (value: unknown) => {
          if (typeof value !== 'string' || !value) return {};
          const next = value === 'omit' ? { z: 'last' } : { y: value.slice(5) };
          return {
            '../roundTripOn': false,
            ...(isVirtual
              ? { '../roundTripGroup': [next] }
              : { '../roundTrip': next }),
          };
        },
      },
    },
    close: rule('../object/on', () => false),
    reopen: rule('../object/on', () => true),
  },
});

const INITIAL = {
  object: { x: 'x0', y: 'y0' },
  outer: { y: 'oy', z: 'oz' },
  roundTrip: { y: 'initial' },
};

type Values = Readonly<Record<string, unknown>>;

/** The three objects as they show, what is hidden, and the two markers of a repeated exit. */
type Expected = {
  readonly object?: Values;
  readonly outer?: Values;
  readonly roundTrip?: Values;
  readonly hidden: Readonly<Record<string, unknown>>;
  readonly markers: readonly unknown[];
};

const model = (
  dimension: Dimension,
  named: string | undefined,
  caller: string,
  other: string,
  isMerge: boolean,
): Expected => {
  const x = named === undefined ? other : 'x0';
  const start: Expected = {
    object: { on: true, ...INITIAL.object },
    outer: INITIAL.outer,
    roundTrip: INITIAL.roundTrip,
    hidden: {},
    markers: [undefined, undefined],
  };
  switch (dimension) {
    case 'gateRule':
      return {
        ...start,
        object: { on: false, x },
        hidden: { '/object/y': named ?? 'y0' },
      };
    // The caller names a key of the object, and the hidden field of that name keeps its own source.
    case 'callerThenRule':
      return {
        ...start,
        object: { on: false, x, y: caller },
        hidden: { '/object/y': 'y0' },
      };
    case 'exitCancelled':
      return { ...start, object: { on: true, x, y: 'y0' } };
    case 'exitRepeated':
    case 'exitRepeatedAndCancelled':
      return start;
    // The lower rule drops y and hides it, so only a rule of the same wave still finds a target.
    case 'layered':
      return {
        ...start,
        object: { on: false, x: named === undefined ? other : 'low' },
        hidden: isMerge && named !== undefined ? { '/object/y': named } : {},
      };
    case 'reverseRank':
      return {
        ...start,
        outer: undefined,
        hidden: { '/outer': INITIAL.outer },
      };
    case 'liveWholeExit':
    case 'omissionThenName':
      return {
        ...start,
        roundTrip: undefined,
        hidden: { '/roundTrip': { y: caller } },
      };
    case 'nameThenOmission':
      return {
        ...start,
        roundTrip: undefined,
        hidden: { '/roundTrip': { z: 'last' } },
      };
    case 'resetDetached':
      return {
        ...start,
        object: { on: false, x: 'x0' },
        hidden: { '/object/y': caller },
      };
    // The Merge names only z, and the reset finds no live target.
    case 'resetOverlap':
      return {
        ...start,
        outer: undefined,
        hidden: { '/outer': { y: caller, z: 'lateZ' } },
      };
  }
};

const observe = (root: Root): Expected => ({
  object: root.find('/object')?.value as Values | undefined,
  outer: root.find('/outer')?.value as Values | undefined,
  roundTrip: root.find('/roundTrip')?.value as Values | undefined,
  hidden: Object.fromEntries(
    root.inactiveValues.map(({ path, value }) => [path, value]),
  ),
  markers: [
    root.find('/closeRoundTripAgain')?.value,
    root.find('/reopenRoundTripAgain')?.value,
  ],
});

it.each([
  ['an object', false],
  ['a virtual group', true],
])(
  'places each declarative value for %s where the routing model says',
  (_target, isGroup) => {
    const sampler = createSampler(isGroup);
    for (let seed = 1; sampler.has(seed); seed++) {
      let state = seed;
      const random = (limit: number) => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return (state >>> 8) % limit;
      };
      const dimension =
        seed <= PRIMARY_SEED_COUNT
          ? DIMENSIONS[random(DIMENSIONS.length)]
          : WHOLE_EXIT_DIMENSIONS[
              Math.floor((seed - PRIMARY_SEED_COUNT - 1) / SEEDS_PER_WHOLE_EXIT)
            ];
      // One reserved draw keeps the later draws of every seed in place.
      random(3);
      const isMerge = !RESET_DIMENSIONS.includes(dimension) && random(2) === 1;
      const isVirtual =
        COMPOSITE_DIMENSIONS.includes(dimension) && random(2) === 1;
      if (isVirtual !== isGroup || !sampler.accept(`${dimension}:${isMerge}`))
        continue;
      const named = random(3) === 0 ? undefined : `v${seed}`;
      const caller = `c${seed}`;
      const source = named !== undefined ? `y:${named}` : `x:${seed}`;
      const on = dimension !== 'callerThenRule';
      const root = nodeFromJSONSchema({
        jsonSchema: createSchema(isVirtual),
        defaultValue: {
          ...INITIAL,
          object: { on, ...INITIAL.object },
          outerOn: true,
          roundTripOn: true,
        },
        validationMode: ValidationMode.None,
      });
      const merges: Record<
        Exclude<Dimension, 'resetDetached' | 'resetOverlap'>,
        Record<string, unknown>
      > = {
        gateRule: { src: source, close: 'c' },
        callerThenRule: { object: { y: caller }, src: source },
        exitCancelled: { object: { on: false }, src: source, reopen: 'r' },
        exitRepeated: {
          roundTripOn: false,
          writeRoundTrip: caller,
          reopenRoundTrip: 'r',
        },
        exitRepeatedAndCancelled: {
          roundTripOn: false,
          writeRoundTrip: caller,
          reopenRoundTrip: 'r',
          reopenTwice: true,
        },
        liveWholeExit: { writeAndCloseRoundTrip: caller },
        omissionThenName: { omitRoundTripY: caller },
        nameThenOmission: { nameRoundTripY: caller },
        layered: { low: 'l', src: source },
        reverseRank: {
          outerOn: false,
          lowOuterY: 'l',
          highOuter: named !== undefined ? `v:${named}` : 'none',
        },
      };
      if (dimension === 'resetDetached') {
        root.batch(() => {
          const y = root.find('/object/y')!;
          y.setValue(caller);
          root.find('/object/on')!.setValue(false);
          y.resetSubtree();
        });
      } else if (dimension === 'resetOverlap') {
        root.batch(() => {
          const outer = root.find('/outer')!;
          outer.setValue({ y: caller, z: 'earlyZ' });
          root.setValue(
            { outerOn: false, outer: { z: 'lateZ' } },
            WriteOption.Merge,
          );
          outer.resetSubtree();
        });
      } else if (isMerge) root.setValue(merges[dimension], WriteOption.Merge);
      else
        root.batch(() => {
          for (const [key, value] of Object.entries(merges[dimension]))
            root.setValue({ [key]: value }, WriteOption.Merge);
        });
      const label = `seed=${seed} ${dimension} merge=${isMerge} named=${named}`;
      const expected = model(dimension, named, caller, String(seed), isMerge);
      expect(observe(root), label).toEqual(expected);
      if (!REPEATED_EXIT_DIMENSIONS.includes(dimension)) continue;
      // Now the object shows, so the write lands, closes the gate once more, and opens it again where asked.
      const isOpenAgain = dimension === 'exitRepeatedAndCancelled';
      const late = { y: `late${seed}` };
      root.find('/writeRoundTrip')!.setValue(late.y);
      expect(observe(root), label).toEqual({
        ...expected,
        roundTrip: isOpenAgain ? late : undefined,
        hidden: isOpenAgain ? {} : { '/roundTrip': late },
        markers: ['closed', isOpenAgain ? 'open' : undefined],
      });
    }
    expect(sampler.shortfall()).toEqual([]);
  },
  120_000,
);
