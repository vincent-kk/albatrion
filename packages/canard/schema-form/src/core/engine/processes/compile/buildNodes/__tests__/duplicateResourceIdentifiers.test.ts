import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../compile';

/** URI reused by the selected branch's copy and the registered resource. */
const identifier = 'other.json';
/** Path of the registered resource in the union document. */
const registered = '#/definitions/o';
/** Selected branch's copy of the resource, with a distinct field constraint. */
const copy = {
  $id: identifier,
  definitions: { T: { maxLength: 5 } },
  h: { $ref: '#/definitions/T' },
};

it.each([
  { path: '#/x-list/0', extension: { 'x-list': [copy] } },
  {
    path: '#/x-ext/format',
    extension: { 'x-ext': { format: copy } },
  },
])(
  'names both duplicate resource locations when the selected branch reaches $path',
  ({ path, extension }) => {
    const schema = {
      $schema: 'http://json-schema.org/draft-07/schema#',
      $id: 'https://hidden.invalid/root.json',
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'string' }, value: { type: 'string' } },
      oneOf: [
        {
          properties: {
            kind: { enum: ['other'] },
            value: { $ref: 'other.json#/definitions/T' },
          },
        },
        {
          properties: {
            kind: { enum: ['selected'] },
            value: { $ref: path + '/h' },
          },
        },
      ],
      definitions: {
        o: { $id: identifier, definitions: { T: { pattern: '^selected$' } } },
      },
      ...extension,
    };

    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        message: expect.stringMatching(
          new RegExp(`(?=.*${registered})(?=.*${path})`),
        ),
      }),
    );
  },
);

it.each(['#/definitions/a', 'other.json'])(
  'names both duplicate resource locations when the target is %s',
  (reference) => {
    const schema = {
      $id: 'https://hidden.invalid/root.json',
      definitions: {
        a: { $id: identifier, type: 'string' },
        b: { $id: './other.json', type: 'string', maxLength: 5 },
      },
      $ref: reference,
    };

    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        message: expect.stringMatching(
          /(?=.*#\/definitions\/a)(?=.*#\/definitions\/b)/,
        ),
      }),
    );
  },
);

it.each([
  { path: '#/x-list/0', extension: { 'x-list': [copy] } },
  { path: '#/x-ext/format', extension: { 'x-ext': { format: copy } } },
])(
  'names both duplicate resource locations when the reference holder is under $path',
  ({ path, extension }) => {
    const schema = {
      $id: 'https://hidden.invalid/root.json',
      type: 'string',
      $ref: path + '/h',
      definitions: {
        o: { $id: identifier, definitions: { T: { pattern: '^selected$' } } },
      },
      ...extension,
    };

    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        message: expect.stringMatching(
          new RegExp(`(?=.*${registered})(?=.*${path})`),
        ),
      }),
    );
  },
);

it('reads copies that differ by a setting authored as undefined as one resource', () => {
  const { root } = blueprint({
    $id: 'https://hidden.invalid/root.json',
    $ref: 'other.json#/definitions/T',
    definitions: {
      a: { $id: identifier, definitions: { T: { type: 'string' } } },
      b: {
        $id: identifier,
        definitions: { T: { type: 'string', minLength: undefined } },
      },
    },
  });
  expect(root.kind).toBe('string');
});

it('names both locations when a URI reference reaches copies differing by an undefined key of a value', () => {
  const schema = {
    $id: 'https://hidden.invalid/root.json',
    $ref: 'other.json#/definitions/T',
    definitions: {
      a: { $id: identifier, definitions: { T: { type: 'object', default: {} } } },
      b: {
        $id: identifier,
        definitions: { T: { type: 'object', default: { x: undefined } } },
      },
    },
  };

  expect(() => blueprint(schema)).toThrow(
    expect.objectContaining({
      code: FormErrorCode.UnknownJsonSchema,
      message: expect.stringMatching(
        /(?=.*#\/definitions\/a)(?=.*#\/definitions\/b)/,
      ),
    }),
  );
});

it('refuses an ambiguous URI even when its fragment lands in a unique nested resource', () => {
  const schema = {
    $id: 'https://nested-identifier.invalid/root.json',
    $ref: 'other.json#/definitions/target',
    definitions: {
      a: {
        $id: identifier,
        definitions: { target: { $id: 'first.json', type: 'string' } },
      },
      b: {
        $id: identifier,
        definitions: { target: { $id: 'second.json', type: 'string' } },
      },
    },
  };

  expect(() => blueprint(schema)).toThrow(
    expect.objectContaining({
      code: FormErrorCode.UnknownJsonSchema,
      message: expect.stringMatching(
        /(?=.*#\/definitions\/a)(?=.*#\/definitions\/b)/,
      ),
    }),
  );
});

it('refuses an ambiguous holder scope even when its target is a unique nested resource', () => {
  const schema = {
    $id: 'https://nested-identifier.invalid/root.json',
    type: 'object',
    properties: {
      a: {
        $id: identifier,
        allOf: [{ $ref: '#/definitions/target' }],
        definitions: { target: { $id: 'first.json', type: 'string' } },
      },
      b: {
        $id: identifier,
        type: 'string',
      },
    },
  };

  expect(() => blueprint(schema)).toThrow(
    expect.objectContaining({
      code: FormErrorCode.UnknownJsonSchema,
      message: expect.stringMatching(
        /(?=.*#\/properties\/a)(?=.*#\/properties\/b)/,
      ),
    }),
  );
});
