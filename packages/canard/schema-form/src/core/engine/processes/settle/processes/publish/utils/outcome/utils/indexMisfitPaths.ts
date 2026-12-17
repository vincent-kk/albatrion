import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';
import {
  PATH_INDEX_MODE_PATH,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type { FieldNodeRecord, FieldNodeRuntime } from '../../../../../../../structures/record';
import { PathKeyedMap } from '../../../../../../../foundations/utils/pathIndex/PathKeyedMap';

/**
 * Index the runtime's misfit paths by every ancestor path that holds them (`misfitsMemo`, read by the misfits
 * getter): the root lists every misfit path in sorted order, each other ancestor its own descendants;
 * with no misfit path the root lists none. The index is rebuilt only when the path set changed since the last build;
 * an unchanged empty index takes the current commit number.
 * @param runtime - The root's runtime; sets `misfitsMemo` and `misfitsMemoBuild`.
 * @param commit - The commit number of the publication.
 */
export function indexMisfitPaths<Self extends FieldNodeRecord<Self>>(
  runtime: FieldNodeRuntime<Self>,
  commit: number,
): void {
  const memo =
    runtime.misfitsMemo ??
    new PathKeyedMap<{ commit: number; paths: readonly string[] }>(PATH_INDEX_MODE_PATH);
  runtime.misfitsMemo = memo;
  const built = runtime.misfitsMemoBuild;
  const paths = runtime.misfitPaths;
  if (
    built?.memo === memo &&
    built.mutationCount === paths.mutationCount &&
    built.size === memo.size
  )
    return;
  const root = memo.get($.Root);
  if (paths.size === 0 && memo.size === 1 && root?.paths.length === 0)
    root.commit = commit;
  else {
    memo.clear();
    const sorted = [...paths].sort();
    memo.set($.Root, {
      commit,
      paths: sorted.length ? Object.freeze(sorted) : EMPTY_ARRAY,
    });
    const byAncestor = new Map<string, string[]>();
    for (const path of sorted)
      for (
        let ancestor = path;
        ancestor;
        ancestor = resolvePointer(ancestor, $.Parent)
      ) {
        const listed = byAncestor.get(ancestor);
        if (listed) listed.push(path);
        else byAncestor.set(ancestor, [path]);
      }
    for (const [ancestor, listed] of byAncestor)
      memo.set(ancestor, { commit, paths: Object.freeze(listed) });
  }
  runtime.misfitsMemoBuild = {
    memo,
    size: memo.size,
    mutationCount: paths.mutationCount,
  };
}
