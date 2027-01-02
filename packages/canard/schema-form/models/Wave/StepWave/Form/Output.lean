import Wave.StepWave.Tree.Types
import Wave.Algebra.Array.Methods.Laws
import Wave.Algebra.Object.Laws

namespace Wave.StepWave.Form.Output
open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr Raw)

structure Options where
  omitEmpty : Option Bool := none
  trim : Bool := false
  terminal : Bool := false

-- Resolve at the data occurrence. A shared declaration can serve both
-- a named property and an indexed item, including through a reference.
def Options.omits (opts : Options) (p : Addr) : Bool :=
  match opts.omitEmpty with
  | some flag => flag
  | none => match p.getLast? with
    | some (.index _) => false
    | _ => true

theorem item_default (opts : Options) (p : Addr) (i : Nat) (unset : opts.omitEmpty = none) :
    opts.omits (p ++ [.index i]) = false := by simp [Options.omits,unset]

theorem property_default (opts : Options) (p : Addr) (k : String) (unset : opts.omitEmpty = none) :
    opts.omits (p ++ [.key k]) = true := by simp [Options.omits,unset]

theorem explicit_option (opts : Options) (p : Addr) (flag : Bool)
    (given : opts.omitEmpty = some flag) : opts.omits p = flag := by simp [Options.omits,given]

-- Functional objects have finite support as a proposition. An executable
-- host supplies a cover of the possible keys, including opaque extras.
structure Policy (D : Type) where
  keys : List String
  options : List D → Options

variable {N D : Type}

def emptyObject (keys : List String) (o : Object String (Value N)) :=
  !(keys.any o.has)

theorem empty_iff (keys : List String) (o : Object String (Value N))
    (cover : ∀ k, o.has k = true → k ∈ keys) :
    emptyObject keys o = true ↔ o = Object.empty := by
  constructor
  · intro h
    apply Object.ext
    intro k
    have no : o.has k = false := by
      apply Bool.eq_false_iff.mpr
      intro hit
      have yes : keys.any o.has = true := List.any_eq_true.mpr ⟨k,cover k hit,hit⟩
      simp [emptyObject,yes] at h
    simp [Object.read,no,Object.empty]
  · rintro rfl
    simp [emptyObject,Object.empty]

def empty (keys : List String) : Value N → Bool
  | .string s => s.isEmpty
  | .object o => emptyObject keys o
  | .array a => a.length == 0
  | _ => false

def trailing (keys : List String) : Raw N → Bool
  | none | some .null => true
  | some v => empty keys v

def keep (keys : List String) (opts : Options) (p : Addr) (v : Value N) : Raw N :=
  if opts.omits p && !(p.isEmpty && (v.kind == .array || v.kind == .object)) && empty keys v
  then none else some v

theorem kept (keys : List String) (opts : Options) (p : Addr) (v : Value N)
    (off : opts.omits p = false) : keep keys opts p v = some v := by simp [keep,off]

theorem rootObject (keys : List String) (opts : Options) (o : Object String (Value N)) :
    keep keys opts [] (.object o) = some (.object o) := by simp [keep,Value.kind]

theorem rootArray (keys : List String) (opts : Options) (a : Wave.Algebra.Array (Value N)) :
    keep keys opts [] (.array a) = some (.array a) := by simp [keep,Value.kind]

theorem explicitNull (keys : List String) (opts : Options) (p : Addr) :
    keep keys opts p (.null : Value N) = some .null := by simp [keep,empty]

def suffix (keys : List String) (trim : Bool) (a : Wave.Algebra.Array (Value N)) :=
  if trim then Wave.Algebra.Array.ofItems ((a.items.reverse.dropWhile (trailing keys)).reverse)
  else a

theorem untrimmed (keys : List String) (a : Wave.Algebra.Array (Value N)) :
    suffix keys false a = a := rfl

-- A field controls its own contribution to its parent. The input
-- component sees the assembled value before this step.
def send (policy : Policy D) (sites : Addr → List D) (p : Addr) (v : Value N) : Raw N :=
  let ds := sites p
  if ds.isEmpty then some v else
  let opts := policy.options ds
  let out := match v with
    | .array a => Value.array (suffix policy.keys opts.trim a)
    | other => other
  keep policy.keys opts p out

-- Only assigned branches collect child outputs. The source already
-- contains typed readings and attached extras.
def assemble (policy : Policy D) (sites : Addr → List D) (p : Addr) (v : Value N) : Value N :=
  let ds := sites p
  if ds.isEmpty || (policy.options ds).terminal then v else
  match v with
  | .object ⟨dom,f⟩ =>
    let changes : Object String (Raw N) := ⟨dom,fun k h =>
      let q := p ++ [Step.key k]
      send policy sites q (assemble policy sites q (f k h))⟩
    .object (Object.empty.overlay changes)
  | .array ⟨len,dom,f⟩ =>
    let changes : Object (Fin len) (Raw N) := ⟨dom,fun i h =>
      let q := p ++ [Step.index i.val]
      send policy sites q (assemble policy sites q (f i h))⟩
    .array (Wave.Algebra.Array.ofObject len (Object.empty.overlay changes))
  | other => other

def project (policy : Policy D) (sites : Addr → List D) (p : Addr) (v : Value N) : Raw N :=
  send policy sites p (assemble policy sites p v)

-- A terminal owns the entire local array. Its own output options still
-- apply, in the same order as for an assembled branch.
theorem terminal_array (policy : Policy D) (sites : Addr → List D) (p : Addr)
    (a : Wave.Algebra.Array (Value N)) (live : (sites p).isEmpty = false)
    (closed : (policy.options (sites p)).terminal = true) :
    project policy sites p (.array a) =
      keep policy.keys (policy.options (sites p)) p
        (.array (suffix policy.keys (policy.options (sites p)).trim a)) := by
  unfold project
  rw [assemble]
  simp [send,live,closed]

#print axioms terminal_array

theorem extra (policy : Policy D) (sites : Addr → List D) (p : Addr) (v : Value N)
    (extra : sites p = []) : project policy sites p v = some v := by
  cases v <;> simp [project,send,assemble,extra]

private theorem lookup {n : Nat} (o : Object (Fin n) (Value N)) (i : Nat) :
    read? (some (.array (Wave.Algebra.Array.ofObject n o))) [.index i] =
      if h : i < n then some (o.read ⟨i,h⟩) else none := by
  by_cases h : i < n <;> simp [read?,positions,Wave.Algebra.Array.ofObject,h] <;> rfl

-- A slot with no declaration contributes opaque data to the local array.
theorem free_slot (policy : Policy D) (sites : Addr → List D) (p : Addr)
    (a : Wave.Algebra.Array (Value N)) (i : Nat) (free : sites (p ++ [.index i]) = []) :
    read? (some (assemble policy sites p (.array a))) [.index i] =
      read? (some (.array a)) [.index i] := by
  obtain ⟨n,dom,f⟩ := a
  rw [assemble]
  dsimp only
  split
  · rfl
  · change _ = read? (some (.array (Wave.Algebra.Array.ofObject n ⟨dom,f⟩))) _
    rw [lookup,lookup]
    split
    · rename_i h
      rw [Object.read_overlay,Object.read_empty]
      by_cases hit : dom.has ⟨i,h⟩ = true <;>
        simp [Object.read,hit,show ∀ v : Value N, send policy sites (p ++ [.index i])
          (assemble policy sites (p ++ [.index i]) v) = some v from fun v => extra policy sites _ v free]
    · rfl

#print axioms free_slot

-- Omission alone cannot shorten an array. A missing position and
-- a present position whose child projects to absence both stay in bounds.
theorem positions_kept (policy : Policy D) (sites : Addr → List D) (p : Addr)
    (a : Wave.Algebra.Array (Value N)) (i : Fin a.length)
    (live : (sites p).isEmpty = false)
    (branch : (policy.options (sites p)).terminal = false)
    (full : (policy.options (sites p)).trim = false) :
    (positions (project policy sites p (.array a))).length = a.length ∧
    read? (project policy sites p (.array a)) [.index i.val] =
      some ((a.read i).bind (project policy sites (p ++ [.index i.val]))) := by
  obtain ⟨n,dom,f⟩ := a
  change Fin n at i
  have pos : n ≠ 0 := Nat.ne_of_gt (Nat.zero_lt_of_lt i.isLt)
  unfold project
  rw [assemble]
  simp only [send,live,branch,Bool.false_eq_true,ite_false,full,untrimmed,
    Bool.false_or]
  have keptArray (o : Object (Fin n) (Value N)) :
      keep policy.keys (policy.options (sites p)) p (.array (Wave.Algebra.Array.ofObject n o)) =
        some (.array (Wave.Algebra.Array.ofObject n o)) := by
    simp [keep,empty,Wave.Algebra.Array.ofObject,pos]
  rw [keptArray]
  constructor
  · rfl
  · rw [lookup,dite_eq_left i.isLt,Object.read_overlay,Object.read_empty]
    by_cases hit : dom.has i = true <;>
      simp [Object.read,Wave.Algebra.Array.read,Wave.Algebra.Array.fields,hit]

#print axioms item_default
#print axioms property_default
#print axioms explicit_option
#print axioms positions_kept
#print axioms empty_iff
#print axioms kept
#print axioms rootObject
#print axioms rootArray
#print axioms explicitNull
#print axioms untrimmed
#print axioms extra
end Wave.StepWave.Form.Output
