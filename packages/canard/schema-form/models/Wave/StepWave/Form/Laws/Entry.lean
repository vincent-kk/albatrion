import Wave.StepWave.Form.Input.EntryDefaults

namespace Wave.StepWave.Form.EntryLaws

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Form.Schema (namesAt atSite)
open Wave.StepWave.Activity.Extras.Nested (Names)

variable {N D : Type} (before : Names) (x : Layout D)
  (rule : Addr → Interpretation N) (own : Addr → Raw N)

-- Compare an unreadable original with absence without equating them
-- in storage. The materialized object, if any, is the very same object.
theorem unreadable (n : Nat) (p : Addr) (old r : Raw N) (o : Object String (Value N))
    (allowed : (rule p).allows .object = true) (miss : Field.read (rule p) r = none) :
    let step := NestedOriginal.assemble before (namesAt x) rule own (Supply.keyNames x) (n+1) p old
    step r = some (.object o) ↔ step none = some (.object o) := by
  intro step
  have openHere := (Lifecycle.vacant_iff (rule p) r).mpr ⟨allowed,miss⟩
  cases r with
  | none => rfl
  | some v =>
    cases v
    case object => simp [Field.read,Interpretation.apply,Value.kind,allowed] at miss
    all_goals
      unfold step
      simp only [NestedOriginal.assemble,openHere,Lifecycle.empty_object_site,allowed]
      split <;> simp

-- A direct comparison at arbitrary depth. Child defaults may themselves
-- be built recursively. The two paths only need to agree on the presence
-- of results at the selected children, not on every field in the layout.
theorem same_creation (n m : Nat) (p : Addr) (old r : Raw N)
    (absent : own p = none) (allowed : (rule p).allows .object = true)
    (miss : Field.read (rule p) r = none)
    (children : ∀ k, (namesAt x p).has k = true →
      let q := p ++ [.key k]
      let entry := Lifecycle.update (rule q) ((before p).has k) true (own q) none none
      (Supply.assemble x rule own n q none none).isSome =
        (NestedOriginal.assemble before (namesAt x) rule own (Supply.keyNames x) m q none entry).isSome) :
    (∃ o, Supply.assemble x rule own (n+1) p none r = some (.object o)) ↔
    ∃ o, NestedOriginal.assemble before (namesAt x) rule own (Supply.keyNames x)
      (m+1) p old r = some (.object o) := by
  rw [Supply.from_child x rule own p n r absent allowed miss]
  have same := unreadable before x rule own m p old r
  simp only [fun o => same o allowed miss]
  let v := NestedOriginal.assemble before (namesAt x) rule own (Supply.keyNames x)
    (m+1) p old none
  have existsObject : (∃ o, v = some (.object o)) ↔ v.isSome = true := by
    unfold v
    simp only [NestedOriginal.assemble]
    split <;> simp
  rw [existsObject,NestedOriginal.missing before rule own p old m x allowed]
  apply exists_congr
  intro k
  apply and_congr_right
  exact fun h => congrArg (· = true) (children k h) |>.to_iff

#print axioms unreadable
#print axioms same_creation

-- In a fresh subtree with scalar defaults, initialization and editing
-- agree at every depth. Supply includes the current field in its budget.
theorem fresh (n : Nat) (p : Addr)
    (newKeys : ∀ q k, (before (p ++ q)).has k = false)
    (noObject : ∀ q o, own (p ++ q) ≠ some (.object o))
    (noArray : ∀ q a, own (p ++ q) ≠ some (.array a)) :
    Supply.assemble x rule own (n+1) p none none =
    NestedOriginal.assemble before (namesAt x) rule own (Supply.keyNames x) n p none (Lifecycle.usable (rule p) (own p)) := by
  have only : ∀ p, Lifecycle.start (rule p) true (own p <|> none) none = Lifecycle.usable (rule p) (own p) := by
    intro q
    rw [Lifecycle.start_empty]; cases own q <;> rfl
  have input : ∀ p, Supply.retained (rule p) (own p <|> none) none = none := by
    intro q
    simp [Supply.retained]
  have site : ∀ (q : Addr), Lifecycle.usable (rule q) (own q) = none ∨ Lifecycle.usable (rule q) (own q) = own q := by
    intro q
    unfold Lifecycle.usable
    split <;> simp
  induction n generalizing p with
  | zero =>
    have no (o : Object String (Value N)) :
        Supply.made x p (Lifecycle.startObject
          (Supply.children x p (Supply.assemble x rule own 0) none) o Object.empty) = false := by
      apply Bool.eq_false_iff.mpr
      intro hit
      obtain ⟨k,on,val⟩ := (Supply.materialized _ _ _).mp hit
      rw [Lifecycle.read_startObject] at val
      simp [Supply.children,Object.read,on,
        Supply.assemble,Value.fields,Object.empty] at val
    rw [Supply.assemble,NestedOriginal.assemble]
    simp only [Supply.layer,only,input]
    rcases site p with empty | someHere
    · rw [empty]; simp [no]
    rw [someHere]
    cases h : own p with
    | none => simp [no]
    | some w =>
      cases w
      case object o => exact (noObject [] o (by simpa using h)).elim
      case array a => exact (noArray [] a (by simpa using h)).elim
      all_goals simp [no]
  | succ n ih =>
    let data := NestedOriginal.objectAt before (namesAt x) rule own p Object.empty Object.empty
      (fun k => NestedOriginal.assemble before (namesAt x) rule own (Supply.keyNames x)
        n (p ++ [.key k]))
    have eq : Lifecycle.startObject
        (Supply.children x p (Supply.assemble x rule own (n+1)) none)
        (Value.fields (own p <|> none)) Object.empty = data := by
      apply Object.ext
      intro k
      have noParent : Value.fields (own p <|> none) = Object.empty := by
        cases h : own p with
        | none => rfl
        | some w =>
          cases w <;> try rfl
          exact (noObject [] _ (by simpa using h)).elim
      have off : (before p).has k = false := by simpa using newKeys [] k
      unfold data NestedOriginal.objectAt
      rw [Lifecycle.read_startObject,ObjectEdit.read_layer,noParent]
      cases on : (namesAt x p).has k
      · simp [Supply.children,Object.read,on,off]
      · have recur := ih (p ++ [.key k])
          (fun q => by simpa using newKeys (.key k :: q))
          (fun q => by simpa using noObject (.key k :: q))
          (fun q => by simpa using noArray (.key k :: q))
        simp [Supply.children,Object.read,on,off,Value.fields,Object.empty,Lifecycle.update]
        rw [recur]
        rw [Lifecycle.start_empty]
    rw [Supply.assemble]
    simp only [Supply.layer,only,input,eq]
    rcases site p with empty | someHere
    · rw [empty]; rfl
    rw [someHere]
    cases h : own p with
    | none => rfl
    | some w =>
      cases w <;> try rfl
      case object o => exact (noObject [] o (by simpa using h)).elim
      case array a => exact (noArray [] a (by simpa using h)).elim

#print axioms fresh

-- No agreement hypothesis on the children is required in a fresh
-- subtree. This includes scalar originals, conversions that fail, and
-- arrays that cannot be interpreted by the parent.
theorem fresh_creation (n : Nat) (p : Addr) (old r : Raw N)
    (absent : own p = none) (allowed : (rule p).allows .object = true)
    (miss : Field.read (rule p) r = none)
    (newKeys : ∀ q k, (before (p ++ q)).has k = false)
    (noObject : ∀ q o, own (p ++ q) ≠ some (.object o))
    (noArray : ∀ q a, own (p ++ q) ≠ some (.array a)) :
    (∃ o, Supply.assemble x rule own (n+2) p none r = some (.object o)) ↔
    ∃ o, NestedOriginal.assemble before (namesAt x) rule own (Supply.keyNames x)
      (n+1) p old r = some (.object o) := by
  apply same_creation before x rule own (n+1) n p old r absent allowed miss
  intro k _
  have off : (before p).has k = false := by simpa using newKeys [] k
  have start : Lifecycle.update (rule (p ++ [.key k])) false true
      (own (p ++ [.key k])) none none = Lifecycle.usable (rule (p ++ [.key k])) (own (p ++ [.key k])) :=
    Lifecycle.start_empty _ _
  simp only [off,start]
  exact congrArg Option.isSome (fresh before x rule own n (p ++ [.key k])
    (fun q => by simpa using newKeys (.key k :: q))
    (fun q => by simpa using noObject (.key k :: q))
    (fun q => by simpa using noArray (.key k :: q)))

#print axioms fresh_creation

variable {I J : Type} {C : Integrated.Channel N}
  (a : Program N D I J C) (old : Layout D) (r v : Raw N)

-- The fallback at any depth has to pass every earlier boundary.
theorem along_path (base pre tail : Addr) :
    a.reaches old x r v base (pre ++ tail) =
      (a.reaches old x r v base pre && a.reaches old x r v (base ++ pre) tail) := by
  induction pre generalizing base with
  | nil => simp [Program.reaches]
  | cons k ks ih => simp [Program.reaches,ih,Bool.and_assoc]

theorem through_key (p tail : Addr) (k : String) (notObject :
    ∀ o, a.selected old x r v p ≠ some (.object o)) :
    a.reaches old x r v [] (p ++ .key k :: tail) =
      (a.reaches old x r v [] p &&
       Lifecycle.vacantObject (a.rule x p) (a.selected old x r v p) &&
       a.reaches old x r v (p ++ [.key k]) tail) := by
  rw [along_path,List.nil_append,Program.reaches,Bool.and_assoc]
  cases h : a.selected old x r v p with
  | none => rfl
  | some w =>
    cases w <;> try rfl
    exact (notObject _ h).elim

theorem through_slot (p tail : Addr) (i : Nat) :
    a.reaches old x r v [] (p ++ .index i :: tail) =
      (a.reaches old x r v [] p &&
       ((a.rule x p).allows .array && decide (i < (positions (a.selected old x r v p)).length)) &&
       a.reaches old x r v (p ++ [.index i]) tail) := by
  simp only [along_path,List.nil_append,Program.reaches,Bool.and_assoc]

-- Even a transiently active descendant cannot use its fallback to
-- replace an interpreted scalar or array at an earlier object step.
theorem blocked (p tail : Addr) (k j : String) (xs : Activity.Extras.Nested.Data N)
    (path : a.addr j = p ++ .key k :: tail)
    (notObject : ∀ o, a.selected old x r v p ≠ some (.object o))
    (readable : (Field.read (a.rule x p) (a.selected old x r v p)).isSome) :
    ((a.entryModel old r v xs).frame x).fallback x j = none := by
  obtain ⟨w,read⟩ := Option.isSome_iff_exists.mp readable
  simp [Program.entryModel,path,through_key x a old r v p tail k notObject,
    Lifecycle.occupied _ _ read]

-- A stored container cannot open a path forbidden by the effective type.
theorem blocked_type (p tail : Addr) (step : Step) (j : String)
    (xs : Activity.Extras.Nested.Data N) (path : a.addr j = p ++ step :: tail)
    (denied : (a.rule x p).allows (match step with
      | .key _ => .object | .index _ => .array) = false) :
    ((a.entryModel old r v xs).frame x).fallback x j = none := by
  have stop : a.reaches old x r v [] (p ++ step :: tail) = false := by
    rw [along_path,List.nil_append]
    simp only [Program.reaches]
    cases step with
    | index i =>
      change (a.rule x p).allows .array = false at denied
      simp [denied]
    | key k =>
      change (a.rule x p).allows .object = false at denied
      cases a.selected old x r v p with
      | none => simp [denied]
      | some w => cases w <;> simp [denied,Lifecycle.vacantObject]
  simp [Program.entryModel,path,stop]

#print axioms blocked_type
#print axioms along_path
#print axioms through_key
#print axioms through_slot
#print axioms blocked

end Wave.StepWave.Form.EntryLaws
