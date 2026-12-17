import type { AuthoredSchema } from '../../foundations/types/jsonSchema';
import type { Schema, Value, Write } from './types';

/** A write history with the expected source and misfit at its observed address. */
interface WriteCase {
  /** Behavior named by the test. */
  readonly title: string;
  /** Schema shared by the production engine and reference. */
  readonly schema: AuthoredSchema & Schema;
  /** Initial raw data. */
  readonly load: Value;
  /** Writes in caller order. */
  readonly writes: readonly Write[];
  /** Address observed at the end of the history. */
  readonly path: string;
  /** Final retained source. */
  readonly source: Value;
  /** Whether the final source is rejected. */
  readonly misfit: boolean;
}

const number = { type: 'number' } as const;
const string = { type: 'string' } as const;
const array = { type: 'array', items: string } as const;
const numbers = { type: 'object', properties: { n: number } } as const;
const box = { type: 'object', properties: { n: number } } as const;
const boolean = { type: 'boolean' } as const;

/** Histories checking addressed equality and preservation at other addresses. */
export const equalMisfitWriteCases: readonly WriteCase[] = [
  {
    title: 'clears a rejected number source with undefined',
    schema: numbers,
    load: { n: 'x' },
    writes: [{ path: '/n', value: undefined }],
    path: '/n',
    source: undefined,
    misfit: false,
  },
  {
    title: 'stores null at a number field while keeping misfit on',
    schema: numbers,
    load: { n: 'x' },
    writes: [{ path: '/n', value: null }],
    path: '/n',
    source: null,
    misfit: true,
  },
  {
    title: 'clears a rejected root array source with an empty array',
    schema: array,
    load: 'ab',
    writes: [{ path: '', value: [] }],
    path: '',
    source: [],
    misfit: false,
  },
  {
    title: 'clears a rejected child array source with an empty array',
    schema: { type: 'object', properties: { list: array } },
    load: { list: 'ab' },
    writes: [{ path: '/list', value: [] }],
    path: '/list',
    source: [],
    misfit: false,
  },
  {
    title: 'clears a rejected object source with an empty object',
    schema: { type: 'object', properties: { box } },
    load: { box: 'wrong' },
    writes: [{ path: '/box', value: {} }],
    path: '/box',
    source: {},
    misfit: false,
  },
  {
    title: 'keeps an unread child when the root echoes its output',
    schema: { type: 'object', properties: { n: number, k: number } },
    load: { n: 'x', k: 1 },
    writes: [{ path: '', value: { k: 1 } }],
    path: '/n',
    source: 'x',
    misfit: true,
  },
  {
    title: 'keeps an unread child when a nested parent echoes its output',
    schema: {
      type: 'object',
      properties: {
        box: { type: 'object', properties: { n: number, k: number } },
      },
    },
    load: { box: { n: 'x', k: 1 } },
    writes: [{ path: '/box', value: { k: 1 } }],
    path: '/box/n',
    source: 'x',
    misfit: true,
  },
  {
    title: 'keeps the accepted spelling when a number echoes its output',
    schema: numbers,
    load: { n: '3' },
    writes: [{ path: '/n', value: 3 }],
    path: '/n',
    source: '3',
    misfit: false,
  },
  {
    title: 'keeps a live empty array item when it echoes null',
    schema: array,
    load: [null],
    writes: [{ path: '/0', value: null }],
    path: '/0',
    source: null,
    misfit: false,
  },
  ...(
    [
      { ...array, default: [] },
      { ...box, default: {} },
    ] as const
  ).map(
    (field): WriteCase => ({
      title:
        'installs an equal-output default at an appearing misfit ' + field.type,
      schema: {
        type: 'object',
        properties: {
          open: boolean,
          field: {
            ...field,
            options: { omitEmpty: false },
            controls: { active: '../open === true' },
          },
        },
      },
      load: { open: false, field: 'unread' },
      writes: [{ path: '/open', value: true }],
      path: '/field',
      source: field.default,
      misfit: false,
    }),
  ),
  {
    title: 'injects an equal-output empty array at a misfit',
    schema: {
      type: 'object',
      properties: {
        trigger: {
          type: 'boolean',
          controls: {
            injectTo: (value: unknown) =>
              value === true ? { '/list': [] } : undefined,
          },
        },
        list: { ...array, options: { omitEmpty: false } },
      },
    },
    load: { trigger: false, list: 'ab' },
    writes: [{ path: '/trigger', value: true }],
    path: '/list',
    source: [],
    misfit: false,
  },
  ...(
    [
      {
        schema: string,
        source: 'kept',
        placeholder: null,
        path: '/list/0',
        read: 'kept',
      },
      {
        schema: box,
        source: { n: 5 },
        placeholder: {},
        path: '/list/0/n',
        read: 5,
      },
      {
        schema: array,
        source: ['kept'],
        placeholder: [],
        path: '/list/0/0',
        read: 'kept',
      },
    ] as const
  ).map(
    (item): WriteCase => ({
      title:
        'keeps the ' +
        item.schema.type +
        ' source when an inactive item echoes its placeholder',
      schema: {
        type: 'object',
        properties: {
          open: boolean,
          trigger: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true ? { '/list/0': item.placeholder } : undefined,
            },
          },
          list: {
            type: 'array',
            allOf: [
              { controls: { active: '#/open === true' }, items: item.schema },
            ],
          },
        },
      },
      load: { open: true, trigger: false, list: [item.source] },
      writes: [
        { path: '/open', value: false },
        { path: '/trigger', value: true },
        { path: '/open', value: true },
      ],
      path: item.path,
      source: item.read,
      misfit: false,
    }),
  ),
  ...([5, 'x'] as const).flatMap((source): WriteCase[] => [
    {
      title:
        'keeps ' + JSON.stringify(source) + ' when a formula yields undefined',
      schema: {
        type: 'object',
        properties: {
          trigger: boolean,
          n: {
            type: 'number',
            controls: {
              derived:
                '../trigger ? ' + JSON.stringify(source) + ' : undefined',
            },
          },
        },
      },
      load: { trigger: false },
      writes: [
        { path: '/trigger', value: true },
        { path: '/trigger', value: false },
      ],
      path: '/n',
      source,
      misfit: source === 'x',
    },
    {
      title:
        'keeps ' +
        JSON.stringify(source) +
        ' when injection yields an undefined entry',
      schema: {
        type: 'object',
        properties: {
          trigger: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) => ({
                '/n': value === true ? source : undefined,
              }),
            },
          },
          n: number,
        },
      },
      load: { trigger: false },
      writes: [
        { path: '/trigger', value: true },
        { path: '/trigger', value: false },
      ],
      path: '/n',
      source,
      misfit: source === 'x',
    },
  ]),
];
