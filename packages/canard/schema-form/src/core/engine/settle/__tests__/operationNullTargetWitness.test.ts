import { expect, it } from 'vitest';

import { startSceneRun } from '../../../__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { step } from '../../__tests__/step-reference/step';
import type { BlueprintSchema } from '../../blueprint';

it.each(['', '/rows/1'])(
  'creates the declared null ancestor of an injected child at %s',
  (parentPath) => {
    const row = {
      type: 'object',
      additionalProperties: false,
      properties: {
        source: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) =>
              value === 'A'
                ? [
                    ['../box/child', 'X'],
                    ['../target', 'written alongside'],
                  ]
                : undefined,
          },
        },
        target: { type: 'string' },
        last: { type: 'string' },
        box: {
          type: 'object',
          nullable: true,
          properties: {
            child: { type: 'string' },
            filled: { type: 'string', default: 'default' },
          },
        },
      },
    } satisfies BlueprintSchema;
    const schema: BlueprintSchema = parentPath
      ? { type: 'object', properties: { rows: { type: 'array', items: row } } }
      : row;
    const initialRow = {
      source: 'idle',
      target: 'kept first',
      last: 'kept last',
      box: null,
    };
    const untouched = { source: 'idle', box: null };
    const initial = parentPath ? { rows: [untouched, initialRow] } : initialRow;
    const path = parentPath ? '/rows/1/source' : '/source';
    const loaded = step(schema, undefined, { kind: 'load', value: initial });
    const result = step(schema, loaded.state, { path, value: 'A' });
    const { root, reports, thrownErrors } = startSceneRun({ schema }, initial);
    root.find(path)?.setValue('A');
    const expected = {
      ...initialRow,
      source: 'A',
      target: 'written alongside',
      box: { child: 'X', filled: 'default' },
    };
    expect(result.readings.get('')?.output).toEqual(
      parentPath ? { rows: [untouched, expected] } : expected,
    );
    expect(root.outputValue).toEqual(result.readings.get('')?.output);
    expect(reports).toEqual([]);
    expect(thrownErrors).toEqual([]);
  },
);
