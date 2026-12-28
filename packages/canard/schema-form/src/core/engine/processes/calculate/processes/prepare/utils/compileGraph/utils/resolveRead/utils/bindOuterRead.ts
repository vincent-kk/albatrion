import type { CompileUnit } from '../../../../../types/compileUnit';
import { reachExternal } from '../../compileSelectionField/reachExternal';

/** Bind a static external or a direct root read. */
export function bindOuterRead(
  unit: CompileUnit,
  owner: CompileUnit,
  at: number,
  fromRoot: boolean,
): number {
  const binding = reachExternal(unit, owner, at);
  if (unit.compilation.admission?.recursiveProperties && fromRoot)
    (unit.graph.rootExternals ??= new Map()).set(-binding - 2, at);
  return binding;
}
