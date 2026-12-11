  /**
   * MODEL 222-224: run the loop component of `d` once per revision: propagation restricted to the component under the
   * loop budget. Derived members start at held and sweep in order, each seeing what its predecessors left, with the
   * one staleness test, evaluation and store step of propagation; containers produced inside the component (cross-array
   * loops) are rebuilt before a member reads them. A full unchanged sweep completes the run and stores every member
   * that its last sweep found stale (keys change only at the end, 208). The 65th charge exhausts the run.
   */
  private runLoop(d: number) {
    const { at: runKey, ids, boxes } = this.componentOf(d);
    const rev = this.revision;
    if (this.loopRunAt[runKey] === rev) return;
    this.loopRunAt[runKey] = rev;
    const before = ids.map((id) => this.solved[id]);
    const boxBefore = boxes.map((id) => this.solved[id]);
    const isBox = new Set<number>(boxes);
    const dirty = new Set<number>(boxes);
    const rebuild = () => {
      const list = [...dirty].sort((p, q) => this.depth[q] - this.depth[p]);
      for (const id of list) this.solved[id] = this.live[id] ? this.build(id) : undefined;
      dirty.clear();
    };
    const dirtyUp = (id: number) => {
      for (let up = this.parent[id]; up >= 0 && isBox.has(up) && !dirty.has(up); up = this.parent[up]) dirty.add(up);
    };
    for (const id of [...ids, ...boxes]) {
      if (this.journaling) this.journal.push(this.solved, id, this.solved[id], this.changedAt, id, this.changedAt[id]);
      if (this.kind[id] === LEAF && this.live[id]) this.solved[id] = this.readOf(id, this.stored[this.slot[id]]);
    }
    let complete = ids.map((id) => this.solved[id]);
    const charged: (unknown[] | undefined)[] = new Array(ids.length).fill(undefined);
    const counts = new Array<number>(ids.length).fill(0);
    const facts = new Array<unknown[] | undefined>(ids.length).fill(undefined);
    const stale = new Array<boolean>(ids.length).fill(false);
    const raws = new Array<unknown>(ids.length);
    let exhausted = false;
    for (;;) {
      let changed = false;
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        if (!this.live[id]) {
          facts[i] = undefined;
          continue;
        }
        if (dirty.size) {
          const reads = this.tmpl[id].reads[this.local[id]];
          const m = this.inst[id];
          for (let j = 0; j < reads.length; j++) if (dirty.has(m[reads[j]])) {
            rebuild();
            break;
          }
        }
        const c = this.consumed(id);
        if (!charge(charged, counts, i, c)) {
          exhausted = true;
          break;
        }
        facts[i] = c;
        stale[i] = this.isStale(id, c);
        const held = this.stored[this.slot[id]];
        raws[i] = stale[i] ? this.evaluate(id, c) : held;
        const v = this.readOf(id, raws[i] === THREW ? held : raws[i]);
        if (!same(v, this.solved[id])) {
          this.solved[id] = v;
          dirtyUp(id);
          changed = true;
        }
      }
      if (exhausted) break;
      complete = ids.map((id) => this.solved[id]);
      if (!changed) break;
      this.repeats++;
    }
    if (exhausted) {
      const paths = ids.filter((id) => this.live[id]).map((id) => this.pathOf(id));
      // E1: an operation aborts and changes nothing; a load keeps the last complete sweep and reports.
      if (!this.loading) throw new Exhausted(paths);
      for (let i = 0; i < ids.length; i++) if (!same(this.solved[ids[i]], complete[i])) (this.solved[ids[i]] = complete[i]), dirtyUp(ids[i]);
      this.error = [...(this.error ?? []), ...paths];
    } else for (let i = 0; i < ids.length; i++) if (facts[i] !== undefined && stale[i]) this.store(ids[i], facts[i]!, raws[i]);
    for (const id of boxes) dirty.add(id);
    rebuild();
    for (let i = 0; i < boxes.length; i++) {
      const id = boxes[i];
      const out = this.solved[id];
      const was = boxBefore[i];
      if (out === undefined ? was === undefined : shallowSame(out, was)) {
        this.solved[id] = was;
        continue;
      }
      this.changedAt[id] = rev;
      this.producedChanges++;
      this.enqueueReaders(id);
      const up = this.parent[id];
      if (up >= 0 && this.tmpl[up].produced[this.local[up]]) this.enqueue(up);
    }
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (same(before[i], this.solved[id])) continue;
      this.markChanged(id);
      if (!exhausted) this.enqueueReaders(id);
    }
  }

