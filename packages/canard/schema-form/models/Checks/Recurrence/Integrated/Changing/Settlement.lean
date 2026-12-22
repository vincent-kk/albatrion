import Checks.Recurrence.Integrated.Changing.Basic

namespace Wave.StepWave.Integrated.Changing

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Settlement

variable {N X I J : Type} {C : Channel N} (g : X → Plan N X I J C) (s : Memory N X I J C)

-- The first structural evaluation sees the initial candidates. Only
-- the selected frame supplies defaults, even at newly added positions.
def start (first : Plan N X I J C) (input : Fields N) :=
  let y := (initial first input).shape
  external (g y) (fun _ => false) input input y (fun _ => none) (fun _ => none)

-- Past observations need only a finite cover. It can come from the
-- stored records themselves. There is no state for an active list.
def covered (ks : List String) : Prop :=
  (∀ k, active (g s.shape) s.shape k = false → s.held k = false) ∧
  (∀ k, k ∉ ks → s.lastF k = none ∧ s.lastH k = none)

theorem start_covered (first : Plan N X I J C) (input : Fields N) :
    covered g (start g first input) [] := by
  let y := (initial first input).shape
  refine ⟨?_, fun _ _ => ⟨rfl, rfl⟩⟩
  intro k offKey
  change (!false && (read (g y) y (start g first input).raw k).isSome) = false
  change active (g y) y k = false at offKey
  rw [off _ _ _ _ offKey]
  rfl

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem next_covered : covered g (step g s) (g s.shape).keys := by
  let y := (wave (g s.shape) s).shape
  constructor
  · intro k offKey
    apply support (scope g s.shape y) s (proposal (g s.shape) s) k
    change active (scope g s.shape y) y k = false
    rw [right]
    exact offKey
  · intro k out
    change seenF (scope g s.shape y) s k = none ∧ seenH (scope g s.shape y) s k = none
    rw [priorF, priorH]
    exact outside _ _ _ out

def trace : Nat → Memory N X I J C
  | 0 => s
  | i+1 => step g (trace i)

-- The observation comparison survives changes of domain. At an
-- equal pair the old and new frames are necessarily identical.
theorem next_fixed (eq : observation (g (step g s).shape) (step g s) =
    observation (g s.shape) s) : step g (step g s) = step g s := by
  have shape : (step g s).shape = s.shape := congrArg Prod.fst eq
  have sameStep : step g s = wave (g s.shape) s := same _ _ _ shape
  rw [fixed, shape, sameStep]
  rw [shape, sameStep] at eq
  exact Integrated.next_fixed _ _ eq

theorem settlement :
    Settles (trace g s) ↔
      Settles (fun i => observation (g (trace g s i).shape) (trace g s i)) := by
  constructor
  · rintro ⟨i, eq⟩
    exact ⟨i, congrArg (fun t : Memory N X I J C => observation (g t.shape) t) eq⟩
  · rintro ⟨i, eq⟩
    exact ⟨i+1, next_fixed _ _ eq⟩

theorem divergence :
    Diverges (trace g s) ↔
      Diverges (fun i => observation (g (trace g s i).shape) (trace g s i)) := by
  rw [diverges_iff, diverges_iff, settlement]

theorem test (ks : List String) (ok : covered g s ks)
    (eq : Bool) (verified : eq = true ↔
      (g s.shape).resolve (read (g s.shape) s.shape s.raw) = s.shape) :
    (eq && ((g s.shape).keys ++ ks).all fun k =>
      decide (seenF (g s.shape) s k = s.lastF k ∧ seenH (g s.shape) s k = s.lastH k))
      = true ↔ step g s = s := by
  rw [fixed]
  apply fixed_on _ _ _ (fun _ h => List.mem_append_left _ h) ok.1 _ _ verified
  exact fun k out => ok.2 k (fun h => out (List.mem_append_right _ h))

-- A successful observation comparison cannot forget a declaration
-- that vanished from the current keys after the last wave.
theorem vanished (k : String) (out : k ∉ (g s.shape).keys)
    (prior : s.lastF k ≠ none ∨ s.lastH k ≠ none) : step g s ≠ s := by
  intro eq
  have update := (fixed g s).mp eq
  obtain ⟨f, h⟩ := outside _ s k out
  rw [← show seenF (g s.shape) s = s.lastF from congrArg Memory.lastF update,
      ← show seenH (g s.shape) s = s.lastH from congrArg Memory.lastH update, f, h] at prior
  simp at prior

#print axioms test
#print axioms vanished
#print axioms start_covered
#print axioms next_covered
#print axioms next_fixed
#print axioms settlement
#print axioms divergence

end Wave.StepWave.Integrated.Changing
