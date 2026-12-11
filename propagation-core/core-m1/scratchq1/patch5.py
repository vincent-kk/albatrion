p='/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/engine.ts'
s=open(p).read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    assert n==count, (old[:80], n)
    s=s.replace(old,new)
rep("""    if (kind === ARRAY) {
      // A non-array source is rejected and admits no items (MODEL line 110); a bare array has none (X5).
      if (this.tmpl[id].template[this.local[id]] === null) return;
      this.checkPrefix(id, Array.isArray(value) ? value.length : 0);
      if (!Array.isArray(value)) return;
      const list = this.items[id]!;
      for (let i = 0; i < value.length; i++) {
        const item = this.createItem(id, value[i], withOriginal ? value[i] : undefined, i);
        this.pos[item] = list.push(item) - 1;
      }
      return;
    }""","""    if (kind === ARRAY) {
      // A non-array source is rejected and admits no items (MODEL line 110); a bare array has none (X5).
      if (this.tmpl[id].template[this.local[id]] === null) return;
      const next = Array.isArray(value) ? value : EMPTY_LIST;
      this.checkPrefix(id, next.length);
      // MODEL 387, 411: a load aligns the item slots with its data by index: an item at a position the data keeps stays
      // with its identity and takes that position's original; positions past the data end; new positions start fresh.
      const list = this.items[id]!;
      while (list.length > next.length) this.retire(list.pop()!);
      for (let i = 0; i < list.length; i++) {
        this.installInitial(list[i], next[i], withOriginal);
        this.original[list[i]] = withOriginal ? copyValue(next[i]) : undefined;
      }
      for (let i = list.length; i < next.length; i++) {
        const item = this.createItem(id, next[i], withOriginal ? next[i] : undefined, i);
        this.pos[item] = list.push(item) - 1;
      }
      return;
    }""")
rep("""    this.createContainers(id);
    this.dropItems(id);
    this.installInitial(id, this.originalOf(id));""","""    this.createContainers(id);
    this.installInitial(id, this.originalOf(id));""")
start = s.index("  private dropItems(id: number) {")
# remove the dropItems method and its doc comment if any
doc = s.rfind("\n\n", 0, start)
end = s.index("\n  }\n", start) + len("\n  }\n")
removed = s[doc:end]
assert removed.count("private ") == 1, removed
s = s[:doc] + "\n" + s[end:]
assert 'dropItems' not in s
open(p,'w').write(s)
print('ok')
