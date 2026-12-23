import Checks.Blueprint.Contract.Bind

namespace Checks.Blueprint.Contract.ArrayInput

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Schema (namesAt depthOf pathsOf atSite)
local instance : DecidableEq Step := Schema.eqStep

-- Map only proper descendants of this array. Numeric object names
-- never match the index constructor.
def below (p q : Addr) : Option (Nat × Addr) :=
  if q.take p.length = p then
    match q.drop p.length with
    | .index i :: tail => some (i,tail)
    | _ => none
  else none

theorem below_row (p tail : Addr) (i : Nat) :
    below p (p ++ .index i :: tail) = some (i,tail) := by simp [below]

-- A method and its two extents determine every source. No parallel
-- array of identity labels needs to be materialized.
def origins (old : Rows Nat) : Edit Nat → Nat → Option Nat
  | .method op =>
    let size := (rows old op).length
    fun j => if j < size then prior old.length op j else none
  | _ => fun _ => none

theorem follows (old : Rows Nat) (op : Method Nat) (j : Nat)
    (inside : j < (rows old op).length) :
    let tags := Wave.Algebra.Array.ofItems ((List.range old.length).map some)
    (rearrange tags (fun _ => none) op).items[j]?.join = origins old (.method op) j := by
  intro tags
  rw [(labels old op j).2 inside]
  simp [origins,inside]

abbrev Links := List (String × String)

-- Every supported method moves a survivor at most one place.
-- Find the destination from the same label table, not by comparing values.
theorem nearby (n i j : Nat) (op : Method Nat) (h : prior n op j = some i) :
    j = i ∨ j + 1 = i ∨ j = i + 1 := by
  cases op <;> simp [prior] at h
  all_goals repeat split at h
  all_goals simp_all <;> omega

def destination (src : Nat → Option Nat) (i : Nat) :=
  [i,i+1,i-1].find? fun j => src j == some i

theorem inverse (i j : Nat) (op : Method Nat) (old : Rows Nat)
    (h : prior old.length op j = some i) (live : j < (rows old op).length) :
    destination (origins old (.method op)) i = some j := by
  have unique (k : Nat) (matchAt : prior old.length op k = some i) : k = j := by
    cases op <;> simp [prior] at matchAt h
    all_goals repeat split at h
    all_goals repeat split at matchAt
    all_goals simp_all <;> omega
  have test (k : Nat) : (origins old (.method op) k == some i) = decide (k = j) := by
    apply Bool.eq_iff_iff.mpr
    simp only [beq_iff_eq,decide_eq_true_eq,origins]
    split
    · exact ⟨unique k,fun e => e.symm ▸ h⟩
    · constructor <;> intro eq <;> first | contradiction | subst k; contradiction
  unfold destination
  rw [show (fun k => origins old (.method op) k == some i) = (fun k => decide (k = j))
    from funext test]
  rcases nearby _ _ _ op h with eq|eq|eq
  · subst j; simp
  · subst i; simp [List.find?,show j + 1 + 1 ≠ j by omega]
  · subst j; simp [List.find?]

def links (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat) : Links :=
  (pathsOf t.1.1.shape).filterMap fun q => do
    let some (i,tail) := below p q | return (a.key q,a.key q)
    let j ← destination src i
    return (a.key (p ++ .index j :: tail),a.key q)

abbrev Extras := Wave.StepWave.Activity.Extras.Nested.Data Nat

-- Shift both kinds of nested data. The edited array itself gets
-- its new positional bindings from the same split as the new rows.
def shift (p : Addr) (src : Nat → Option Nat) (old fresh : Extras) : Extras :=
  let source := fun q => match below p q with
    | none => some q
    | some (j,tail) => (src j).map fun i => p ++ .index i :: tail
  { keys := fun q => match source q with
      | some r => old r
      | none => fresh q
    slot := fun q i => if q = p then fresh.slot p i else
      match source q with
      | some r => old.slot r i
      | none => fresh.slot q i }

def atRow (x : Layout Site) (p : Addr) : Activity.Extras.Nested.Names where
  keys r := namesAt x (p ++ r)
  slot r := (namesAt x).slot (p ++ r)

def supply (a : Model) (t : State) (p : Addr) (e : Edit Nat) (src : Nat → Option Nat)
    (x : Layout Site) (v : Raw Nat) : Raw Nat × Extras :=
  let y := t.1.1.shape
  let depth := max (depthOf x) (depthOf y)
  let keys := Supply.keyNames x
  let fresh := Supply.assemble x (a.rule x) (a.fallback x) depth
  let items := (positions (read? v p).join).items
  let before := Supply.reserved y a
  let after := Supply.reserved x a
  -- Movement precedes the choice of a new branch. A value crossing
  -- a prefix boundary in the old branch moves with the row. A new
  -- declaration at an extra position instead receives an empty input.
  -- A surviving field original can be frozen even when the current
  -- fragment has no edge. The split, not visibility, records its owner.
  let frozen := fun i => !(before.slot p i) &&
    (read? t.1.1.root (p ++ [.index i])).join.isSome
  let field := fun j => after.slot p j || (src j).any fun i =>
    before.slot p j || frozen i
  let restart := fun j => match src j with
    | none => true
    | some i => !field j || (!(before.slot p i) && !frozen i)
  let assembled := items.zipIdx.map fun (raw,j) =>
    let q := p ++ [.index j]
    let incoming := match src j with
      | none => raw
      | some i =>
        if before.slot p i && !before.slot p j then
          Activity.Extras.Nested.view (namesAt y) t.2 (p ++ [.index i]) raw depth
        else if !before.slot p j && after.slot p j then raw
        else raw <|> t.2.slot p i
    if restart j then
      if (atSite x q).isSome then
        let entered := fresh q none incoming
        -- Only an insertion has a destination without a source in a method.
        -- Whole-array replacement also has no sources, but keeps vacancies.
        match e, src j with
        | .method _, none => Wave.Schema.Lifecycle.insertedValue (some (a.rule x q)) incoming entered
        | _, _ => entered
      else incoming
    else
      let was := p ++ [.index ((src j).getD j)]
      let rebase := fun r => q ++ r
      NestedOriginal.assemble (atRow y was) (atRow x q)
        (a.rule x ∘ rebase) (a.fallback x ∘ rebase) keys depth [] incoming incoming
  let data := write v p (some (.array (Wave.Algebra.Array.ofItems assembled)))
  let stripped := assembled.zipIdx.map fun (raw,j) =>
    if !field j then none
    else if restart j then Partition.strip after (p ++ [.index j]) raw
    else raw
  -- The edited rows already used their own origins. Apply the same entry
  -- rule to the rest of the form without visiting those rows a second time.
  let outside := fun z => { namesAt z with
    slot := fun q i => q ≠ p && (namesAt z).slot q i }
  let others := NestedOriginal.assemble (outside y) (outside x)
    (a.rule x) (a.fallback x) keys depth [] t.1.1.root v
  let root := write others p (some (.array (Wave.Algebra.Array.ofItems stripped)))
  let moved := shift p (fun j => if restart j then none else src j) t.2 (Partition.extra after data)
  (root,{ moved with slot := fun q j =>
    if q = p && field j then none else moved.slot q j })

def preview (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat) (v : Raw Nat) :=
  let y := t.1.1.shape
  let fresh := Partition.extra (Supply.reserved y a) v
  let moved := shift p src t.2 fresh
  {moved with slot := fun q j =>
    if q = p then match src j with
      | some i => if (namesAt y).slot p i then fresh.slot p j else t.2.slot p i
      | none => fresh.slot p j
    else moved.slot q j}

def submit (a : Model) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat) :=
  let src := origins old e
  let past := links a t p src
  let proposal := Form.apply t.1.1.root p e
  let preview := preview a t p src proposal
  (change a.model namesAt depthOf (t.1,preview) p e (supply a t p e src) (fun k => past.lookup k),
    past.map Prod.fst)

theorem ready (a : Model) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (ok : (submit a t p old e).1.1.1.shape.isSome = true) :
    Checked.ready a (submit a t p old e).1 (submit a t p old e).2 := by
  let src := origins old e
  let past := links a t p src
  let preview := preview a t p src (Form.apply t.1.1.root p e)
  have h := Form.atomic a.model namesAt depthOf (t.1,preview) p e (supply a t p e src) (fun k => past.lookup k)
  refine ⟨?_,h.2.2.1,h.2.2.2,ok⟩
  intro k outside
  have missing : past.lookup k = none := by
    change k ∉ past.map Prod.fst at outside
    clear h ok
    generalize past = xs at *
    induction xs with
    | nil => rfl
    | cons item xs ih =>
      rcases item with ⟨j,u⟩
      simp only [List.map_cons,List.mem_cons,not_or] at outside
      simp only [List.lookup,show (k == j) = false by simp [outside.1],ih outside.2]
  change (past.lookup k).bind t.1.1.lastF = none ∧ (past.lookup k).bind t.1.1.lastH = none
  rw [missing]; exact ⟨rfl,rfl⟩

#print axioms below_row
#print axioms follows
#print axioms nearby
#print axioms inverse
#print axioms ready
end Checks.Blueprint.Contract.ArrayInput
