p='/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/scratchq1/no5/engine.ts'
s=open(p).read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    assert n==count, (old[:80], n)
    s=s.replace(old,new)
rep("""    if (members.length === 1 && !self) return;
    // Q1: a loop that contains a gate is an authoring error, refused at creation with its members.
    if (members.some((x) => g.kind[x] === GATE)) refuseGateLoop(g, members, 'a gate in a loop');
    for (const x of members) if (g.kind[x] !== LEAF) unsupported(`loop through a flag or container at ${g.pointer[x]}`);""",
"""    if (members.length === 1 && !self) return;
    // MODEL 222: derived fields and gates are run as loop members; a flag or a container in a loop is not built.
    for (const x of members) if (g.kind[x] !== LEAF && g.kind[x] !== GATE) unsupported(`loop through a flag or container at ${g.pointer[x]}`);""")
rep("""    // Q1: a gate on either side of the boundary makes the loop a gate loop.
    if (Y.some((y) => T.kind[y] === GATE) || G.some((x) => g.kind[x] === GATE))
      refuseGateLoop(g, G, 'a gate in a loop across an array boundary', T, Y);
""","")
# componentOf: gates are members (ids), containers are produced between sweeps (boxes).
rep("""    for (const y of x.G) if (y < A && x.g.kind[y] === LEAF) ids.push(gm[y]);
    for (const item of this.items[a]!) {
      const im = this.inst[item];
      for (const y of x.Y) (x.T.kind[y] === LEAF ? ids : boxes).push(im[y]);
    }
    for (const y of x.G) if (x.g.kind[y] !== LEAF) boxes.push(gm[y]);
    else if (y > A) ids.push(gm[y]);""","""    for (const y of x.G) if (y < A && isRunMember(x.g.kind[y])) ids.push(gm[y]);
    for (const item of this.items[a]!) {
      const im = this.inst[item];
      for (const y of x.Y) (isRunMember(x.T.kind[y]) ? ids : boxes).push(im[y]);
    }
    for (const y of x.G) if (!isRunMember(x.g.kind[y])) boxes.push(gm[y]);
    else if (y > A) ids.push(gm[y]);""")
# runLoop: gates start undecided and suppressed (222); a changed decision relives its targets at once.
rep("""    for (const id of [...ids, ...boxes]) {
      if (this.journaling) this.journal.push(this.solved, id, this.solved[id], this.changedAt, id, this.changedAt[id]);
      if (this.kind[id] === LEAF && this.live[id]) this.solved[id] = this.readOf(id, this.stored[this.slot[id]]);
    }""","""    for (const id of [...ids, ...boxes]) {
      if (this.journaling) this.journal.push(this.solved, id, this.solved[id], this.changedAt, id, this.changedAt[id]);
      if (this.kind[id] === LEAF && this.live[id]) this.solved[id] = this.readOf(id, this.stored[this.slot[id]]);
    }
    // MODEL 222: a run starts with its gates undecided and suppressed.
    for (const id of ids) if (this.kind[id] === GATE) this.decide(id, false);""")
rep("""      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        if (!this.live[id]) {
          facts[i] = undefined;
          continue;
        }""","""      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const gate = this.kind[id] === GATE;
        if (!gate && !this.live[id]) {
          facts[i] = undefined;
          continue;
        }""")
rep("""        facts[i] = c;
        stale[i] = this.isStale(id, c);
        const held = this.stored[this.slot[id]];
        raws[i] = stale[i] ? this.evaluate(id, c) : held;
        const v = this.readOf(id, raws[i] === THREW ? held : raws[i]);
        if (!same(v, this.solved[id])) {""","""        facts[i] = c;
        stale[i] = this.isStale(id, c);
        if (gate) {
          // A kept decision is the one the run started from; a throw contributes nothing (MODEL 228).
          raws[i] = stale[i] ? this.evaluate(id, c) : before[i];
          if (this.decide(id, raws[i] === true)) changed = true;
          continue;
        }
        const held = this.stored[this.slot[id]];
        raws[i] = stale[i] ? this.evaluate(id, c) : held;
        const v = this.readOf(id, raws[i] === THREW ? held : raws[i]);
        if (!same(v, this.solved[id])) {""")
rep("""      // MODEL 224: restore the last complete sweep, block downstream (no reader is reached), name the members.
      const paths = ids.filter((id) => this.live[id]).map((id) => this.pathOf(id));
      for (let i = 0; i < ids.length; i++) if (!same(this.solved[ids[i]], complete[i])) (this.solved[ids[i]] = complete[i]), dirtyUp(ids[i]);""",
"""      // MODEL 224: restore the last complete sweep, block downstream (no reader is reached), name the members; a gate
      // member is named by its host (214).
      const paths = ids.filter((id) => this.kind[id] === GATE || this.live[id]).map((id) => this.pathOf(this.kind[id] === GATE ? this.inst[id][this.tmpl[id].owner[this.local[id]]] : id));
      for (let i = 0; i < ids.length; i++) {
        if (this.kind[ids[i]] === GATE) this.decide(ids[i], complete[i] === true);
        else if (!same(this.solved[ids[i]], complete[i])) (this.solved[ids[i]] = complete[i]), dirtyUp(ids[i]);
      }""")
rep("""    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (same(before[i], this.solved[id])) continue;
      this.markChanged(id);
      if (!exhausted) this.enqueueReaders(id);
    }
  }""","""    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (same(before[i], this.solved[id])) continue;
      if (this.kind[id] !== GATE) this.markChanged(id);
      if (!exhausted) this.enqueueReaders(id);
    }
  }""")
# propagate: the decision step shared with the loop run.
rep("""      // MODEL 228: a throwing flag or gate contributes nothing in this solved state.
      const result = raw === THREW ? false : (raw as boolean);
      if (result === this.solved[d]) continue;
      if (this.journaling) this.journal.push(this.solved, d, this.solved[d], this.changedAt, d, this.changedAt[d]);
      this.solved[d] = result;
      this.changedAt[d] = rev;
      if (kind === FLAG) this.markChanged(d);
      else {
        for (const field of T.gated[l]) this.relive(m[field]);
        // V7: a member formula reads its group's active gate as a value (attachment makes it stale).
        if (T.readers[l].length) this.enqueueReaders(d);
      }
    }""","""      // MODEL 228: a throwing flag or gate contributes nothing in this solved state.
      if (!this.decide(d, raw === true) || kind === FLAG) continue;
      // V7: a member formula reads its group's active gate as a value (attachment makes it stale).
      if (T.readers[l].length) this.enqueueReaders(d);
    }""")
rep("""  /**
   * MODEL 222: the members of the loop component of `d`""","""  /**
   * Publish the decision `result` of a flag or gate `d` in the solved state: a flag's change is published at commit; a
   * gate's change relives the fields it gates at once (their layout follows the decision, MODEL Selection).
   * @returns Whether the decision changed.
   */
  private decide(d: number, result: boolean): boolean {
    if (result === this.solved[d]) return false;
    if (this.journaling) this.journal.push(this.solved, d, this.solved[d], this.changedAt, d, this.changedAt[d]);
    this.solved[d] = result;
    this.changedAt[d] = this.revision;
    if (this.kind[d] === FLAG) this.markChanged(d);
    else {
      const T = this.tmpl[d];
      const m = this.inst[d];
      for (const field of T.gated[this.local[d]]) this.relive(m[field]);
    }
    return true;
  }

  /**
   * MODEL 222: the members of the loop component of `d`""")
rep("""/** MODEL 228: the result of an evaluation that threw (never a reusable result). */""","""/** MODEL 222: the occurrences a loop run evaluates as members (derived fields and gates); containers are produced. */
function isRunMember(kind: number): boolean {
  return kind === LEAF || kind === GATE;
}

/** MODEL 228: the result of an evaluation that threw (never a reusable result). */""")
open(p,'w').write(s)
print('ok')
