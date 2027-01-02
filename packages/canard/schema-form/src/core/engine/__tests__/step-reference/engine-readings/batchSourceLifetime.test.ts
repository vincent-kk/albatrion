import { expect, it } from 'vitest';

import { SetValueOption } from '@/schema-form/core/surface';

import {
  batchSourceHistories,
  batchSourceMembers,
  batchSourceSchema,
} from '../fixtures/batchSourceLifetime';
import { startSlotHistory } from './fixtures/startSlotHistory';

it.each(batchSourceHistories)(
  'holds the source when batched $title',
  ({ on, writes }) => {
    const history = (batch: boolean) => {
      const { root, advance } = startSlotHistory(batchSourceSchema, {
        k: 'a',
        on,
        x: '3',
      });
      const observations: unknown[] = [];
      const members = () => {
        for (const member of batchSourceMembers(on, writes)) {
          advance(member, () => {
            if (member.path === '')
              root.setValue(member.value, SetValueOption.Merge);
            else root.find(member.path)!.setValue(member.value);
          });
          observations.push([root.outputValue, root.inactiveValues]);
        }
      };
      if (batch) root.batch(members);
      else members();
      advance({ path: '/k', value: 'b' }, () => root.find('/k')!.setValue('b'));
      advance({ path: '/on', value: true }, () =>
        root.find('/on')!.setValue(true),
      );
      expect(root.find('/x')?.type).toBe('number');
      // A write while the field was hidden is no source of it.
      expect(root.find('/x')?.value).toBe(writes && !on ? 12 : 3);
      return [...observations, root.outputValue, root.inactiveValues];
    };
    expect(history(true)).toEqual(history(false));
  },
);
