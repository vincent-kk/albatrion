import { expect, it } from 'vitest';

import { slotOriginals } from './fixtures/slotOriginals';
import { step } from './step';

it.each(slotOriginals)('$title', ({ schema, initial, steps }) => {
  let result = step(schema, undefined, { kind: 'load', value: initial });
  for (const operation of steps) {
    const members =
      'kind' in operation && operation.kind === 'batch'
        ? operation.writes
        : [operation];
    for (const member of members) {
      result = step(schema, result.state, member);
      expect.soft(result.error).toBeUndefined();
      if ('reading' in member && member.reading) {
        const { path, value } = member.reading;
        expect.soft(result.readings.get(path)?.value, path).toEqual(value);
      }
      if (!('twin' in member)) continue;
      const twin = step(schema, undefined, {
        kind: 'load',
        value: member.twin,
      });
      expect.soft(twin.error).toBeUndefined();
      if ('value' in member) {
        expect.soft(twin.readings.get(member.path)?.value).toEqual(member.value);
        expect.soft(result.readings.get(member.path)?.value).toEqual(member.value);
      }
      for (const path of member.members ?? [member.path]) {
        const actual = result.readings.get(path);
        const expected = twin.readings.get(path);
        expect.soft(actual?.isLive, path).toBe(true);
        expect.soft(expected?.isLive, path).toBe(true);
        expect.soft(actual?.value, path).toEqual(expected?.value);
        expect.soft(actual?.output, path).toEqual(expected?.output);
        expect.soft(actual?.nodeType, path).toBe(expected?.nodeType);
      }
    }
  }
});
