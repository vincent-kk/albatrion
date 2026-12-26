import Wave.Schema.Lifecycle.Defaults.Laws
import Wave.Schema.Lifecycle.Entry
import Wave.StepWave.Form.Input.Basic
import Wave.StepWave.Form.Structure.Layout

namespace Wave.StepWave.Form.Supply

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Form.Schema (atSite namesAt pathsOf depthOf)
open Wave.StepWave.Integrated (Channel)

variable {N D : Type} (x : Layout D)
  (rule : Addr → Interpretation N) (own : Addr → Raw N)

-- Children are selected by the completed structure. The input and the
-- parent default stay separate, even if the parent chose its default.
def children (p : Addr) (next : Addr → Lifecycle.Entry N) (input : Raw N) :
    Object String (Lifecycle.Entry N) :=
  ⟨(namesAt x p).toDomain,fun k _ inherited _ =>
    next (p ++ [.key k]) inherited ((Value.fields input).read k)⟩

-- A finite cover of the object keys, also valid for row-relative names.
-- Test each spelling once, even when many paths end in the same key.
def keyNames : List String :=
  ((pathsOf x).filterMap fun q => match q.getLast? with
    | some (.key k) => some k
    | _ => none).eraseDups

def madeAt (keys : List String) (active : Object String Unit) (o : Object String (Value N)) :=
  keys.any fun k => active.has k && (o.read k).isSome

def made (p : Addr) := madeAt (N := N) (keyNames x) (namesAt x p)

theorem materialized (p : Addr) (o : Object String (Value N)) :
    made x p o = true ↔ ∃ k, (namesAt x p).has k = true ∧ (o.read k).isSome = true := by
  rw [made,madeAt,List.any_eq_true]
  constructor
  · rintro ⟨k,_,h⟩
    exact ⟨k,Bool.and_eq_true_iff.mp h⟩
  · rintro ⟨k,h,hit⟩
    have mem : p ++ [.key k] ∈ pathsOf x := by
      rw [← Object.isSome_read] at h
      simp [namesAt,Schema.keysAt] at h
      exact h
    refine ⟨k,?_,Bool.and_eq_true_iff.mpr ⟨h,hit⟩⟩
    rw [keyNames,List.mem_eraseDups]
    exact List.mem_filterMap.mpr ⟨_,mem,by simp⟩

-- Preserve the child inputs whenever the parent retained its raw value.
-- Only a replacement by a default starts without raw children.
def retained (rule : Interpretation N) (d raw : Raw N) :=
  if (Lifecycle.usable rule d).isSome && (Field.read rule raw).isNone then none else raw

theorem source (rule : Interpretation N) (d raw : Raw N) :
    Lifecycle.start rule true d raw =
      if (Field.read rule d).isSome && (Field.read rule raw).isNone then d else raw := by
  cases d <;> cases h : Field.read rule raw <;> simp [Lifecycle.start,Lifecycle.usable,h,show Field.read rule none = none from rfl]
  split <;> rfl

def layer (p : Addr) (next : Addr → Lifecycle.Entry N) (inherited raw : Raw N) : Raw N :=
  let d := own p <|> inherited
  let input := retained (rule p) d raw
  let obj := fun base => Lifecycle.startObject (children x p next input) (Value.fields d) base
  match Lifecycle.start (rule p) true d raw with
  | some (.object o) => some (.object (if (rule p).allows .object then obj o else o))
  | other =>
    -- A selected object branch can still receive a child default
    -- when the stored original is present but unreadable.
    let o := obj Object.empty
    if Lifecycle.vacantObject (rule p) other && made x p o then
      some (.object o)
    else match other with
      | some (.array a) =>
        let atRow := fun i fallback original =>
          let q : Addr := p ++ [.index i]
          if (rule p).allows .array && (atSite x q).isSome then next q fallback (positions input).items[i]?.join
          else original
        some (.array (Lifecycle.startArray atRow (positions d) (some a)))
      | v => v

def assemble : Nat → Addr → Lifecycle.Entry N
  | 0 => fun _ _ raw => raw
  | n+1 => fun p => layer x rule own p (assemble n)

variable (p : Addr) (n : Nat) (d r : Raw N)

theorem object_key (o : Object String (Value N))
    (selected : Lifecycle.start (rule p) true (own p <|> d) r = some (.object o))
    (k : String) (on : (namesAt x p).has k = true) (allowed : (rule p).allows .object = true) :
    let input := retained (rule p) (own p <|> d) r
    (Value.fields (assemble x rule own (n+1) p d r)).read k =
      assemble x rule own n (p ++ [.key k]) ((Value.fields (own p <|> d)).read k)
        ((Value.fields input).read k) := by
  intro input
  simp only [assemble,layer,selected,allowed,ite_true,Value.fields,Lifecycle.read_startObject]
  simp [children,Object.read,on,input]
  rfl

theorem opaque_object (o : Object String (Value N))
    (selected : Lifecycle.start (rule p) true (own p <|> d) r = some (.object o))
    (blocked : (rule p).allows .object = false) :
    assemble x rule own (n+1) p d r = some (.object o) := by
  simp only [assemble,layer,selected,blocked,Bool.false_eq_true,ite_false]

#print axioms opaque_object

-- Without a readability premise there are two outcomes. The position
-- laws hold for every retained array, including unreadable originals.
theorem array_or_object (a : Rows N)
    (selected : Lifecycle.start (rule p) true (own p <|> d) r = some (.array a)) :
    let v := assemble x rule own (n+1) p d r
    let input := retained (rule p) (own p <|> d) r
    let atRow := fun i inherited original =>
      let q := p ++ [.index i]
      if (rule p).allows .array && (atSite x q).isSome then assemble x rule own n q inherited (positions input).items[i]?.join
      else original
    (∃ o, v = some (.object o) ∧ (rule p).allows .object = true ∧
      Field.read (rule p) (some (.array a)) = none ∧ made x p o = true) ∨
      v = some (.array (Lifecycle.startArray atRow (positions (own p <|> d)) (some a))) := by
  simp only [assemble,layer,selected]
  split
  · rename_i h
    simp only [Bool.and_eq_true,Lifecycle.vacant_iff] at h
    exact Or.inl ⟨_,rfl,h.1.1,h.1.2,h.2⟩
  · exact Or.inr rfl

theorem array_extent (a : Rows N)
    (selected : Lifecycle.start (rule p) true (own p <|> d) r = some (.array a))
    (readable : (Field.read (rule p) (some (.array a))).isNone = false) :
    (positions (assemble x rule own (n+1) p d r)).length = a.length := by
  rcases array_or_object x rule own p n d r a selected with ⟨_,_,_,noneHere,_⟩ | kept
  · rw [noneHere] at readable; contradiction
  · rw [kept]; exact Lifecycle.length_startArray _ _ _

theorem item (a : Rows N)
    (selected : Lifecycle.start (rule p) true (own p <|> d) r = some (.array a))
    (readable : (Field.read (rule p) (some (.array a))).isNone = false)
    (i : Nat) (live : i < a.length) :
    let input := retained (rule p) (own p <|> d) r
    let q : Addr := p ++ [.index i]
    (positions (assemble x rule own (n+1) p d r)).items[i]? =
      some (if (rule p).allows .array && (atSite x q).isSome then assemble x rule own n q
        (positions (own p <|> d)).items[i]?.join (positions input).items[i]?.join
        else a.items[i]?.join) := by
  intro input q
  rcases array_or_object x rule own p n d r a selected with ⟨_,_,_,noneHere,_⟩ | kept
  · rw [noneHere] at readable; contradiction
  · rw [kept]; exact Lifecycle.read_startArray _ _ _ i live

theorem absent (noneHere : own p = none) (allowed : (rule p).allows .object = true) :
    (assemble x rule own (n+1) p none none).isSome = true ↔
      ∃ k, (namesAt x p).has k = true ∧
        (assemble x rule own n (p ++ [.key k]) none none).isSome = true := by
  let o := Lifecycle.startObject (children x p (assemble x rule own n) none)
    Object.empty Object.empty
  have test : (assemble x rule own (n+1) p none none).isSome = made x p o := by
    simp only [assemble,layer,noneHere,Lifecycle.vacantObject]
    change (if (rule p).allows .object && true && made x p o then some (Value.object o) else none).isSome = _
    rw [allowed,Bool.true_and]
    cases made x p o <;> rfl
  rw [test,materialized]
  apply exists_congr
  intro k
  apply and_congr_right
  intro yes
  unfold o
  rw [Lifecycle.read_startObject]
  simp [children,Object.read,yes,Value.fields,Object.empty]

theorem from_child (noneHere : own p = none)
    (allowed : (rule p).allows .object = true)
    (unreadable : Field.read (rule p) r = none) :
    (∃ o, assemble x rule own (n+1) p none r = some (.object o)) ↔
      ∃ k, (namesAt x p).has k = true ∧
        (assemble x rule own n (p ++ [.key k]) none none).isSome = true := by
  let o := Lifecycle.startObject (children x p (assemble x rule own n) r)
    Object.empty Object.empty
  have other : ∀ o, r ≠ some (.object o) := by
    rintro o rfl
    simp [Field.read,Interpretation.apply,Value.kind,allowed] at unreadable
  have empty : Value.fields r = Object.empty := by
    cases r with
    | none => rfl
    | some v =>
      cases v <;> try rfl
      exact False.elim (other _ rfl)
  have step : (∃ z, assemble x rule own (n+1) p none r = some (.object z)) ↔
      made x p o = true := by
    have start : Lifecycle.start (rule p) true (own p <|> none) r = r := by
      rw [noneHere]; exact Lifecycle.start_no_default _ _ _
    have kept : retained (rule p) (own p <|> none) r = r := by rw [noneHere]; rfl
    simp only [assemble,layer,start,kept,Lifecycle.vacantObject]
    simp only [noneHere,show ((none : Raw N) <|> none) = none from rfl]
    cases madeHere : made x p o <;> unfold o at madeHere <;> cases r with
    | none => simp [allowed,Value.fields,Field.read,madeHere]
    | some v =>
      cases v
      case object => exact False.elim (other _ rfl)
      all_goals simp [allowed,unreadable,Value.fields,madeHere]
  rw [step,materialized]
  apply exists_congr
  intro k
  apply and_congr_right
  intro yes
  unfold o
  rw [Lifecycle.read_startObject]
  simp [children,Object.read,yes,empty,Object.empty]

end Wave.StepWave.Form.Supply
