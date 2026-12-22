import Wave.StepWave.Form.Input.Movement

namespace Wave.StepWave.Form.Ownership

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Activity.Extras
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (Channel)

variable {N : Type}
abbrev Keys := Object String Unit

-- 'input' contains the authorized keys of this object. The same command
-- is projected separately onto old field originals and old extras.
def proposed (merge : Bool) (input : Object String (Input N)) (base : Extras N) :=
  Value.fields ((Input.object input).merge (if merge then some (.object base) else none))

variable (before now : Keys) (merge : Bool) (input : Object String (Input N))
  (raw extra : Extras N)

def residual :=
  clean (clean (proposed merge input extra) before) now

def originalAt (k : String) (rule : Interpretation N) (fallback : Raw N) :=
  Lifecycle.update rule (before.has k) (now.has k) fallback (raw.read k)
    ((proposed merge input raw).read k)

theorem separate (k : String) :
    (residual before now merge input extra).read k =
      if before.has k || now.has k then none else (proposed merge input extra).read k := by
  rw [residual,read_clean,read_clean]
  cases before.has k <;> cases now.has k <;> rfl

theorem arrival (k : String) (was : before.has k = false) (on : now.has k = true)
    (rule : Interpretation N) (fallback : Raw N) :
    (residual before now merge input extra).read k = none ∧
    originalAt before now merge input raw k rule fallback =
      Lifecycle.start rule true fallback ((proposed merge input raw).read k) := by
  simp [separate,originalAt,Lifecycle.update,was,on]

theorem omitted (k : String) (absent : input.read k = none) :
    (proposed merge input raw).read k = if merge then raw.read k else none := by
  rw [proposed,Input.read_merge_omitted _ _ _ absent]
  cases merge <;> rfl

theorem deleted (k : String) (erase : input.read k = some .undefined) :
    (proposed merge input raw).read k = none :=
  Input.read_merge_deleted _ _ _ erase

theorem fresh_extra (k : String) (free : before.has k = false) (outside : now.has k = false)
    (v : Input N) (named : input.read k = some v) :
    (residual before now merge input extra).read k =
      v.merge (if merge then extra.read k else none) := by
  rw [separate,free,outside]
  simp only [Bool.false_or,Bool.false_eq_true,ite_false,proposed,
    Input.read_merge_named _ _ _ _ named]
  cases merge <;> rfl

-- Besides its value each surviving object can carry a whole family
-- of parent-only data indexed by suffix. A fresh row has no old family.
def move (a : Rows N) (op : Method N) (j : Nat)
    (history : Nat → Nested.Data N) (fresh : Nested.Data N) : Nested.Data N :=
  match prior a.length op j with
  | some i => history i
  | none => fresh

theorem moved_write (a : Rows N) (op : Method N) (j i : Nat)
    (live : j < (rows a op).length) (source : prior a.length op j = some i)
    (history : Nat → Nested.Data N) (fresh : Nested.Data N) (q : Addr) (k : String) :
    (rows a op).items[j]? = a.items[i]? ∧
    (residual before now merge input (move a op j history fresh q)).read k =
      if before.has k || now.has k then none else (proposed merge input (history i q)).read k := by
  refine ⟨(origin a op j live i source).2,?_⟩
  simp [move,source,separate]

theorem no_leak (a : Rows N) (op : Method N) (j : Nat)
    (new : prior a.length op j = none) (history : Nat → Nested.Data N) (fresh : Nested.Data N) :
    move a op j history fresh = fresh := by simp [move,new]

-- The structural snapshot must see transported extras, not the previous
-- occupant of an index. The field transfer still reads the old observations.
theorem preview {X I J : Type} {C : Channel N} (m : Tree.Model N X I J C)
    (names : X → Nested.Names) (depth : X → Nat) (t : Full N X I J C)
    (p : Addr) (edit : Edit N) (xs : Nested.Data N)
    (supply : X → Raw N → Raw N × Nested.Data N) (fromKey : String → Option String) :
    let u := change m names depth (t.1,xs) p edit supply fromKey
    u.1.1.shape = Tree.resolve (Combined.attach m names depth xs) t.1.1.shape
      (Form.apply t.1.1.root p edit) ∧
    ∀ k, u.1.1.lastH k = (fromKey k).bind t.1.1.lastH ∧
      u.1.1.lastF k = (fromKey k).bind t.1.1.lastF := by
  exact ⟨rfl,fun _ => ⟨rfl,rfl⟩⟩

#print axioms separate
#print axioms arrival
#print axioms omitted
#print axioms deleted
#print axioms fresh_extra
#print axioms moved_write
#print axioms no_leak
#print axioms preview

end Wave.StepWave.Form.Ownership
