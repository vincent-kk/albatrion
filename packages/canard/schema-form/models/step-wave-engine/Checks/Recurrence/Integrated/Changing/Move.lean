import Checks.Recurrence.Integrated.Changing.Compatibility
import Wave.Algebra.Array.Methods.Laws

namespace Wave.StepWave.Integrated.Changing.Move

open Wave.Algebra Wave.Schema Wave.Schema.Controls

variable {N X I J : Type} {C : Channel N} (g : X → Plan N X I J C)
    (origin destination : Plan N X I J C) (prior : X) (s : Memory N X I J C)

-- Interpret the survivor at the destination under the previous
-- branch. Prior activity and prior observations belong to the row.
def arrive : Memory N X I J C :=
  let y := destination.resolve (read destination prior s.raw)
  external (g y) (active origin s.shape) s.raw s.raw y s.lastF s.lastH

theorem raw (k : String) :
    let t := arrive g origin destination prior s
    let y := t.shape
    t.raw.read k =
      if !active origin s.shape k && active (g y) y k then
        Lifecycle.start ((g y).rule y k) true ((g y).fallback y k) (s.raw.read k)
      else s.raw.read k := by
  intro t y
  change (external (g y) _ s.raw s.raw y s.lastF s.lastH).raw.read k = _
  by_cases h : k ∈ (g y).keys
  · rw [external_at _ _ _ _ _ _ _ _ h]
    cases active origin s.shape k <;> cases active (g y) y k <;> rfl
  · simp [external, replace_at, active, h]

theorem records (k : String) :
    let t := arrive g origin destination prior s
    t.lastF = s.lastF ∧ t.lastH = s.lastH ∧
    (t.held k = true ↔ active origin s.shape k = false ∧
      (read (g t.shape) t.shape t.raw k).isSome = true) := by
  intro t
  refine ⟨rfl, rfl, ?_⟩
  change (!active origin s.shape k && (read (g t.shape) t.shape t.raw k).isSome) = true ↔ _
  simp

theorem ready (ks : List String)
    (hist : ∀ k, k ∉ ks → s.lastF k = none ∧ s.lastH k = none) :
    covered g (arrive g origin destination prior s) ks ∧
    backed (arrive g origin destination prior s) := by
  refine ⟨⟨?_, hist⟩, external_backed _ _ _ _ _ _ _⟩
  intro k inactive
  apply Bool.eq_false_iff.mpr
  intro mark
  have seen := ((records g origin destination prior s k).2.2.mp mark).2
  rw [off _ _ _ _ inactive] at seen
  contradiction

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

-- A settled row can be transported from its raw fields and old
-- structure. Reconstruct observations using the origin, not the destination.
theorem resume_before (old : X → Plan N X I J C) (settled : step old s = s) :
    arrive g (old s.shape) destination prior (resume (old s.shape) s.raw s.shape) =
      arrive g (old s.shape) destination prior s := by
  rw [(recovered s old settled).1]
  rfl

theorem through (n : Nat) (k : String) (v : Value N)
    (marked : s.held k = true) (stored : s.raw.read k = some v)
    (live : ∀ i ≤ n, active (g (trace g s i).shape) (trace g s i).shape k = true) :
    (trace g s n).held k = true ∧ (trace g s n).raw.read k = some v := by
  induction n with
  | zero => exact ⟨marked, stored⟩
  | succ n ih =>
    obtain ⟨mark, val⟩ := ih (fun i le => live i (by omega))
    let t := trace g s n
    let y := (step g t).shape
    let frame := scope g t.shape y
    have on : active frame t.shape k = true := by
      unfold frame
      rw [left]
      exact live n (by omega)
    have next : active frame y k = true := by
      unfold frame
      rw [right]
      exact live (n+1) (by omega)
    refine ⟨?_, holds frame t (proposal (g t.shape) t) k on mark v val⟩
    change (active frame y k && if active frame t.shape k then t.held k
      else (grant frame t y k).isSome) = true
    change t.held k = true at mark
    simp [next, on, mark]

variable (rows : Wave.Algebra.Array (Memory N X I J C))

-- Insert a fresh row from this input alone. It has no predecessor.
omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem fresh (i : Nat) (h : i ≤ rows.length) (input : Fields N) :
    let t := start g destination input
    (rows.insert i (some t)).items[i]? = some (some t) ∧
    t.lastF = (fun _ => none) ∧ t.lastH = (fun _ => none) ∧ covered g t [] := by
  intro t
  refine ⟨?_, rfl, rfl, start_covered _ _ _⟩
  rw [Wave.Algebra.Array.getElem?_insert _ _ _ _ h]
  simp

-- Insertion moves the suffix right, removal moves it left. Both
-- calculations select the old row before interpreting the new position.
omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem survivor (j : Fin rows.length) (here : rows.items[j.val]? = some (some s))
    (i : Nat) (x : Option (Memory N X I J C)) :
    let follow := fun (a : Wave.Algebra.Array (Memory N X I J C)) (index : Nat) =>
      a.items[index]?.join.map (arrive g origin destination prior)
    let t := arrive g origin destination prior s
    (i ≤ j.val → follow (rows.insert i x) (j.val+1) = some t) ∧
    (i < j.val → follow (rows.remove i) (j.val-1) = some t) ∧
    (j.val < i → i ≤ rows.length →
      follow (rows.insert i x) j.val = some t ∧ follow (rows.remove i) j.val = some t) := by
  intro follow t
  unfold follow
  refine ⟨?_, ?_, ?_⟩
  · intro h
    rw [Wave.Algebra.Array.getElem?_insert _ _ _ _ (by omega),
      ite_eq_right (by omega), ite_eq_right (by omega), Nat.add_sub_cancel, here]
    rfl
  · intro h
    rw [Wave.Algebra.Array.getElem?_remove, ite_eq_right (by omega),
      Nat.sub_add_cancel (by omega), here]
    rfl
  · intro h bound
    rw [Wave.Algebra.Array.getElem?_insert _ _ _ _ bound, ite_eq_left h,
      Wave.Algebra.Array.getElem?_remove, ite_eq_left h, here]
    exact ⟨rfl, rfl⟩

theorem remaining [DecidableEq X] (j : Fin rows.length)
    (here : rows.items[j.val]? = some (some s)) (i : Nat) (before : i < j.val)
    (old : X → Plan N X I J C) (settled : step old s = s) (budget : Nat) :
    let t := arrive g (old s.shape) destination prior (resume (old s.shape) s.raw s.shape)
    let runRow := fun r => searchFrom g (arrive g (old s.shape) destination prior r)
      (old s.shape).keys budget
    ((rows.remove i).items[j.val-1]?.join.bind runRow) = searchFrom g t (old s.shape).keys budget ∧
    covered g t (old s.shape).keys := by
  intro t runRow
  have cov : covered old (step old s) (old s.shape).keys := next_covered old s
  rw [settled] at cov
  unfold t
  rw [resume_before _ _ _ _ _ settled, Wave.Algebra.Array.getElem?_remove,
    ite_eq_right (by omega), Nat.sub_add_cancel (by omega), here]
  exact ⟨rfl, (ready _ _ _ _ _ _ cov.2).1⟩

#print axioms fresh
#print axioms survivor
#print axioms remaining
#print axioms raw
#print axioms records
#print axioms ready
#print axioms resume_before
#print axioms through

end Wave.StepWave.Integrated.Changing.Move
