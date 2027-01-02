import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '../../../../../errors';
import { blueprint } from '../compile';

// filid:contract blueprint-property-addresses
describe('property names equal to a reserved percent spelling', () => {
  it.each(['%2A', '%2E', '%2E%2E', '%40'])(
    'rejects %s on a plain object and names the property and the rule',
    (name) => {
      expect(() =>
        blueprint({
          type: 'object',
          properties: { [name]: { type: 'string' } },
        }),
      ).toThrow(
        expect.objectContaining({
          code: FormErrorCode.ReservedPropertyName,
          message: expect.stringContaining(`"${name}"`),
        }),
      );
    },
  );

  it('rejects the name inside a gated branch with the same diagnostic', () => {
    expect(() =>
      blueprint({
        type: 'object',
        properties: { kind: { type: 'string' } },
        oneOf: [
          {
            controls: { active: "./kind === 'a'" },
            properties: { '%2A': { type: 'string' } },
          },
        ],
      }),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.ReservedPropertyName,
        message: expect.stringContaining('reserved operator name'),
      }),
    );
  });

  it.each(['%2a', '100%', '%2A%2A', '%252A', '*', '.', '..', '@'])(
    'keeps accepting the ordinary or operator-spelled name %s',
    (name) => {
      expect(() =>
        blueprint({
          type: 'object',
          properties: { [name]: { type: 'string' } },
        }),
      ).not.toThrow();
    },
  );
});

describe('definitions named like a reserved percent spelling', () => {
  const NAMES = { '%2A': '*', '%2E': '.', '%2E%2E': '..', '%40': '@' };
  const open = ($defs: object, references: Record<string, string>) =>
    blueprint({
      type: 'object',
      $defs,
      properties: Object.fromEntries(
        Object.entries(references).map(([name, $ref]) => [name, { $ref }]),
      ),
    } as Parameters<typeof blueprint>[0]);

  it.each(Object.entries(NAMES))(
    'refuses a reference to %s, whose address is that of %s',
    (name, literal) => {
      const $defs = {
        [literal]: { type: 'number', default: 1 },
        [name]: {
          type: 'number',
          default: 2,
          $defs: { inner: { type: 'number' } },
        },
      };
      const path = '#/$defs/' + encodeURIComponent(name);
      const refused = expect.objectContaining({
        code: FormErrorCode.ReservedPropertyName,
        message: expect.stringContaining(`"${name}"`),
      });
      expect(() => open($defs, { b: path })).toThrow(refused);
      expect(() => open($defs, { a: '#/$defs/' + literal, b: path })).toThrow(
        refused,
      );
      expect(() => open($defs, { b: path + '/$defs/inner' })).toThrow(refused);
      // Nobody refers to it.
      const { root } = open($defs, { a: '#/$defs/' + literal });
      expect(
        root.childEntries[0].node.declarations.at(-1)?.schema,
      ).toMatchObject({ default: 1 });
    },
  );

  it('refuses a resource below such a name by its identifier too', () => {
    const $defs = { '%2E': { $id: 'https://example.com/x', type: 'number' } };
    expect(() => open($defs, { b: 'https://example.com/x' })).toThrow(
      expect.objectContaining({ code: FormErrorCode.ReservedPropertyName }),
    );
  });

  it.each(['%2a', '100%', '%2A%2A', '%252A'])(
    'takes the ordinary name %s',
    (name) => {
      expect(() =>
        open(
          { [name]: { type: 'number' } },
          { b: '#/$defs/' + encodeURIComponent(name) },
        ),
      ).not.toThrow();
    },
  );
});
