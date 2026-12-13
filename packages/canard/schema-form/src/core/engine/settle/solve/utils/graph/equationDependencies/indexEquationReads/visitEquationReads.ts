import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { LoadProtection } from '../../../../../types/sourceState';
import { isLoadScope } from '../../../../../utils/loadProtection/isLoadScope';
import { readInitialPortion } from '../../../../../utils/loadProtection/readInitialPortion';
import type { Equation } from '../../../../types/equation';
import { visitArrayPositions } from '../visitArrayPositions';
import { readSharedContainer } from './readSharedContainer';

/** Exact buckets an occurrence can consume, including position masks. */
export type ReadChannel =
  'published' | 'raw' | 'subtreeRaw' | 'inherited' | 'defaults' | 'initial' | 'strategy' | 'admission' | 'context';

/** Receives every static or load-protected incidence of one occurrence. */
export type ReadVisitor = (
  ...incidence: [channel: ReadChannel, key: string] |
    [channel: 'suffixes', key: string, position: number]
) => void;

/**
 * Visit one bound occurrence's explicit and implicit consumed facts; a flag also consumes the
 * liveness and selection of every field it is declared for.
 * @param equation - Bound reader, including its load and admission context
 * @param trimmed - Canonical addresses where output can hide trailing positions
 * @param load - Optional scopes with initial source protection
 * @param visit - Installs or withdraws each addressed incidence
 */
export function visitEquationReads(
  equation: Equation,
  trimmed: ReadonlySet<string>,
  load: LoadProtection | undefined,
  visit: ReadVisitor,
): void {
  let readsContext = false;
  for (const pointer of equation.rule.reads) {
    if (readPointerSegment(pointer, 0) === PointerOperator.Context) {
      readsContext = true;
      continue;
    }
    if (equation.kind === 'gate' && equation.rule.rawTarget === pointer) {
      visit(equation.rule.readsStoredHost ? 'subtreeRaw' : 'raw', pointer);
      continue;
    }
    visit('published', pointer);
    visitArrayPositions(pointer, trimmed, (host, position) =>
      visit('suffixes', host, position),
    );
  }
  if (readsContext) visit('context', '');
  if (equation.kind === 'derived') {
    const {
      pointer,
      source: { path },
    } = equation.rule;
    visit('inherited', pointer);
    if (load && isLoadScope(load, path)) {
      visit('defaults', pointer);
      if (
        readInitialPortion(load, path, () => undefined, 'input') !==
          undefined ||
        readInitialPortion(load, path, () => undefined, 'default') !== undefined
      )
        visit('initial', pointer);
    }
    return;
  }
  if (equation.kind === 'flag')
    for (const target of equation.targets) visit('inherited', target);
  const container = readSharedContainer(equation.targets);
  if (container !== undefined) visit('strategy', container);
  const { admission, prerequisites } = equation.rule;
  if (admission)
    for (const key of admission.dependencyKeys)
      visit('admission', key);
  else
    for (const { key } of prerequisites)
      visit('admission', key);
}
