import re
p='/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/scratchq1/no5/engine.ts'
s=open(p).read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    assert n==count, (old[:80], n)
    s=s.replace(old,new)

# One budget error class.
rep("""/** Thrown when a loop's 65th charge occurs in an operation (E1); carries the loop's member paths. */
class Exhausted extends Error {
  constructor(readonly members: string[]) {
    super('loop budget exhausted');
  }
}

/** B1: thrown when an injection layer is refused by the chain limit; carries the exceeding members' paths. */
class BudgetRefused extends Error {
  constructor(readonly members: string[]) {
    super('injection budget exceeded');
  }
}""","""/**
 * MODEL 343-347: thrown inside the reactions when a budget is exceeded after the first Solve (a later Solve's loop, or
 * an injection layer over the chain limit); carries the members not already named in `Form.error`.
 */
class BudgetError extends Error {
  constructor(readonly members: string[]) {
    super('budget exceeded');
  }
}""")
rep("if (over.length) throw new BudgetRefused(", "if (over.length) throw new BudgetError(")

# The loop run: exhaustion always keeps the last complete sweep (224) and records the members; the settlement selects.
rep("""    if (exhausted) {
      const paths = ids.filter((id) => this.live[id]).map((id) => this.pathOf(id));
      // E1: an operation aborts and changes nothing; a load keeps the last complete sweep and reports.
      if (!this.loading) throw new Exhausted(paths);
      for (let i = 0; i < ids.length; i++) if (!same(this.solved[ids[i]], complete[i])) (this.solved[ids[i]] = complete[i]), dirtyUp(ids[i]);
      this.error = [...(this.error ?? []), ...paths];
    }""","""    if (exhausted) {
      // MODEL 224: restore the last complete sweep, block downstream (no reader is reached), name the members.
      const paths = ids.filter((id) => this.live[id]).map((id) => this.pathOf(id));
      for (let i = 0; i < ids.length; i++) if (!same(this.solved[ids[i]], complete[i])) (this.solved[ids[i]] = complete[i]), dirtyUp(ids[i]);
      this.error = [...(this.error ?? []), ...paths];
    }""")

# settle: one checkpoint selection.
rep("""  private settle() {
    this.propagate();
    // B1: a refused reaction layer rolls the settlement back to its first solved state, which commits.
    const firstMark = this.journal.length;
    const firstLength = this.stored.length;
    try {
      this.react();
    } catch (error) {
      if (!(error instanceof BudgetRefused)) throw error;
      this.rollback(firstMark, firstLength);
      this.error = [...(this.error ?? []), ...error.members];
    }
    this.appeared.length = 0;
  }""","""  private settle() {
    this.propagate();
    const firstFailed = this.error !== null;
    const firstMark = this.journal.length;
    const firstLength = this.stored.length;
    // MODEL 347: `Solve` evaluates no default and no handler; reactions follow only a successful first Solve.
    if (!firstFailed) {
      try {
        this.react();
      } catch (error) {
        if (!(error instanceof BudgetError)) throw error;
        this.error = [...(this.error ?? []), ...error.members];
      }
    }
    if (this.error !== null) this.selectCheckpoint(firstFailed, firstMark, firstLength);
    this.appeared.length = 0;
  }

  /**
   * MODEL 343-347, the one checkpoint of a budget error, for every budget: when the first Solve succeeded, the
   * committed state is that first solved state (the journal replayed back to its end: no default, no injection, memory
   * as of that Solve); when the first Solve failed, the caller's sources S0 + w stay stored and the memory stays M0
   * (every source and key change after the caller's install is undone), and the readings of the last complete sweep
   * stay for publication. The error is reported either way (`error`).
   * @param firstFailed - Whether the first Solve exhausted a loop.
   * @param firstMark - Journal length at the end of the first Solve.
   * @param firstLength - Occurrence count at the end of the first Solve.
   */
  private selectCheckpoint(firstFailed: boolean, firstMark: number, firstLength: number) {
    if (!firstFailed) return this.rollback(firstMark, firstLength);
    const j = this.journal;
    for (let i = j.length - 3; i >= this.installMark; i -= 3) {
      if (j[i] === SOURCE) (j[i + 1] as () => void)();
      else if (j[i] === this.stored || j[i] === this.key) (j[i] as unknown[])[j[i + 1] as number] = j[i + 2];
    }
  }

  /** MODEL 345: a Solve after the first, inside the reactions: its loop exhaustion fails the settlement. */
  private solveAgain() {
    this.propagate();
    if (this.error !== null) throw new BudgetError([]);
  }""")
# Every Solve inside the reactions goes through solveAgain.
n_before = s.count("      this.propagate();\n    }\n  }")
rep("""      if (this.loading && this.readOf(pick, this.stored[this.slot[pick]]) !== undefined) this.protectedSlots.add(this.slot[pick]);
      this.propagate();""","""      if (this.loading && this.readOf(pick, this.stored[this.slot[pick]]) !== undefined) this.protectedSlots.add(this.slot[pick]);
      this.solveAgain();""")
rep("""      if (this.loading && this.readOf(id, this.stored[this.slot[id]]) !== undefined) this.protectedSlots.add(this.slot[id]);
      this.propagate();""","""      if (this.loading && this.readOf(id, this.stored[this.slot[id]]) !== undefined) this.protectedSlots.add(this.slot[id]);
      this.solveAgain();""")

# markSource's undo is tagged so the first-Solve checkpoint can undo source changes only.
rep("""      this.journal.push(UNDO, () => { this.sourceAt[at] = previous; this.sourceTouched.pop(); this.sourceBefore.pop(); }, 0);""",
"""      this.journal.push(SOURCE, () => { this.sourceAt[at] = previous; this.sourceTouched.pop(); this.sourceBefore.pop(); }, 0);""")
rep("""      if (j[i] === UNDO) (j[i + 1] as () => void)();
      else (j[i] as unknown[])[j[i + 1] as number] = j[i + 2];""","""      if (j[i] === UNDO || j[i] === SOURCE) (j[i + 1] as () => void)();
      else (j[i] as unknown[])[j[i + 1] as number] = j[i + 2];""")
rep("""/** Journal marker of an entry that restores by calling a function (E1). */
const UNDO = {};""","""/** Journal marker of an entry that restores by calling a function (E1). */
const UNDO = {};
/** Journal marker of `markSource`'s undo: a source change (MODEL 345 undoes these for a failed first Solve). */
const SOURCE = {};""")

# No abort: the settlement selected the checkpoint; an operation always commits it.
rep("""  /** E1: a loop exhausted; replay the journal backwards so the operation changes nothing, and report. */
  private abort(error: unknown) {
    if (!(error instanceof Exhausted)) throw error;
    this.rollback(0, this.watermark);
    this.retiredNow.length = 0;
    this.changed.length = 0;
    this.flipped.length = 0;
    this.error = error.members;
  }

""","")
rep("""    const rev = this.revision;
    try {
    const slots = this.graph.contextSlots;""", """    const rev = this.revision;
    const slots = this.graph.contextSlots;""")
rep("""    this.settle();
    this.commit();
    } catch (error) {
      this.abort(error);
    }
""", """    this.settle();
    this.commit();
""")
s = s.replace("""    } catch (error) {
      this.abort(error);
      this.journaling = false;
      return null;
    }
""", """    } catch (error) {
      this.abort(error);
    }
""", 1)
CATCH = "    } catch (error) {\n      this.abort(error);\n    }\n"
k = 0
while CATCH in s:
    c = s.index(CATCH)
    t = s.rindex("\n    try {\n", 0, c)
    body = s[t + len("\n    try {\n"):c]
    assert "try {" not in body and "catch" not in body, body[:200]
    body = "\n".join((l[2:] if l.startswith("      ") else l) for l in body.split("\n"))
    s = s[:t] + "\n" + body + s[c + len(CATCH):]
    k += 1
print('untry', k)
assert 'this.abort(' not in s, 'abort left'

# The construction journals as every operation head does.
rep("""    this.journaling = graph.hasGate || graph.hasInject;""","""    this.journaling = graph.hasLoop || graph.hasGate || graph.hasInject;""")

# load: the input is taken (MODEL 345, 404: the original remains the supplied load data).
rep("""   * becomes the load data and the root scope loads it in one operation, as E3 does. A failed operation changes
   * nothing (owner's decision, E1): the previous load data is restored with the rolled-back state.
   */
  load(value: unknown, manual = false) {
    const previous = this.loadData;
    this.loadData = copyValue(value);""","""   * becomes the load data and the root scope loads it in one operation, as E3 does. A budget error selects its
   * checkpoint (MODEL 345); the supplied data stays the load data either way (MODEL 404).
   */
  load(value: unknown, manual = false) {
    this.loadData = copyValue(value);""")
rep("""    } finally {
      this.manual = false;
    }
    if (this.error) this.loadData = previous;
  }""","""    } finally {
      this.manual = false;
    }
  }""")
s = s.replace("    this.watermark = this.stored.length;\n", "")
rep("""  /** D-a: occurrence count at the current operation's start. */
  private watermark = 0;
""", "")
assert 'watermark' not in s
open(p,'w').write(s)
print('ok')
