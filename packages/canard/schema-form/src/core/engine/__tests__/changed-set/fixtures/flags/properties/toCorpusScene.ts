import { sourceEngine } from '../../../../scale-table/fixtures/sourceEngine';
import { catchingThrow } from '../../claims/createFailureScenes';
import { mountForm } from '../../corpus/mountForm';
import type { CorpusScene, CorpusStep } from '../../corpus/types';
import { requireAt, writeAt } from '../../corpus/writeAt';
import { createPropertyContext } from './createPropertyContext';
import type { FlagForm, FormOp } from './types';

/** The engine step of one operation; a failing operation is recorded, not thrown. */
const toStep = (op: FormOp, log: string[]): CorpusStep => {
  switch (op.kind) {
    case 'write':
      return catchingThrow(writeAt(op.path, op.value));
    case 'context':
      return catchingThrow([
        `context v ${JSON.stringify(op.v)}`,
        (root) => sourceEngine.setContext!(root, createPropertyContext(log, op.v)),
      ]);
    case 'insert':
      return catchingThrow([
        `${op.path} insert(${op.index}, ${JSON.stringify(op.value)})`,
        (root) => requireAt(root, op.path).insert!(op.index, op.value),
      ]);
    case 'push':
      return catchingThrow([
        `${op.path} push(${JSON.stringify(op.value)})`,
        (root) => requireAt(root, op.path).push!(op.value),
      ]);
    case 'remove':
      return catchingThrow([
        `${op.path} remove(${op.index})`,
        (root) => requireAt(root, op.path).remove!(op.index),
      ]);
  }
};

/**
 * A generated form as a corpus scene of the engine, mounted with the property context.
 * @param form - Generated form
 * @param log - Receives every probe call of the scene
 * @returns The scene; its labels are unique because each carries its ordinal when run
 */
export function toCorpusScene(form: FlagForm, log: string[]): CorpusScene {
  return {
    name: form.name,
    mount: () => mountForm(form.schema, form.value, createPropertyContext(log, 1)),
    steps: form.ops.map((op) => toStep(op, log)),
  };
}
