import { afterEach, describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { engineModes } from '../../utils/cache/engineModes';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import { selectChildren } from '../utils/compute/childSelection/selectChildren';
import { primeHost } from '../utils/compute/primeHost';
import { getSettlementScratch } from '../utils/scratch/getSettlementScratch';
import { releaseSettlementScratch } from '../utils/scratch/releaseSettlementScratch';
import { updatePendingExitIndex } from '../utils/scratch/updatePendingExitIndex';
import { createSettlementContext } from '../utils/settlement/createSettlementContext';
import { finalizePerished } from '../utils/transition/finalizePerished';
import { expectPendingExitIndex } from './fixtures/expectPendingExitIndex';
import { gateTableScene } from './fixtures/gateTableScene';

const previous = engineModes.gateSelection;
afterEach(() => {
  engineModes.setMode('gateSelection', previous);
});

// filid:contract settle-pending-exit-index-lifetime
describe('both pending-exit index layers at all five maintenance sites', () => {
  it('V4 selectChildren exit registration equals a recomputation', () => {
    const { root, context } = gateTableScene();
    engineModes.setMode('gateSelection', 'off');
    const prior = { ...root.__childrenByName__ };
    root.__childrenByName__!.kind.source =
      root.__childrenByName__!.kind.__value__ =
      root.__childrenByName__!.kind.__outputValue__ =
        'b';
    selectChildren(root, context, prior, () => {}, true);
    expect(context.pendingExits.size).toBe(1);
    expectPendingExitIndex(context);
  });

  it('selectEntryStep revival deletes both the child count and empty host bucket', () => {
    const { root, context } = gateTableScene();
    const child = root.__childrenByName__!.a;
    context.pendingExits.set('["/a","string"]', child);
    updatePendingExitIndex(context, '/a', 1);
    expectPendingExitIndex(context);
    delete root.__childrenByName__!.a;
    selectChildren(root, context, {}, () => {}, true);
    expect(context.revivedNodes.has(child)).toBe(true);
    expect(context.pendingExits.size).toBe(0);
    expectPendingExitIndex(context);
  });

  it('primeHost baseline revival removes both layers', () => {
    const { root, context } = gateTableScene();
    const prior = { ...root.__childrenByName__ };
    const child = prior.common;
    delete prior.common;
    delete root.__childrenByName__!.common;
    context.pendingExits.set('["/common","string"]', child);
    updatePendingExitIndex(context, '/common', 1);
    primeHost(root, prior, context);
    expect(root.__childrenByName__!.common).toBe(child);
    expect(context.pendingExits.size).toBe(0);
    expectPendingExitIndex(context);
  });

  it('finalizePerished removes a pending descendant of a removed array item', () => {
    const { root } = createTestTree({
      type: 'array',
      items: { type: 'object', properties: { a: { type: 'string' } } },
    });
    loadFieldNodeAtMount(root, [{ a: 'A' }], WriteOption.Overwrite);
    const item = root.__childrenByName__!['0'];
    const child = item.__childrenByName__!.a;
    delete item.__childrenByName__!.a;
    const scratch = getSettlementScratch(root.runtime);
    const context = createSettlementContext(
      root,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
      scratch,
    );
    context.pendingExits.set('["/0/a","string"]', child);
    updatePendingExitIndex(context, '/0/a', 1);
    expectPendingExitIndex(context);
    context.perishedNodes.add(item);
    delete root.__childrenByName__!['0'];
    root.children = [];
    root.__itemCount__ = 0;
    finalizePerished(context);
    expect(context.pendingExits.size).toBe(0);
    expectPendingExitIndex(context);
  });

  it('scratch release clears and reuses the lazily created two-layer index', () => {
    const { root, scratch, context } = gateTableScene();
    expect(context.pendingExitPaths).toBeUndefined();
    context.pendingExits.set('["/a","string"]', root.__childrenByName__!.a);
    updatePendingExitIndex(context, '/a', 1);
    const index = context.pendingExitPaths;
    expect(index).toBe(scratch.pendingExitPaths);
    expectPendingExitIndex(context);
    releaseSettlementScratch(scratch);
    expectPendingExitIndex(scratch);
    expect(scratch.pendingExitPaths?.size).toBe(0);
    const next = createSettlementContext(
      root,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
      getSettlementScratch(root.runtime),
    );
    expect(next.pendingExitPaths).toBe(index);
    expectPendingExitIndex(next);
  });

  it('multiple kinds share one child count while unrelated hosts remain separate', () => {
    const { root, context } = gateTableScene();
    for (const [key, path] of [
      ['["/a","string"]', '/a'],
      ['["/a","number"]', '/a'],
      ['["/other/a","string"]', '/other/a'],
    ]) {
      context.pendingExits.set(key, root.__childrenByName__!.a);
      updatePendingExitIndex(context, path, 1);
      expectPendingExitIndex(context);
    }
    expect(context.pendingExitPaths!.get('')!.get('/a')).toBe(2);
    context.pendingExits.delete('["/a","number"]');
    updatePendingExitIndex(context, '/a', -1);
    expectPendingExitIndex(context);
  });
});
