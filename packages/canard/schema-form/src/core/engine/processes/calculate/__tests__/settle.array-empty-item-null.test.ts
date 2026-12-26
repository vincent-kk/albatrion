import { describe, expect, it } from 'vitest';

import { expectEmptyItem } from './fixtures/expectEmptyItem';
import { mountPublicTree } from './fixtures/mountPublicTree';

/** An object whose `list` holds string items that default to 'D'. */
const stringList = {
  type: 'object',
  properties: {
    list: { type: 'array', items: { type: 'string', default: 'D' } },
  },
};

// filid:contract settle-array-empty-item-null
describe('a null item position in a caller load', () => {
  it('fills a rejected null in a string-or-number union item', () => {
    const items = { type: ['string', 'number'], default: 3 };
    const tree = mountPublicTree(
      { type: 'object', properties: { list: { type: 'array', items } } },
      { list: [null] },
    );
    expect(tree.root.outputValue).toEqual({ list: [3] });
    const item = tree.at('/list/0');
    expect([item.source, item.value, item.isMisfit]).toEqual([3, 3, false]);
    expect(tree.root.runtime.misfitRecords).toEqual([]);
  });

  it('fills a rejected null in a union item that includes object', () => {
    const items = { type: ['string', 'object'], default: 'D' };
    const tree = mountPublicTree(
      { type: 'object', properties: { list: { type: 'array', items } } },
      { list: [null] },
    );
    const item = tree.at('/list/0');
    expect(tree.root.outputValue).toEqual({ list: ['D'] });
    expect([item.source, item.value, item.isMisfit]).toEqual(['D', 'D', false]);
    expect(tree.root.runtime.misfitRecords?.map(({ path }) => path)).toEqual([]);
  });

  it('validates the default that replaces a rejected loaded item', async () => {
    const tree = mountPublicTree(stringList, { list: ['x', null] });
    expect(tree.root.outputValue).toEqual({ list: ['x', 'D'] });
    const item = tree.at('/list/1');
    expect([item.source, item.value, item.isMisfit]).toEqual(['D', 'D', false]);
    expect(tree.root.runtime.misfitRecords).toEqual([]);
    expect(
      (await tree.root.validate()).map((issue) => [
        issue.dataPath,
        issue.message,
      ]),
    ).toEqual([]);
  });

  it('fills the saved position of a cleared item on a fresh load', async () => {
    const live = mountPublicTree(stringList, { list: ['x', 'y'] });
    live.at('/list/1').setValue(undefined);
    const saved: unknown = JSON.parse(JSON.stringify(live.root.outputValue));
    const reloaded = mountPublicTree(stringList, saved);
    expect(saved).toEqual({ list: ['x', null] });
    expect(reloaded.root.outputValue).toEqual({ list: ['x', 'D'] });
    expectEmptyItem(live.at('/list/1'), undefined);
    const item = reloaded.at('/list/1');
    expect([item.source, item.value, item.isMisfit]).toEqual(['D', 'D', false]);
    expect(reloaded.root.runtime.misfitRecords).toEqual([]);
    expect({
      reloaded: await reloaded.root.validate(),
      live: (await live.root.validate()).map(({ dataPath, message }) => [dataPath, message]),
    }).toEqual({ reloaded: [], live: [['/list/1', 'must be string']] });
  });
});
