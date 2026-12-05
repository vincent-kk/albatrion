// Frozen from 5d8267fd8 for the independent Solve oracle.
import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { LoadProtection } from '../../../../../../../../types/sourceState';
import { isLoadScope } from '../../../../../../../../utils/loadProtection/isLoadScope';
import { readInitialPortion } from '../../../../../../../../utils/loadProtection/readInitialPortion';
import type { Equation } from '../../../../../../../types/equation';
import type { EquationReadIndex } from '../equationReadIndex';
import { visitArrayPositions } from '../visitArrayPositions';
import { appendReader } from './appendReader';
import { readSharedContainer } from './readSharedContainer';

/**
 * Insert one bound occurrence's explicit and implicit consumed facts.
 * @param index - Buckets exclusively owned by the current layout
 * @param equation - Bound reader, including its load and admission context
 * @param reader - Ordinal in execution order, independent of registration order
 * @param trimmed - Canonical addresses where output can hide trailing positions
 * @param load - Optional scopes with initial source protection
 */
export function registerEquationReads(
  index: EquationReadIndex,
  equation: Equation,
  reader: number,
  trimmed: ReadonlySet<string>,
  load: LoadProtection | undefined,
): void {
  for (const pointer of equation.rule.reads) {
    if (readPointerSegment(pointer, 0) === PointerOperator.Context) continue;
    if (equation.kind === 'gate' && equation.rule.rawTarget === pointer) {
      appendReader(equation.rule.readsStoredHost ? index.stored : index.raw, pointer, reader);
      continue;
    }
    appendReader(index.published, pointer, reader);
    visitArrayPositions(pointer, trimmed, (host, position) => {
      const readers = index.suffixes.get(host);
      const incidence = { position, reader };
      if (readers) readers.push(incidence);
      else index.suffixes.set(host, [incidence]);
    });
  }
  if (equation.kind === 'derived') {
    const {
      pointer,
      source: { path },
    } = equation.rule;
    appendReader(index.inherited, pointer, reader);
    if (load && isLoadScope(load, path)) {
      appendReader(index.defaults, pointer, reader);
      if (
        readInitialPortion(load, path, () => undefined, 'input') !==
          undefined ||
        readInitialPortion(load, path, () => undefined, 'default') !== undefined
      )
        appendReader(index.initial, pointer, reader);
    }
    return;
  }
  const container = readSharedContainer(equation.targets);
  if (container !== undefined) appendReader(index.strategy, container, reader);
  const { admission, prerequisites } = equation.rule;
  if (admission)
    for (const key of admission.dependencyKeys)
      appendReader(index.admission, key, reader);
  else
    for (const { key } of prerequisites)
      appendReader(index.admission, key, reader);
}
