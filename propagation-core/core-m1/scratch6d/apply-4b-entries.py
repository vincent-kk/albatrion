# Probe 6d item 4: the merge keeps a key supplied as undefined; every input uses its own override or the form default.
import sys
D = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/'

def patch(path, pairs):
    s = open(D + path).read()
    for old, new in pairs:
        if s.count(old) != 1:
            sys.exit(f'{path}: {s.count(old)} matches for {old[:70]!r}')
        s = s.replace(old, new)
    open(D + path, 'w').write(s)

if False: patch('engine.ts', [
("""  private copyAt(id: number, v: unknown, path: object[]): unknown {""",
"""  private copyAt(id: number, v: unknown, path: object[], keepUndefined = false): unknown {"""),
("""    for (const k of keys) {
      const read = (v as any)[k];
      if (read === undefined) continue;
      const ids = named.get(k);
      const item = ids ? this.copyAt(this.inst[id][ids[0]], read, path) : copyOnEntry(read, path);""",
"""    for (const k of keys) {
      const read = (v as any)[k];
      // Probe 6d (MODEL 278: a merge "removes a key supplied as `undefined`"): a merge's copy keeps such a key, so the
      // merge addresses it; a whole input's copy drops it (an absent key).
      if (read === undefined) {
        if (keepUndefined) copy[k] = undefined;
        continue;
      }
      const ids = named.get(k);
      const item = ids ? this.copyAt(this.inst[id][ids[0]], read, path, keepUndefined) : copyOnEntry(read, path);"""),
("""  merge(id: number, patch: unknown, manual = false) {
    const copied = this.copyAt(id, patch, []);""",
"""  merge(id: number, patch: unknown, manual = false) {
    const copied = this.copyAt(id, patch, [], true);"""),
("""  setContext(context: Readonly<Record<string, unknown>>) {""",
"""  setContext(context: Readonly<Record<string, unknown>>, manual = false) {"""),
("""    this.installMark = this.journal.length;
    this.settle();
    this.commit();
    } catch (error) {
      this.abort(error);
    }
    this.journaling = false;
  }""",
"""    this.installMark = this.journal.length;
    // Probe 6d (MODEL "Automatic writes off": each input uses its own override or the form default): a context input
    // with automatic writes off holds formulas, defaults and injections, as a write does (E2).
    this.manual = manual;
    this.settle();
    this.commit();
    } catch (error) {
      this.abort(error);
    }
    this.manual = false;
    this.journaling = false;
  }"""),
])

patch('p5/entries.mts', [
("""  const manual = (Number(option) & WriteOption.DisableAutomaticWrites) !== 0;""",
"""  // Probe 6d (isAutomaticDisabled.ts:9-16, MODEL "Automatic writes off"): the call's override, else the form default
  // read at this input (the form default can change after attach).
  const manual = isAutomaticOff(option, root.runtime);"""),
("""  state.form.setContext({ '@': context });""",
"""  state.form.setContext({ '@': context }, root.runtime.disableAutomaticWrites === true);"""),
("""  state.form.load(data, (Number(option) & WriteOption.DisableAutomaticWrites) !== 0);""",
"""  state.form.load(data, isAutomaticOff(option, runtime));"""),
("""function addressed(node: any""",
"""/** isAutomaticDisabled.ts:9-16: the input's own override (disable, then enable), else the form default. */
function isAutomaticOff(option: unknown, runtime: any): boolean {
  const o = Number(option);
  if (o & WriteOption.DisableAutomaticWrites) return true;
  if (o & WriteOption.EnableAutomaticWrites) return false;
  return runtime.disableAutomaticWrites === true;
}

function addressed(node: any"""),
])
print('ok')
