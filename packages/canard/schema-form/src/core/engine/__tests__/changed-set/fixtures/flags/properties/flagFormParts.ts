import type { FlagSite, FormOp } from './types';

/** Chooses one of the options; the generator's seeded source decides. */
export type Pick = <Option>(options: readonly Option[]) => Option;

/** One part of a generated form: a flag of one read kind with the fields it needs. */
export interface FormPart {
  /** Root properties the part adds; every name carries the part's index. */
  readonly properties: Record<string, object>;
  /** Root `allOf` entries the part adds. */
  readonly allOf?: readonly object[];
  /** Load data of the part's properties. */
  readonly value: Record<string, unknown>;
  /** The part's flag. */
  readonly site: FlagSite;
  /** Whether the part holds a loop that a write can exhaust. */
  readonly isLoop?: boolean;
  /** Draw one operation that changes what the flag reads, or what selects or hosts it. */
  readonly drawOp: (pick: Pick) => FormOp;
}

/** A flag host `h<k>` whose `visible` calls `f`, and its twin gate `t<k>` reading the same `read`. */
const flagAndTwin = (k: number, read: string, probe = 'f') => ({
  [`h${k}`]: { type: 'string', controls: { visible: `@.${probe}(${k}, ${read})` } },
  [`t${k}`]: { type: 'string', controls: { active: `@.t(${k}, ${read})` } },
});

/** The site of a flag hosted at `/h<k>`. */
const atHost = (k: number, hasTwin = true): FlagSite => ({ id: k, hosts: `^/h${k}$`, hasTwin });

/** A write of one of `values` at `path`. */
const write = (pick: Pick, path: string, values: readonly unknown[]): FormOp => ({
  kind: 'write',
  path,
  value: pick(values),
});

/** A list whose operations keep at least `floor` items, so every address they name exists. */
const listOps = (path: string, length: number, item: () => unknown, floor: number) => ({
  insert: (): FormOp => (length++, { kind: 'insert', path, index: 0, value: item() }),
  push: (): FormOp => (length++, { kind: 'push', path, value: item() }),
  remove: (): FormOp | undefined =>
    length > floor ? (length--, { kind: 'remove', path, index: 0 }) : undefined,
});

/**
 * Every read kind of design-flags-as-readers section 2, as a part builder: a value by relative
 * and by absolute path, a gated sibling, a whole object whose child a gate removes, an array
 * position, an item host with its lifetime, the context, the host itself under a formula, an
 * owner's `fields` flag, a flag selected by the parent's `allOf`, a flag on a gated host, a flag
 * behind a loop, and a throwing flag. The loop's flag is false while the loop is off and on its
 * diagnostic values, so blocking it (which contributes nothing, all default) changes its flags.
 */
export const FLAG_FORM_PARTS: Readonly<Record<string, (k: number) => FormPart>> = {
  sibling: (k) => ({
    properties: { [`a${k}`]: { type: 'number' }, ...flagAndTwin(k, `../a${k}`) },
    value: { [`a${k}`]: 1 },
    site: atHost(k),
    drawOp: (pick) => write(pick, `/a${k}`, [0, 2, undefined]),
  }),
  absolute: (k) => ({
    properties: { [`a${k}`]: { type: 'string' }, ...flagAndTwin(k, `/a${k}`) },
    value: { [`a${k}`]: 'a' },
    site: atHost(k),
    drawOp: (pick) => write(pick, `/a${k}`, ['', 'b', undefined]),
  }),
  gatedSibling: (k) => ({
    properties: {
      [`on${k}`]: { type: 'boolean' },
      [`g${k}`]: { type: 'number', controls: { active: `../on${k}` } },
      ...flagAndTwin(k, `../g${k}`),
    },
    value: { [`on${k}`]: true, [`g${k}`]: 1 },
    site: atHost(k),
    drawOp: (pick) =>
      pick([`/on${k}`, `/g${k}`]) === `/on${k}`
        ? write(pick, `/on${k}`, [true, false])
        : write(pick, `/g${k}`, [2, undefined]),
  }),
  object: (k) => ({
    properties: {
      [`on${k}`]: { type: 'boolean' },
      [`o${k}`]: {
        type: 'object',
        properties: {
          x: { type: 'string', controls: { active: `../../on${k}` } },
          y: { type: 'string' },
        },
      },
      ...flagAndTwin(k, `../o${k}`),
    },
    value: { [`on${k}`]: true, [`o${k}`]: { x: 'x', y: 'y' } },
    site: atHost(k),
    drawOp: (pick) =>
      pick([`/on${k}`, `/o${k}/y`]) === `/on${k}`
        ? write(pick, `/on${k}`, [true, false])
        : write(pick, `/o${k}/y`, ['', 'z']),
  }),
  position: (k) => {
    const list = listOps(`/l${k}`, 2, () => 'z', 2);
    return {
      properties: {
        [`l${k}`]: { type: 'array', items: { type: 'string' } },
        ...flagAndTwin(k, `../l${k}/1`),
      },
      value: { [`l${k}`]: ['a', 'b'] },
      site: atHost(k),
      drawOp: (pick) =>
        pick([list.insert, list.push, list.remove])() ?? write(pick, `/l${k}/1`, ['', 'q']),
    };
  },
  itemHost: (k) => {
    const list = listOps(`/m${k}`, 1, () => ({ v: 'b' }), 1);
    return {
      properties: {
        [`m${k}`]: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              v: { type: 'string' },
              t: { type: 'string', controls: { active: `@.t(${k}, ../v)` } },
            },
            controls: { visible: `@.f(${k}, ./v)` },
          },
        },
      },
      value: { [`m${k}`]: [{ v: 'a' }] },
      site: { id: k, hosts: `^/m${k}/\\d+$`, hasTwin: true },
      drawOp: (pick) =>
        pick([list.insert, list.push, list.remove])() ?? write(pick, `/m${k}/0/v`, ['', 'c']),
    };
  },
  context: (k) => ({
    properties: flagAndTwin(k, '@.v'),
    value: {},
    site: atHost(k),
    drawOp: (pick) => ({ kind: 'context', v: pick([1, 2, '', undefined]) }),
  }),
  ownHost: (k) => ({
    properties: {
      [`a${k}`]: { type: 'number' },
      [`h${k}`]: {
        type: 'number',
        controls: { derived: `../a${k} > 0 ? ../a${k} : null`, visible: `@.f(${k}, ../h${k})` },
      },
      [`t${k}`]: { type: 'string', controls: { active: `@.t(${k}, ../h${k})` } },
    },
    value: { [`a${k}`]: 1 },
    site: atHost(k),
    drawOp: (pick) => write(pick, `/a${k}`, [0, 2, 3]),
  }),
  fieldsOwner: (k) => ({
    properties: {
      [`s${k}`]: { type: 'string' },
      [`o${k}`]: {
        type: 'object',
        properties: { m: { type: 'string' }, n: { type: 'string' } },
        controls: {
          fields: [{ targets: ['m', 'n'], controls: { visible: `@.f(${k}, ../s${k})` } }],
        },
      },
      [`t${k}`]: { type: 'string', controls: { active: `@.t(${k}, ../s${k})` } },
    },
    value: { [`s${k}`]: 's', [`o${k}`]: { m: 'm', n: 'n' } },
    site: { id: k, hosts: `^/o${k}/(m|n)$`, hasTwin: true },
    drawOp: (pick) =>
      pick([`/s${k}`, `/o${k}/m`]) === `/s${k}`
        ? write(pick, `/s${k}`, ['', 't'])
        : write(pick, `/o${k}/m`, ['q', '']),
  }),
  parentAllOf: (k) => ({
    properties: {
      [`on${k}`]: { type: 'boolean' },
      [`a${k}`]: { type: 'string' },
      [`h${k}`]: { type: 'string' },
    },
    allOf: [
      {
        if: { properties: { [`on${k}`]: { const: true } } },
        then: { properties: { [`h${k}`]: { controls: { visible: `@.f(${k}, ../a${k})` } } } },
      },
    ],
    value: { [`on${k}`]: false, [`a${k}`]: 'a' },
    site: atHost(k, false),
    drawOp: (pick) =>
      pick([`/on${k}`, `/a${k}`]) === `/on${k}`
        ? write(pick, `/on${k}`, [true, false])
        : write(pick, `/a${k}`, ['', 'b']),
  }),
  gatedHost: (k) => ({
    properties: {
      [`on${k}`]: { type: 'boolean' },
      [`a${k}`]: { type: 'string' },
      [`h${k}`]: {
        type: 'string',
        controls: { active: `../on${k}`, visible: `@.f(${k}, ../a${k})` },
      },
      [`t${k}`]: { type: 'string', controls: { active: `@.t(${k}, ../a${k})` } },
    },
    value: { [`on${k}`]: true, [`a${k}`]: 'a' },
    site: atHost(k),
    drawOp: (pick) =>
      pick([`/on${k}`, `/a${k}`]) === `/on${k}`
        ? write(pick, `/on${k}`, [true, false])
        : write(pick, `/a${k}`, ['', 'b']),
  }),
  loop: (k) => ({
    properties: {
      [`on${k}`]: { type: 'boolean' },
      [`x${k}`]: { type: 'number', controls: { derived: `../on${k} ? (../y${k} ?? 0) + 1 : 0` } },
      [`y${k}`]: { type: 'number', controls: { derived: `../on${k} ? (../x${k} ?? 0) + 1 : 0` } },
      [`h${k}`]: { type: 'string', controls: { visible: `@.f(${k}, ../x${k} === 1)` } },
    },
    value: { [`on${k}`]: false },
    site: atHost(k, false),
    isLoop: true,
    drawOp: (pick) => write(pick, `/on${k}`, [true, false]),
  }),
  throwing: (k) => ({
    properties: { [`a${k}`]: { type: 'string' }, ...flagAndTwin(k, `../a${k}`, 'boom') },
    value: { [`a${k}`]: 'a' },
    site: atHost(k),
    drawOp: (pick) => write(pick, `/a${k}`, ['x', 'ok', '']),
  }),
};
