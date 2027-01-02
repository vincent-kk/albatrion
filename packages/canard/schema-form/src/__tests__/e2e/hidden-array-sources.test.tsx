import { expect, it } from 'vitest';

import { renderForm } from '../renderForm';

it.each([false, true])(
  'restores kept inputs at their original positions with previously inactive=%s',
  async (inactive) => {
    const form = await renderForm(
      {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          show: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '#/open' },
            items: {
              type: 'object',
              properties: {
                drop: { type: 'string' },
                keep: {
                  type: 'string',
                  controls: { active: '#/show' },
                },
              },
            },
          },
        },
      },
      {
        defaultValue: {
          open: true,
          show: true,
          list: [{ drop: 'discard' }, { drop: 'discard', keep: 'held' }],
        },
      },
    );
    try {
      if (inactive) await form.toggle('/show');
      await form.toggle('/open');
      expect(form.exists('/list/1/keep')).toBe(false);
      expect(form.handle.node!.inactiveValues).toEqual([
        {
          path: '/list',
          value: [{ drop: 'discard' }, { drop: 'discard', keep: 'held' }],
        },
      ]);
      await form.toggle('/open');
      expect(form.node('/list')!.children).toHaveLength(2);
      expect(form.exists('/list/1/keep')).toBe(!inactive);
      if (inactive) await form.toggle('/show');
      expect(form.value('/list/1/keep')).toBe('held');
      expect(form.getValue()).toEqual({
        open: true,
        show: true,
        list: [{ drop: 'discard' }, { drop: 'discard', keep: 'held' }],
      });
    } finally {
      form.unmount();
    }
  },
);
