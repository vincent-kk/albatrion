import Checks.Recurrence.AfterWrite.Selected
import Checks.Recurrence.Replacement

namespace Checks.Recurrence.AfterWrite.Information

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

-- An observation includes the selected declaration. None means
-- there was no selection. Missing arguments live inside A.
variable {A N B : Type} [DecidableEq A] (p q : Option A)

-- For a particular form only the tests that can actually recur count.
-- This is an equivalence of decisions, not of final written values.
theorem inject_iff (possible : A → Prop) :
    (∀ a, possible a → decide (p ≠ some a) = decide (q ≠ some a)) ↔
      ∀ a, possible a → (p = some a ↔ q = some a) := by
  simp

theorem derived_iff (eval : A → Option N) (possible : A → Option (Value N) → Prop) :
    (∀ a t, possible a t → answer eval p a t = answer eval q a t) ↔
    ∀ a t, possible a t →
      ((p = some a ∨ (p = none ∧ t ≠ none)) ↔ (q = some a ∨ (q = none ∧ t ≠ none))) := by
  have skip (r : Option A) (a : A) (t : Option (Value N)) :
      answer eval r a t = if r = some a ∨ (r = none ∧ t ≠ none) then none else some (eval a) := by
    cases r <;> cases t <;> simp [answer]
  simp only [skip]
  constructor
  · intro same a t hit
    specialize same a t hit
    split at same <;> rename_i h <;> split at same <;> rename_i g <;>
      first | contradiction | exact iff_of_true h g | exact iff_of_false h g
  · intro same a t hit
    simp only [same a t hit]

-- It is enough to be able to test both recorded cases again.
-- For a formula the target need only be empty at those tests.
omit [DecidableEq A] in
theorem distinguish (possible : A → Prop)
    (hp : ∀ a, p = some a → possible a) (hq : ∀ a, q = some a → possible a) :
    (∀ a, possible a → (p = some a ↔ q = some a)) ↔ p = q := by
  constructor
  · intro same
    cases ep : p with
    | some a => exact ((same a (hp a ep)).mp ep).symm
    | none =>
      cases eq : q with
      | none => rfl
      | some a => exact ep.symm.trans ((same a (hq a eq)).mpr eq)
  · rintro rfl
    simp

theorem all_probes (eval : A → Option N) :
    ((∀ a, answer eval p a none = answer eval q a none) ↔ p = q) ∧
    ((∀ a, decide (p ≠ some a) = decide (q ≠ some a)) ↔ p = q) := by
  have test := distinguish p q (fun _ => True) (by simp) (by simp)
  have f := derived_iff p q eval (fun _ t => t = none)
  have h := inject_iff p q (fun _ => True)
  simp at f test
  simp only [forall_const] at h
  exact ⟨f.trans test, h.trans test⟩

-- If the future can probe every record, a representation preserving
-- the decision must distinguish every pair of different histories.
theorem encoding (save : Option A → B) (fire : B → A → Bool)
    (correct : ∀ old a, fire (save old) a = decide (old ≠ some a)) :
    ∀ x y, save x = save y → x = y := by
  intro x y same
  apply (all_probes x y (fun _ => (none : Option Nat))).2.mp
  intro a
  rw [← correct, ← correct, same]

theorem formula_encoding (eval : A → Option N) (save : Option A → B)
    (ask : B → A → Option (Option N))
    (correct : ∀ old a, ask (save old) a = answer eval old a none) :
    ∀ x y, save x = save y → x = y := by
  intro x y same
  apply (all_probes x y eval).1.mp
  intro a
  rw [← correct, ← correct, same]

-- Minimality of protection membership for arbitrary proposals,
-- modulo keys without an original. A deletion is already a witness.
theorem mask_iff (raw : Fields N) (left right : String → Bool) :
    let select := fun (mask : String → Bool) => Branch.bindings raw (fun k v => if mask k then some v else none)
    (∀ s, First.view (select left) s = First.view (select right) s) ↔
      ∀ k, raw.has k = true → left k = right k := by
  intro select
  constructor
  · intro same k present
    have eq := congrArg (fun s => s.core.fields.read k)
      (same ⟨⟨Object.empty, Object.empty⟩, []⟩)
    simp only [First.read_view, select, Branch.read_bindings] at eq
    have visible : raw.read k = some (raw.value k present) := by simp [Object.read, present]
    rw [visible, Object.read_empty] at eq
    cases a : left k <;> cases b : right k <;> simp [a, b] at eq ⊢
  · intro agree s
    have eq : select left = select right := by
      apply Object.ext
      intro k
      simp only [select, Branch.read_bindings]
      cases h : raw.has k with
      | false => simp [Object.read, h]
      | true => simp [agree k h]
    rw [eq]

#print axioms inject_iff
#print axioms derived_iff
#print axioms distinguish
#print axioms all_probes
#print axioms formula_encoding
#print axioms encoding
#print axioms mask_iff

end Checks.Recurrence.AfterWrite.Information
