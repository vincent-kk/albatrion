import { expect, it } from 'vitest';

import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import { compileForm } from './fixtures/createEngineState';
import { NUMBER, mount, run } from './fixtures/drawnInputs';

/** An input is drawn again when its own address, or one above it, is among those a handler wrote. */
it.each([
  ['a key of an object', { '/o/t/u': 5 }, ['/o/t/u']],
  ['a row no declaration makes a field', { '/l/0/u': 5 }, ['/l/0/u']],
  ['a part of the value of a number', { '/a/t': 5 }, ['/a']],
  ['a key that has the value already', { '/o/k': 1 }, []],
  ['a row that has the value already', { '/l/0': 1 }, []],
  ['a position no list has', { '/l/3': 5 }, []],
  ['a value and then the one that stood there', { '/a': 5, './../a': 1 }, []],
  ['one key twice', { '/o/k': 5, './../o/k': 6 }, ['/o/k']],
  ['a list and then a row of it', { '/l': [2, 3], '/l/1': 5 }, ['/l', '/l/1']],
  ['a row and then the list', { '/l/0': 5, '/l': [2, 3] }, ['/l']],
  [
    'two keys of an object, one with its own value',
    { '/o/k': 1, '/o/t': 2 },
    ['/o/t'],
  ],
])('a handler that writes %s names what it changed', (_, writes, touched) => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        go: {
          ...NUMBER,
          controls: {
            inject: (value: unknown) => (value === 1 ? writes : undefined),
          },
        },
        a: NUMBER,
        o: { type: 'object', properties: { p: NUMBER } },
        l: { type: 'array' },
      },
    } as Parameters<typeof compileForm>[0]),
    { a: 1, o: { p: 1, k: 1 }, l: [1] },
  );
  const { touches } = run(form, {
    kind: 'write',
    target: { segments: ['go'] },
    mode: 'replace',
    origin: 'call',
    value: 1,
  }) as SettledOutcome;
  expect(
    touches
      .filter(({ writer }) => writer !== 'caller')
      .map(({ segments }) => '/' + segments.join('/')),
  ).toEqual(touched);
});
