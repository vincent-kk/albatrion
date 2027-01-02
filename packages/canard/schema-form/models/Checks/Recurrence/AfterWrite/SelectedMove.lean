import Checks.Recurrence.AfterWrite.SelectedStructure
import Wave.Algebra.Array.Methods.Laws

namespace Checks.Recurrence.AfterWrite.Selected

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

-- An observation carries a declaration and its readings, or is
-- absent. A change of declaration cannot be hidden by equal readings.
theorem same_record {D A : Type} (old : Option (D × A)) (now : Option D) (args : D → A) :
    old = now.map (fun d => (d, args d)) ↔
      old.map Prod.fst = now ∧ ∀ d, now = some d → old.map Prod.snd = some (args d) := by
  cases old with
  | none => cases now <;> simp
  | some pair =>
    obtain ⟨d, a⟩ := pair
    cases now <;> simp

-- Move observations with the surviving row. Candidate positions
-- inside a row remain fixed. At the destination the rule, activity,
-- selection and resulting typed readings are allowed to change.
variable {N I J R : Type} [DecidableEq N] [DecidableEq I] [DecidableEq J]
  (rows : Wave.Algebra.Array R) (j : Fin rows.length) (r : R)
  (here : rows.items[j.val]? = some (some r))
  (previousF : R → String → Option (I × List (Option N)))
  (previousH : R → String → Option (J × Option N))
include here

theorem survivor (keys : List String) :
    let test := fun (after : Wave.Algebra.Array R) (index : Nat) =>
      ∀ (rule : String → Interpretation N) (live : String → Bool) (raw : Fields N)
        (formula : String → Option I) (expr : String → I → Formula N)
        (handler : String → Option J)
        (body : String → J → Option N → Inject.RootValue N → Inject.Ordered.Batch N)
        (check : Fields N → Prop),
      let read := fun k => observedNumber (rule k) (live k) (raw.read k)
      let lastF := fun k => after.items[index]?.join.bind fun row => previousF row k
      let lastH := fun k => after.items[index]?.join.bind fun row => previousH row k
      let seenF := fun k => (formula k).map fun i => (i, (expr k i).readings read)
      let seenH := fun k => (handler k).map fun i => (i, read k)
      let fields := propose rule live raw keys formula expr handler body lastF lastH
      (check fields ∧ keys.map seenF = keys.map lastF ∧ keys.map seenH = keys.map lastH) ↔
        check raw ∧
        (∀ k ∈ keys, (previousF r k).map Prod.fst = formula k ∧
          ∀ i, formula k = some i → (previousF r k).map Prod.snd = some ((expr k i).readings read)) ∧
        (∀ k ∈ keys, (previousH r k).map Prod.fst = handler k ∧
          ∀ i, handler k = some i → (previousH r k).map Prod.snd = some (read k))
    (∀ i x, i ≤ j.val → test (rows.insert i x) (j.val+1)) ∧
    (∀ i, i < j.val → test (rows.remove i) (j.val-1)) := by
  intro test
  have arrived (a : Wave.Algebra.Array R) (index : Nat)
      (moved : a.items[index]? = rows.items[j.val]?) : test a index := by
    intro rule live raw formula expr handler body check read lastF lastH seenF seenH fields
    refine Iff.trans (reduce rule live raw keys formula expr handler body lastF lastH check) ?_
    have f : lastF = previousF r := by unfold lastF; rw [moved, here]; rfl
    have h : lastH = previousH r := by unfold lastH; rw [moved, here]; rfl
    rw [f, h]
    simp only [same_record, read]
  constructor
  · intro i x limit
    apply arrived
    rw [Wave.Algebra.Array.getElem?_insert _ _ _ _ (by omega),
      ite_eq_right (by omega), ite_eq_right (by omega)]
    rfl
  · intro i limit
    apply arrived
    rw [Wave.Algebra.Array.getElem?_remove, ite_eq_right (by omega), Nat.sub_add_cancel (by omega)]

#print axioms same_record
#print axioms survivor

end Checks.Recurrence.AfterWrite.Selected
