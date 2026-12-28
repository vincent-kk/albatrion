import { describe, expect, it } from 'vitest';

import {
  type JSONSchema as AuthoredSchema,
  ValidationMode,
  SetValueOption as WriteOption,
} from '../../index';
import { mountEngineForm } from './fixtures/mountEngineForm';

/*
 * The rules of one wave apply in rank order, so the higher one decides the address both name. Neither reaches a field that
 * was hidden when the wave began: it keeps its source and shows it again when it appears.
 */

const schema: AuthoredSchema = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    o: {
      type: 'object',
      properties: {
        p: { type: 'string' },
        q: { type: 'string', controls: { active: '/on === true' } },
      },
    },
    parent: {
      type: 'string',
      controls: {
        inject: (value: unknown) =>
          typeof value === 'string'
            ? { '../o': { p: `${value}p`, q: `${value}q` } }
            : {},
      },
    },
    leaf: {
      type: 'string',
      controls: {
        inject: (value: unknown) =>
          typeof value === 'string' ? { '../o/q': `${value}leaf` } : {},
      },
    },
  },
};

const run = (mode: 'sequence' | 'batch' | 'merge', on: boolean) => {
  const root = mountEngineForm({
    jsonSchema: schema,
    defaultValue: { on, o: { p: 'p0', q: 'q0' } },
    validationMode: ValidationMode.None,
  });
  if (mode === 'merge')
    root.setValue({ parent: 'P', leaf: 'L' }, WriteOption.Merge);
  else {
    const calls = () => {
      root.find('/parent')!.setValue('P');
      root.find('/leaf')!.setValue('L');
    };
    if (mode === 'batch') root.batch(calls);
    else calls();
  }
  return root;
};

describe.each(['sequence', 'batch', 'merge'] as const)(
  'a whole write and a higher write to a child of the object (%s)',
  (mode) => {
    it('leave a child that was hidden before them as it was', () => {
      const root = run(mode, false);
      expect(root.value).toEqual({
        on: false,
        o: { p: 'Pp' },
        parent: 'P',
        leaf: 'L',
      });
      expect(root.inactiveValues).toEqual([{ path: '/o/q', value: 'q0' }]);
      root.find('/on')!.setValue(true);
      expect(root.find('/o')!.value).toEqual({ p: 'Pp', q: 'q0' });
    });

    it('give a child that shows the value of the higher one', () => {
      expect(run(mode, true).find('/o')!.value).toEqual({
        p: 'Pp',
        q: 'Lleaf',
      });
    });
  },
);
