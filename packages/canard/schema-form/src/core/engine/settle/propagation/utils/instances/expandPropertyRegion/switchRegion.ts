import type { Form } from '../../../types/form';
import type { Graph } from '../../../types/graph';
import { journalWrite } from '../../journal/journalWrite';

/** Rebind a shell's compiled coordinate without changing its source or lifetime. */
export function switchRegion(form: Form, id: number, region: Graph, map: number[]): void {
  journalWrite(form, form.template, id, form.template[id]);
  journalWrite(form, form.local, id, form.local[id]);
  journalWrite(form, form.instanceMap, id, form.instanceMap[id]);
  journalWrite(form, form.rank, id, form.rank[id]);
  journalWrite(form, form.selectionAt, id, form.selectionAt[id]);
  journalWrite(form, form.placeChild, id, form.placeChild[id]);
  journalWrite(form, form.readView, id, form.readView[id]);
  journalWrite(form, form.installValue, id, form.installValue[id]);
  journalWrite(form, form.readAccepted, id, form.readAccepted[id]);
  journalWrite(form, form.acceptAt, id, form.acceptAt[id]);
  journalWrite(form, form.formulaAt, id, form.formulaAt[id]);
  form.installValue[id] = region.installValue![0];
  form.readAccepted[id] = region.readAccepted![0];
  form.acceptAt[id] = region.accept[0];
  form.formulaAt[id] = region.formula[0];
  form.selectionAt[id] = region.selections?.get(0);
  form.placeChild[id] = region.placeChild![0];
  form.readView[id] = region.readView![0];
  form.template[id] = region;
  form.local[id] = 0;
  form.instanceMap[id] = map;
  form.rank[id] = region.rank[0];
}
