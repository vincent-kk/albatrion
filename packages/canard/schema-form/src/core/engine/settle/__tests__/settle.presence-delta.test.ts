import { afterEach, expect, it, vi } from 'vitest';

import type { PlainNode } from '../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { FieldNodeEventType } from '../../record';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { getHostDerived } from '../../utils/cache/derivedRecords';
import { settleFieldNodeMount } from '../entries';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import type { PreparedStaticHost } from '../utils/compute/childSelection/utils/prepareStaticHost';
import { collectPresenceChangeNames } from '../utils/dependencies/collectPresenceChangeNames';
import { getSettlementScratch } from '../utils/scratch/getSettlementScratch';
import { releaseSettlementScratch } from '../utils/scratch/releaseSettlementScratch';
import { createSettlementContext } from '../utils/settlement/createSettlementContext';
import { writeFieldNode } from '../utils/write/writeFieldNode';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';
import { observePresenceChangeNames } from './helpers/observePresenceChangeNames';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-b9-presence-delta
it('does not enumerate the previous 1000-sibling shape on a steady switch', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      type: { type: 'string', default: 'a' },
      ...Object.fromEntries(
        Array.from({ length: 1000 }, (_, index) => [
          `pad_${index}`,
          { type: 'number', default: index },
        ]),
      ),
    },
    oneOf: ['a', 'b'].map((type) => ({
      controls: { active: `./type === "${type}"` },
      properties: { x: { type: 'string', default: type } },
    })),
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  writeSettlementFixture(
    root.__childrenByName__!.type,
    'b',
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  let scans = 0;
  root.__childrenByName__ = new Proxy(root.__childrenByName__!, {
    ownKeys(target) {
      scans++;
      return Reflect.ownKeys(target);
    },
  });
  writeSettlementFixture(
    root.__childrenByName__.type,
    'a',
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(scans).toBe(0);
  expect(root.__value__).toMatchObject({ type: 'a', x: 'a', pad_999: 999 });
});

it('keeps actual multi-round dynamic key order instead of authored admission order', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: { type: { type: 'boolean', default: false } },
    allOf: [
      {
        controls: { active: './type && ./q === "on"' },
        properties: { p: { type: 'string', default: 'p' } },
      },
      {
        controls: { active: './type' },
        properties: { q: { type: 'string', default: 'on' } },
      },
    ],
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  const counts = observePresenceChangeNames();
  writeSettlementFixture(
    root.__childrenByName__!.type,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(
    Reflect.get(getHostDerived(root).preparedStaticHost!, 'dynamicNames'),
  ).toEqual(
    Object.keys(root.__childrenByName__!).filter(
      (name) => name === 'p' || name === 'q',
    ),
  );
  expect(root.__value__).toEqual({ type: true, p: 'p', q: 'on' });
  writeSettlementFixture(
    root.__childrenByName__!.type,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(counts.bounded).toBeGreaterThan(0);
});

it('matches full presence traversal across a 1000-sibling switch', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      kind: { type: 'boolean', default: false },
      ...Object.fromEntries(
        Array.from({ length: 1000 }, (_, index) => [
          `pad_${index}`,
          { type: 'number' },
        ]),
      ),
    },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { [kind ? 'b' : 'a']: { type: 'string' } },
    })),
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  const counts = observePresenceChangeNames();
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(counts.bounded).toBeGreaterThan(0);
});

it('matches full presence traversal when a nullable prepared host is nullified and restored', () => {
  const { root } = createTestTree({
    type: ['object', 'null'],
    properties: { kind: { type: 'boolean', default: false } },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { x: { type: 'string', default: String(kind) } },
    })),
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  const counts = observePresenceChangeNames();
  writeSettlementFixture(
    root,
    null,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  writeSettlementFixture(
    root,
    { kind: false },
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(counts.calls).toBeGreaterThan(0);
  expect(counts.null + counts.missing).toBeGreaterThan(0);
});

it('matches full presence traversal when a prepared host exits and re-enters', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: { show: { type: 'boolean', default: true } },
    oneOf: [
      {
        controls: { active: './show' },
        properties: {
          host: {
            type: 'object',
            properties: { kind: { type: 'boolean', default: false } },
            oneOf: [false, true].map((kind) => ({
              controls: { active: `./kind === ${kind}` },
              properties: { x: { type: 'string' } },
            })),
          },
        },
      },
    ],
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  writeSettlementFixture(
    root.__childrenByName__!.host.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  const counts = observePresenceChangeNames();
  writeSettlementFixture(
    root.__childrenByName__!.show,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  writeSettlementFixture(
    root.__childrenByName__!.show,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(root.__childrenByName__!.host.__childrenByName__!.kind).toBeDefined();
  expect(
    counts.missing +
      counts.enteredNodes +
      counts.exitedNodes +
      counts.revivedNodes,
  ).toBeGreaterThan(0);
});

it('matches full presence traversal after the prepared witness is deleted', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: { kind: { type: 'boolean', default: false } },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: {
        x: kind ? { type: 'string', minLength: 1 } : { type: 'string' },
      },
    })),
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  delete getHostDerived(root).preparedStaticHost;
  const counts = observePresenceChangeNames();
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(counts.calls).toBeGreaterThan(0);
  expect(getHostDerived(root).preparedStaticHost).toBeDefined();
});

it('switches between branches declaring the same child without collecting presence or a schema event', () => {
  const schema = {
    type: 'object',
    properties: { kind: { type: 'boolean', default: false } },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { x: { type: 'string' } },
    })),
  };
  const { root } = createTestTree(schema);
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  delete getHostDerived(root).preparedStaticHost;
  const x = root.__childrenByName__!.x;
  const schemaEvents =
    x.__revisionLedger__[FieldNodeEventType.UpdateJsonSchema];
  const counts = observePresenceChangeNames();
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(counts.calls).toBe(0);
  expect(root.__childrenByName__!.x).toBe(x);
  expect(x.__revisionLedger__[FieldNodeEventType.UpdateJsonSchema]).toBe(
    schemaEvents,
  );
  const fresh = createTestTree(schema).root;
  settleFieldNodeMount(
    fresh,
    structuredClone(root.__value__),
    WriteOption.Overwrite,
  );
  expect(root.__value__).toEqual(fresh.__value__);
  expect(root.__outputValue__).toEqual(fresh.__outputValue__);
  expect(Object.keys(root.__childrenByName__!)).toEqual(
    Object.keys(fresh.__childrenByName__!),
  );
  expect(x.__schema__.schema).toEqual(
    fresh.__childrenByName__!.x.__schema__.schema,
  );
});

it('reaches every full-scan fallback with a previously prepared host', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: { kind: { type: 'boolean', default: false } },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { x: { type: 'string' } },
    })),
  });
  loadFieldNodeAtMount(root, {}, WriteOption.Overwrite);
  writeFieldNode(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  const derived = getHostDerived<
    'preparedStaticHost',
    PreparedStaticHost<PlainNode>
  >(root);
  const prepared = derived.preparedStaticHost!;
  expect(prepared).toBeDefined();
  const childrenByName = root.__childrenByName__!;
  const scratch = getSettlementScratch(root.runtime);
  const context = createSettlementContext(
    root,
    FieldNodeWriteKind.CallerReplace,
    0,
    scratch,
  );
  context.preparedStaticHosts = new Set([root]);
  context.presenceSelections = new Map([
    [root, { childrenByName, names: prepared.dynamicNames }],
  ]);
  const counts = observePresenceChangeNames();
  try {
    collectPresenceChangeNames(root, childrenByName, context);
    const previous = Object.assign(Object.create(null), childrenByName);
    delete previous.kind;
    const lifecycle: (
      | 'enteredNodes'
      | 'exitedNodes'
      | 'perishedNodes'
      | 'revivedNodes'
    )[] = ['enteredNodes', 'exitedNodes', 'perishedNodes', 'revivedNodes'];
    for (const kind of lifecycle) {
      context.presenceSelections.set(root, {
        childrenByName: previous,
        names: prepared.dynamicNames,
      });
      context[kind].add(root);
      expect(collectPresenceChangeNames(root, previous, context)).toEqual([
        'kind',
      ]);
      context[kind].delete(root);
      expect(counts[kind]).toBeGreaterThan(0);
    }
    const source = root.source;
    context.presenceSelections.set(root, {
      childrenByName: previous,
      names: prepared.dynamicNames,
    });
    root.source = null;
    expect(collectPresenceChangeNames(root, previous, context)).toEqual([
      'kind',
    ]);
    root.source = source;
    context.presenceSelections.set(root, {
      childrenByName,
      names: prepared.dynamicNames,
    });
    expect(collectPresenceChangeNames(root, previous, context)).toEqual([
      'kind',
    ]);
    context.presenceSelections.set(root, {
      childrenByName: previous,
      names: prepared.dynamicNames,
    });
    context.preparedStaticHosts.delete(root);
    expect(collectPresenceChangeNames(root, previous, context)).toEqual([
      'kind',
    ]);
    context.preparedStaticHosts.add(root);
    derived.preparedStaticHost = {
      ...prepared,
      selectedChildrenByName: previous,
    };
    context.presenceSelections.set(root, {
      childrenByName: previous,
      names: prepared.dynamicNames,
    });
    expect(collectPresenceChangeNames(root, previous, context)).toEqual([
      'kind',
    ]);
    derived.preparedStaticHost = prepared;
    delete derived.preparedStaticHost;
    expect(collectPresenceChangeNames(root, previous, context)).toEqual([
      'kind',
    ]);
    derived.preparedStaticHost = prepared;
    expect(counts.null).toBeGreaterThan(0);
    expect(counts.mismatch).toBeGreaterThan(0);
    expect(counts.missing).toBeGreaterThan(0);
    expect(counts.bounded).toBeGreaterThan(0);
  } finally {
    releaseSettlementScratch(scratch);
  }
});
