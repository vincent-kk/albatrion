import { expect, it, vi } from 'vitest';

import { blueprint } from '../../../blueprint';
import { createSettlementState } from '../../operation';
import type { FieldSource } from '../../types/sourceState';
import { SlotBindings } from '../../utils/sources/SlotBindings';
import { StoreOverlay } from '../../utils/sources/StoreOverlay';
import { sourceSlot } from '../../utils/sources/sourceSlot';
import { closeSettlement } from '../utils/state/closeSettlement';

it('drops an installed source reference when its provisional lifetime retires', () => {
  const state = createSettlementState(blueprint({ type: 'number' }), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const path = ['box', 'leaf'];
  const template = state.blueprint.root.id;
  const parentSlot = sourceSlot(['box'], template, '');
  const source: FieldSource = {
    slot: sourceSlot(path, template, parentSlot),
    path,
    parentSlot,
    template,
    instance: 2,
    value: undefined,
  };
  const slots = new SlotBindings();
  slots.set(source.slot, 2, source);
  state.sources.set(source.slot, source);

  closeSettlement(
    state,
    {
      kind: 'solved',
      baseline: { ...state.baseline, instancesBySlot: slots },
      memory: state.memory,
      sources: [],
    },
    {
      sources: new StoreOverlay(state.sources),
      nextInstance: 5,
      context: state.context,
      loadSnapshot: undefined,
      services: state,
    },
  );

  expect(state.retired.get(2)).toEqual(path);
  expect(state.sources.get(source.slot)?.instance).toBeUndefined();
  expect(slots.readSource(source.slot)).toBeUndefined();
  expect(slots.get(source.slot)).toBeUndefined();
});

it('does not release a replacement lifetime occupying the retired slot', () => {
  const slots = new SlotBindings();
  slots.set('/slot', 5);
  slots.retire('/slot', 2);
  expect(slots.get('/slot')).toBe(5);
});

it('keeps the installed source reference without rewriting its checkpoint entry', () => {
  const slots = new SlotBindings();
  const source: FieldSource = {
    slot: '/slot',
    path: ['slot'],
    template: blueprint({ type: 'number' }).root.id,
    instance: 5,
    value: 1,
  };
  slots.set(source.slot, 5, source);
  const write = vi.spyOn(slots, 'set');
  slots.installSource(source.slot, source);
  expect(write).not.toHaveBeenCalled();
  expect(slots.readSource(source.slot)).toBe(source);
  const replacement = { ...source, value: 2 };
  slots.installSource(source.slot, replacement);
  expect(write).toHaveBeenCalledOnce();
  expect(slots.readSource(source.slot)).toBe(replacement);
});
