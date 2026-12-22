import Checks.Recurrence.AfterWrite.Transition

namespace Checks.Recurrence.AfterWrite

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

-- The original already lives in raw. Only protect keys with an
-- actual original. A proposed deletion at such a key is overridden.
def restore {N : Type} (raw : Fields N) (held : String → Bool) (proposed : Fields N) :=
  proposed.overlay (Object.ofRead (fun k => if held k then (raw.read k).map some else none) (by
    obtain ⟨keys, h⟩ := raw.finite
    exact ⟨keys, fun k out => by simp [Object.read, h k out]⟩))

namespace Mask

variable {N : Type} (raw : Fields N) (held : String → Bool)

theorem read (proposed : Fields N) (k : String) :
    (restore raw held proposed).read k =
      if held k then raw.read k <|> proposed.read k else proposed.read k := by
  rw [restore, Object.read_overlay, Object.read_ofRead]
  cases raw.read k <;> cases held k <;> rfl

theorem self : restore raw held raw = raw := by
  apply Object.ext
  intro k
  rw [read]
  cases held k <;> cases raw.read k <;> rfl

-- This also accounts for proposals clearing keys or introducing new keys.
theorem reconstruct (p : Fields N) (d : Inject.Ordered.State N)
    (ready : First.view p d = d) (proposed : Fields N) :
    restore d.core.fields p.has proposed =
      (First.view p {d with core.fields := proposed}).core.fields := by
  apply Object.ext
  intro k
  have atKey := congrArg (fun a => a.core.fields.read k) ready
  rw [First.read_view] at atKey
  rw [read, First.read_view, ← Object.isSome_read]
  cases hp : p.read k with
  | none => rfl
  | some v =>
    rw [hp] at atKey
    rw [← atKey]
    rfl

-- The old pair of a state and a protection map is losslessly
-- represented by the state and the membership function when aligned.
theorem pair_iff (d e : Inject.Ordered.State N) (p q : Fields N)
    (left : First.view p d = d) (right : First.view q e = e) :
    (d = e ∧ p.has = q.has) ↔ (d, p) = (e, q) := by
  constructor
  · rintro ⟨rfl, same⟩
    have equal := reconstruct p d left Object.empty
    rw [same, reconstruct q d right] at equal
    have pq : p = q := by
      apply Object.ext
      intro k
      have eq := congrArg (fun f => f.read k) equal
      rw [First.read_view, First.read_view] at eq
      simpa using eq.symm
    rw [pq]
  · simp
    rintro rfl rfl
    exact ⟨rfl, rfl⟩

#print axioms read
#print axioms self
#print axioms reconstruct
#print axioms pair_iff

end Mask
end Checks.Recurrence.AfterWrite
