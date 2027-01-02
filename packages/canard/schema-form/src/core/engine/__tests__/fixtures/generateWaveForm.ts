import type { Address } from '../wave-reference/algebra';
import type { FormInput } from '../wave-reference/waveForm';
import type { Random } from './createRandom';

/** A schema fragment under construction. */
type Draft = Record<string, any>;
/** One generated form with its inputs. */
export interface WaveCase {
  readonly schema: Draft;
  readonly initial: Draft;
  readonly inputs: readonly FormInput[];
  /** Features the form uses, for the coverage report. */
  readonly features: ReadonlySet<string>;
}
/** Which features a generated form may use. */
export interface WaveProfile {
  readonly gates: boolean;
  readonly injections: boolean;
  readonly fragments: boolean;
  readonly output: boolean;
}

const NUMBERS = ['a', 'b', 'c', 'd'];
const ROW_NUMBERS = ['q', 'r'];

/** Draw one form and its inputs. The same random source always gives the same case. */
export function generateWaveForm(
  random: Random,
  profile: WaveProfile,
): WaveCase {
  const features = new Set<string>();
  const use = <Value>(feature: string, value: Value): Value => {
    features.add(feature);
    return value;
  };
  const chance = (share: number) => random.next() < share;
  const number = () => random.int(4);

  const gateFor = (names: readonly string[]): string => {
    const name = random.pick(names);
    return random.pick([
      `../${name} === 1`,
      `../${name} > 1`,
      `../${name} === undefined`,
      '/a === 1',
      '/a > 0',
    ]);
  };
  const formulaFor = (names: readonly string[]): string => {
    const left = random.pick(names);
    return random.pick([
      `../${left} + 1`,
      `../${left} * 2`,
      `../${left}`,
      `../${left} + ../${random.pick(names)}`,
      '/b + 1',
      `Math.min(../${left} + 1, 5)`,
    ]);
  };
  const handlerFor = (targets: readonly string[]) => {
    const target = random.pick(targets);
    const other = random.pick(targets);
    return use(
      'inject',
      random.pick<(value: any, context: any) => any>([
        (value) => (value === undefined ? undefined : { [target]: value }),
        (value) =>
          value === undefined ? undefined : { [target]: (value + 1) % 5 },
        (value) => (value === 1 ? { [target]: undefined } : undefined),
        (value) => (value === 2 ? { [target]: 3, [other]: 1 } : undefined),
        (value) =>
          value === 2 ? { [target]: 3, [target + '']: 1 } : undefined,
        (_, { rootValue }) => ({ [target]: rootValue?.b ?? 0 }),
      ]),
    );
  };
  const decorate = (
    draft: Draft,
    name: string,
    siblings: readonly string[],
    targets: readonly string[],
  ): Draft => {
    const others = siblings.filter((sibling) => sibling !== name);
    const controls: Draft = {};
    if (chance(0.3)) draft.default = use('default', number());
    if (profile.gates && chance(0.3))
      controls.active = use('gate', gateFor(others));
    if (chance(0.3)) controls.derived = use('derived', formulaFor(others));
    if (profile.injections && chance(0.25))
      controls.inject = handlerFor(targets);
    if (Object.keys(controls).length > 0) draft.controls = controls;
    return draft;
  };

  const rootTargets = [
    ...NUMBERS.map((name) => '/' + name),
    '/o/x',
    '/rows/0/q',
    '/rows/1',
  ];
  const properties: Draft = {};
  for (const name of NUMBERS)
    properties[name] = decorate({ type: 'number' }, name, NUMBERS, rootTargets);
  if (chance(0.6)) {
    const text: Draft = { type: 'string' };
    if (profile.output && chance(0.3))
      text.options = use('omitEmpty', { omitEmpty: chance(0.5) });
    if (chance(0.3)) text.default = 'D';
    if (profile.gates && chance(0.3))
      text.controls = { active: gateFor(NUMBERS) };
    properties.s = use('string', text);
    if (profile.gates && chance(0.5))
      properties.t = {
        type: 'number',
        default: 7,
        controls: {
          active: random.pick(["../s === ''", '../s === undefined']),
        },
      };
  }
  if (chance(0.6)) {
    const child: Draft = { type: 'object', properties: {} };
    for (const name of ['x', 'y'])
      child.properties[name] = decorate(
        { type: 'number' },
        name,
        ['x', 'y'],
        rootTargets,
      );
    if (profile.gates && chance(0.4))
      child.controls = use('gated object', { active: gateFor(NUMBERS) });
    properties.o = use('object', child);
  }
  let rowKind: 'number' | 'string' | 'object' | undefined;
  if (chance(0.6)) {
    rowKind = random.pick(['number', 'string', 'object'] as const);
    let items: Draft = { type: rowKind };
    if (rowKind === 'object') {
      items.properties = {};
      for (const name of ROW_NUMBERS)
        items.properties[name] = decorate(
          { type: 'number' },
          name,
          ROW_NUMBERS,
          rootTargets,
        );
    } else if (rowKind === 'number' && chance(0.4))
      items.default = use('item default', number());
    if (profile.output && rowKind === 'string' && chance(0.3))
      items.options = use('item omitEmpty', { omitEmpty: true });
    properties.rows = use(rowKind + ' rows', { type: 'array', items });
    if (profile.output && chance(0.3))
      properties.rows.options = use('omitTrailingEmpty', {
        omitTrailingEmpty: true,
      });
    if (profile.gates && chance(0.3))
      properties.rows.controls = use('gated array', {
        active: gateFor(NUMBERS),
      });
    items = properties.rows;
  }
  const schema: Draft = { type: 'object', properties };
  if (profile.fragments) {
    if (chance(0.4)) {
      const name = random.pick(NUMBERS);
      const fragment: Draft = {
        properties: { [name]: decorate({}, name, NUMBERS, rootTargets) },
      };
      if (profile.gates && chance(0.5))
        fragment.controls = { active: './b === 1' };
      schema.allOf = use('allOf', [fragment]);
    }
    if (chance(0.3)) {
      schema.properties.kind = { type: 'number' };
      schema.controls = { discriminator: 'kind' };
      schema.oneOf = use(
        'oneOf',
        [0, 1].map((tag) => ({
          properties: {
            kind: { type: 'number', const: tag },
            v: {
              type: random.pick(['number', 'string']),
              ...(chance(0.5) && { default: tag }),
            },
          },
        })),
      );
    }
    if (chance(0.3))
      Object.assign(
        schema,
        use('if', {
          if: { required: ['a'], properties: { a: { const: 1 } } },
          then: {
            properties: {
              w: { type: 'number', ...(chance(0.5) && { default: 4 }) },
            },
          },
          else: {
            properties: {
              z: { type: 'number', ...(chance(0.5) && { default: 5 }) },
            },
          },
        }),
      );
  }

  const maybe = (share: number, key: string, value: unknown): Draft =>
    chance(share) ? { [key]: value } : {};
  const drawRow = (): unknown => {
    if (rowKind === 'number') return number();
    if (rowKind === 'string') return random.pick(['', 'p', 'q']);
    return { ...maybe(0.6, 'q', number()), ...maybe(0.4, 'r', number()) };
  };
  const drawValue = (share: number): Draft => ({
    ...Object.assign(
      {},
      ...NUMBERS.map((name) => maybe(share, name, number())),
    ),
    ...(properties.s ? maybe(share, 's', random.pick(['', 'p'])) : {}),
    ...(properties.o
      ? maybe(share, 'o', {
          ...maybe(0.5, 'x', number()),
          ...maybe(0.5, 'y', number()),
        })
      : {}),
    ...(schema.oneOf
      ? {
          ...maybe(share, 'kind', random.int(2)),
          ...maybe(share / 2, 'v', number()),
        }
      : {}),
  });
  const initial = drawValue(0.6);
  if (rowKind && chance(0.7))
    initial.rows = Array.from({ length: random.int(3) }, drawRow);
  const drawInput = (): FormInput => {
    const kind = random.next();
    if (kind < 0.12)
      return use('merge', { type: 'merge', value: drawValue(0.4) });
    if (kind < 0.2)
      return use('overwrite', { type: 'overwrite', value: drawValue(0.5) });
    if (rowKind && kind < 0.55) {
      const path: Address = ['rows'];
      const verb = random.pick([
        'push',
        'pushNothing',
        'insert',
        'remove',
        'pop',
        'clear',
        'replace',
        'item',
        'item',
      ] as const);
      features.add(verb);
      const index = random.int(3);
      if (verb === 'push')
        return {
          type: 'array',
          path,
          edit: { type: 'push', value: drawRow() },
        };
      if (verb === 'pushNothing')
        return {
          type: 'array',
          path,
          edit: { type: 'push', value: undefined },
        };
      if (verb === 'insert')
        return {
          type: 'array',
          path,
          edit: { type: 'insert', index: 0, value: drawRow() },
        };
      if (verb === 'remove')
        return { type: 'array', path, edit: { type: 'remove', index } };
      if (verb === 'pop' || verb === 'clear')
        return { type: 'array', path, edit: { type: verb } };
      if (verb === 'replace')
        return {
          type: 'array',
          path,
          edit: {
            type: 'replace',
            items: Array.from({ length: random.int(3) }, drawRow),
          },
        };
      return rowKind === 'object'
        ? {
            type: 'set',
            path: ['rows', index, random.pick(ROW_NUMBERS)],
            value: chance(0.2) ? undefined : number(),
          }
        : {
            type: 'set',
            path: ['rows', index],
            value: chance(0.2) ? undefined : drawRow(),
          };
    }
    if (properties.o && kind < 0.65)
      return {
        type: 'set',
        path: ['o', random.pick(['x', 'y'])],
        value: number(),
      };
    if (properties.s && kind < 0.72)
      return {
        type: 'set',
        path: ['s'],
        value: random.pick(['', 'p', undefined]),
      };
    if (schema.oneOf && kind < 0.8)
      return { type: 'set', path: ['kind'], value: random.int(2) };
    return {
      type: 'set',
      path: [random.pick(NUMBERS)],
      value: chance(0.15) ? undefined : number(),
    };
  };
  return {
    schema,
    initial,
    inputs: Array.from({ length: 1 + random.int(7) }, drawInput),
    features,
  };
}
