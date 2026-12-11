
/**
 * Step 2: the maintained state against the full recomputation of the present code: P, the candidate flags, the
 * selected candidate, the groups, the group candidate counts and readiness.
 * @returns The fresh P, the selected field's index in it, the fresh edges and flags, for the L1 and L2 checks.
 */
export function checkMaintained(
  form: Form,
  state: FillState,
  pending: number[],
  op: number,
  pick: number,
): { P: number[]; at: Map<number, number>; pick: number; edges: number[][]; candidate: boolean[] } | null {
  const P = pending.filter(
    (id) => form.markedAt[id] !== op && form.appearedAt[id] === op,
  );
  const alive = state.fields.filter((id) => state.inP.has(id));
  const bad: string[] = [];
  const at = new Map<number, number>();
  P.forEach((id, i) => at.set(id, i));
  if (P.length !== alive.length || P.some((id, i) => alive[i] !== id)) {
    bad.push(`P fresh=${P.length} kept=${alive.length}`);
  }
  const candidate = P.map((id) => readCandidacy(form, id));
  const edges = P.map((p) => (state.direct.get(p) ?? []).map((q) => at.get(q) ?? -1));
  if (!bad.length && edges.some((row) => row.includes(-1))) bad.push('edge outside P');
  let fresh = -1;
  if (!bad.length) {
    const pos = P.map((id) => state.at.get(id)!);
    P.forEach((id, i) => {
      if (candidate[i] !== state.candidate[pos[i]]) bad.push(`flag ${readPath(form, id)}`);
    });
    fresh = selectReadyDefault(form, P, candidate, edges);
    if (fresh < 0 || P[fresh] !== state.fields[pick])
      bad.push(`pick fresh=${fresh < 0 ? '-' : readPath(form, P[fresh])} kept=${readPath(form, state.fields[pick])}`);
    const r = reachBits(edges);
    const hasCount = new Map<number, number>();
    for (let i = 0; i < P.length && bad.length < 5; i++) {
      const gi = state.group[pos[i]];
      if (candidate[i]) hasCount.set(gi, (hasCount.get(gi) ?? 0) + 1);
      let readyFresh = candidate[i];
      for (let j = 0; j < P.length; j++) {
        if (j === i) continue;
        const same = has(r[i], j) === 1 && has(r[j], i) === 1;
        if (same !== (gi === state.group[pos[j]])) bad.push(`group ${readPath(form, P[i])} ${readPath(form, P[j])}`);
        if (!same && candidate[j] && has(r[i], j)) readyFresh = false;
      }
      if (candidate[i] && readyFresh !== (state.count[gi] === 0))
        bad.push(`ready ${readPath(form, P[i])} fresh=${readyFresh}`);
    }
    for (const [g, k] of hasCount) if (state.has[g] !== k) bad.push(`has g=${g} ${state.has[g]} vs ${k}`);
    if (state.candidates !== candidate.filter(Boolean).length) bad.push('candidates');
  }
  maintainedChecks++;
  if (bad.length) {
    appendFileSync(
      LOG,
      `FAIL M op=${form.operation} fill=${readPath(form, state.fields[pick])} ${bad.slice(0, 5).join(' ; ')} ${where()}\n`,
    );
    return null;
  }
  return { P, at, pick: fresh, edges, candidate };
}
