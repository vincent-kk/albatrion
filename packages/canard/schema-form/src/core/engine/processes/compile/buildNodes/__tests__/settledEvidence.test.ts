import { afterEach, describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';
import { blueprint } from '../../compile';

/** What a declaration says about kinds is settled once for its field, before the first node of the field publishes it. */

type Json = Record<string, unknown>;
const number = { type: 'number' };
const when = (active: string, piece: Json) => ({
  controls: { active },
  ...piece,
});
/** Declares `p` in one fragment for each entry, chosen by `on`. */
const declare = (...pieces: [active: string, p: Json][]) => ({
  type: 'object',
  properties: { on: number, c: number },
  allOf: pieces.map(([active, p]) => when(active, { properties: { p } })),
});
const open = (schema: Json, value: Json) =>
  nodeFromJSONSchema({
    jsonSchema: schema as AuthoredSchema,
    defaultValue: value as never,
  }) as FieldNode;

afterEach(() => vi.unstubAllEnvs());

describe.each(['development', 'production'])('in %s', (mode) => {
  const literals = {
    allOf: [
      when('/c === 1', { const: 5 }),
      when('/c === 2', { const: 'a' }),
    ],
  };
  const byLiteral: [string, Json] = ['./on > 0', literals];
  const byNumber: [string, Json] = ['./on === 1', number];
  const byText: [string, Json] = ['./on === 2', { type: 'string' }];

  it.each([
    [2, 1, 'number', ['string']],
    [2, 2, 'string', 'string'],
    [3, 2, 'string', 'string'],
    [3, 1, 'number', 'number'],
    [1, 2, 'string', ['number']],
  ])(
    'reads the kinds of a declaration that two nodes share: on %i, c %i',
    (on, c, kind, type) => {
      vi.stubEnv('NODE_ENV', mode);
      const p = c === 1 && on !== 2 ? 5 : on === 1 ? 5 : 'a';
      const root = open(declare(byLiteral, byNumber, byText), { on, c, p });
      const field = root.find('/p')!;
      const { type: shown } = field.jsonSchema as Json;
      expect([field.type, shown, field.value]).toEqual([kind, type, p]);
    },
  );

  it('records the vote of a declaration for a later node that is a container', () => {
    vi.stubEnv('NODE_ENV', mode);
    const container = { type: 'object', properties: { x: number } };
    const schema = declare(
      ['./on > 0', { options: { terminal: true } }],
      byNumber,
      ['./on === 2', container],
    );
    const { root } = blueprint(schema as Parameters<typeof blueprint>[0]);
    const nodes = root.childEntries
      .filter(({ name }) => name === 'p')
      .map(({ node }) => node);
    expect(nodes.map(({ kind }) => kind)).toEqual(['number', 'object']);
    for (const { declarations } of nodes)
      expect(declarations[0].strategyVote).toBe('terminal');
  });
});
