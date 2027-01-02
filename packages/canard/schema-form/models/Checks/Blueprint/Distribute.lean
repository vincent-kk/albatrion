import Checks.Blueprint.WriteOwnership

namespace Checks.Blueprint.Distribute

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Activity.Extras
open Wave.StepWave.Tree (Addr Raw Change)

-- One object boundary. Children are complete, unconverted payloads.
-- This is a projection of a write proposal, not a field reading.
abbrev Store (N : Type) := Raw N × Extras N

variable {N : Type} (names : Ownership.Keys)

def incoming : Raw N → Store N
  | some (.object o) => (some (.object (fields names o)),clean o names)
  | r => (r,Object.empty)

def localExtras (s : Store N) : Extras N :=
  match s.1 with
  | some (.object _) => s.2
  | _ => Object.empty

def assemble (s : Store N) : Raw N :=
  match s.1 with
  | some (.object o) => some (.object (s.2.overlay (bindings names o)))
  | r => r

theorem recover (v : Raw N) : assemble names (incoming names v) = v := by
  cases v with
  | none => rfl
  | some v =>
    cases v <;> try rfl
    exact congrArg (fun x => some (Value.object x)) (partition _ _)

-- Permission and typed coordinates have already been resolved.
-- A nonempty suffix inside an extra requires permission for that suffix.
def put (s : Store N) (w : Change N) : Store N :=
  match w.1 with
  | [] => incoming names w.2
  | .index i :: q => (write s.1 (.index i :: q) w.2,Object.empty)
  | .key k :: q =>
    let o := Value.fields s.1
    let xs := localExtras s
    if names.has k then
      (some (.object (o.write k (write (o.read k) q w.2))),xs)
    else
      (some (.object o),xs.write k (write (xs.read k) q w.2))

theorem fresh (r : Raw N) (w : Change N) :
    put names (incoming names r) w = incoming names (write r w.1 w.2) := by
  obtain ⟨p,v⟩ := w
  cases p with
  | nil => rfl
  | cons step q =>
    cases step with
    | index i =>
      cases r with
      | none => rfl
      | some r => cases r <;> rfl
    | key k =>
      have head : Value.fields (incoming names r).1 = fields names (Value.fields r) ∧
          localExtras (incoming names r) = clean (Value.fields r) names := by
        have blank : fields names (Object.empty : Extras N) = Object.empty := by
          apply Object.ext
          intro j
          rw [fields,parent_read]
          simp
        have clear : clean (Object.empty : Extras N) names = Object.empty := by
          apply Object.ext
          intro j
          rw [read_clean]
          simp
        cases r with
        | none => exact ⟨blank.symm,clear.symm⟩
        | some r => cases r <;> first | exact ⟨rfl,rfl⟩ | exact ⟨blank.symm,clear.symm⟩
      let o := Value.fields r
      let z := write (o.read k) q v
      have split := WriteOwnership.single names o k z
      change (if names.has k then _ else _) =
        (some (Value.object (fields names (o.write k z))),clean (o.write k z) names)
      have h := congrArg (fun pair => (some (Value.object pair.1),pair.2)) split
      cases active : names.has k <;>
        simp only [active,Bool.false_eq_true,ite_false,ite_true] at h ⊢
      · rw [head.1,head.2,read_clean,active,ite_eq_right (by decide : ¬ false = true)]
        exact h.symm
      · rw [head.1,head.2,fields,parent_read,ite_eq_left active]
        exact h.symm

#print axioms recover
#print axioms fresh

-- Dormant originals need not be reconstructible from the proposal.
theorem atName (s : Store N) (k : String) :
    (Value.fields (assemble names s)).read k =
      if names.has k then (Value.fields s.1).read k else (localExtras s).read k := by
  obtain ⟨r,xs⟩ := s
  cases r with
  | none => cases names.has k <;> rfl
  | some v =>
    cases v
    all_goals first | exact parent_read _ _ _ _ | cases names.has k <;> rfl

theorem commute (s : Store N) (w : Change N) :
    assemble names (put names s w) = write (assemble names s) w.1 w.2 := by
  obtain ⟨p,v⟩ := w
  cases p with
  | nil => exact recover _ _
  | cons step q =>
    cases step with
    | index i =>
      obtain ⟨r,xs⟩ := s
      cases r with
      | none => rfl
      | some r => cases r <;> rfl
    | key k =>
      cases active : names.has k <;>
        simp only [put,active,Bool.false_eq_true,ite_false,ite_true,assemble,write,Value.Path.modify]
      all_goals
        apply congrArg some
        apply congrArg Value.object
        apply Object.ext
        intro j
        change _ = ((Value.fields (assemble names s)).write k
          (modify ((Value.fields (assemble names s)).read k) q (fun _ => v))).read j
        simp only [parent_read,Object.read_write_at,atName]
        by_cases same : j = k
        · subst j
          simp only [active,Bool.false_eq_true,ite_false,ite_true]
        · simp only [same,ite_false]

-- Any number of writes below object keys preserves dormant originals.
theorem dormant (s : Store N) (k : String) (off : names.has k = false)
    (ws : List (Change N)) (below : ∀ w ∈ ws, ∃ j q, w.1 = .key j :: q) :
    (Value.fields (ws.foldl (put names) s).1).read k = (Value.fields s.1).read k := by
  induction ws generalizing s with
  | nil => rfl
  | cons w ws ih =>
    obtain ⟨j,q,h⟩ := below w (by simp)
    rw [List.foldl_cons,ih _ (fun z hz => below z (by simp [hz]))]
    unfold put
    rw [h]
    dsimp only
    split
    · rename_i on
      have ne : k ≠ j := by intro eq; subst j; simp [off] at on
      exact Object.read_write_of_ne _ _ _ ne
    · rfl

#print axioms atName
#print axioms commute
#print axioms dormant

theorem sequence (s : Store N) (ws : List (Change N)) :
    assemble names (ws.foldl (put names) s) = Tree.applyAll (assemble names s) ws := by
  induction ws generalizing s with
  | nil => rfl
  | cons w ws ih => rw [List.foldl_cons,ih,commute]; rfl

theorem freshSequence (v : Raw N) (ws : List (Change N)) :
    ws.foldl (put names) (incoming names v) = incoming names (Tree.applyAll v ws) := by
  induction ws generalizing v with
  | nil => rfl
  | cons w ws ih => rw [List.foldl_cons,fresh,ih]; rfl

-- One pass, without precomputing a list of addresses. Both versions
-- use the identical proposal for the next location and permission check.
variable {X I J : Type} {C : Integrated.Channel N}
    (m : Tree.Model N X I J C) (x : X)

def send (s : Store N) (e : Tree.Entry N) :=
  match Tree.target m x (assemble names s) e with
  | none => s
  | some w => put names s w

theorem ordered (s : Store N) (es : List (Tree.Entry N)) :
    es.foldl (send names m x) s =
      (Tree.routed m x (assemble names s) es).foldl (put names) s := by
  induction es generalizing s with
  | nil => rfl
  | cons e es ih =>
    rw [List.foldl_cons,send,Tree.routed]
    cases Tree.target m x (assemble names s) e with
    | none => exact ih s
    | some w =>
      obtain ⟨p,v⟩ := w
      simpa only [commute,List.foldl_cons] using ih (put names s (p,v))

theorem dynamic (s : Store N) (es : List (Tree.Entry N)) :
    let r := assemble names s
    assemble names (es.foldl (send names m x) s) =
      Tree.applyAll r (Tree.routed m x r es) := by
  rw [ordered,sequence]

-- The same comparison holds at every accessible object boundary.
-- A missing array position is left to the path algebra.
theorem below (root : Raw N) (p : Addr) (s : Store N)
    (here : read? root p = some (assemble names s)) (ws : List (Change N)) :
    read? (Tree.applyAll root (ws.map fun w => (p ++ w.1,w.2))) p =
      some (assemble names (ws.foldl (put names) s)) := by
  induction ws generalizing root s with
  | nil => exact here
  | cons w ws ih =>
    rw [List.foldl_cons,List.map_cons]
    apply ih (write root (p ++ w.1) w.2)
    rw [write,read?_modify_prefix,here,commute]
    rfl

#print axioms sequence
#print axioms freshSequence
#print axioms ordered
#print axioms dynamic
#print axioms below

-- The converse is false for an existing store. Two equal proposals
-- can have different dormant originals, even after the same write.
def hidden (v : Raw Nat) : Store Nat :=
  (some (.object (Object.empty.write "tag" v)),Object.empty)

theorem noRebuild (restore : Raw Nat → Store Nat) :
    let old := hidden (some (.number 7))
    let blank := hidden none
    let w : Change Nat := ([.key "tag"],some (.number 9))
    let run := fun s => put Object.empty s w
    ¬ (restore (assemble Object.empty (run old)) = run old ∧
       restore (assemble Object.empty (run blank)) = run blank) := by
  intro old blank w run both
  have same : assemble Object.empty (run old) = assemble Object.empty (run blank) := by
    apply congrArg some
    apply congrArg Value.object
    apply Object.ext
    intro j
    rw [parent_read,parent_read]
    rfl
  have eq := both.1.symm.trans ((congrArg restore same).trans both.2)
  have numbers := congrArg (fun s : Store Nat =>
    ((Value.fields s.1).read "tag").map Value.kind) eq
  contradiction

#print axioms noRebuild

end Checks.Blueprint.Distribute
