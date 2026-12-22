import Wave.Schema.Lifecycle.Array.Laws
import Checks.Recurrence.Fragments.Inject.Laws

namespace Checks.Recurrence.Inject.RowMove

open Wave.Algebra Wave.Schema Wave.Recurrence

variable {N : Type} [DecidableEq N] (g : Inject.Schema N)

-- All subscriptions are within the row. The same schema and active
-- declarations continue at the new index. The old row is settled.
-- Compare carrying the observations with the row to reading them
-- from a different settled row formerly at the destination.
theorem survivor (rows : Wave.Algebra.Array (Value N)) (j : Fin rows.length)
    (s : Inject.State N) (here : rows.items[j.val]? = some (some (.object s.core.fields)))
    (fixed : Inject.step g s = s) :
    let load := fun (a : Wave.Algebra.Array (Value N)) (k : Nat) (prior : Inject.State N) =>
      {prior with core := {prior.core with fields := Value.fields a.items[k]?.join}}
    let check := fun a k =>
      let kept := load a k s
      kept = s ∧ Inject.step g kept = kept ∧ Inject.writes g kept = Object.empty ∧
      ∀ other, Inject.step g other = other →
        let byIndex := load a k other
        (Inject.fires g byIndex = true ↔ Inject.reading g other ≠ Inject.reading g s) ∧
        (Inject.step g byIndex = byIndex ↔
          Derived.watch g.derived s.core.fields = Derived.watch g.derived other.core.fields ∧
          Inject.reading g other = Inject.reading g s)
    (∀ i x, i ≤ j.val → check (rows.insert i x) (j.val + 1)) ∧
    (∀ i, i < j.val → check (rows.remove i) (j.val - 1)) := by
  intro load check
  have moved (a : Wave.Algebra.Array (Value N)) (k : Nat)
      (same : a.items[k]? = rows.items[j.val]?) : check a k := by
    have fields (p : Inject.State N) : (load a k p).core.fields = s.core.fields := by
      change Value.fields a.items[k]?.join = _
      rw [same, here]
      rfl
    have kept : load a k s = s :=
      congrArg (fun f => {s with core := {s.core with fields := f}}) (fields s)
    unfold check
    dsimp only
    rw [kept]
    refine ⟨rfl, fixed, Inject.skip_unchanged g s ((Inject.fixed_iff g s).mp fixed).2, ?_⟩
    intro other settled
    obtain ⟨stable, previous⟩ := (Inject.fixed_iff g other).mp settled
    have read : Inject.reading g (load a k other) = Inject.reading g s := by
      unfold Inject.reading Inject.rootValue
      rw [fields]
    rw [Inject.fires_after_edit_iff g other (load a k other) settled rfl, read, Inject.fixed_iff,
      Derived.fixed_iff, fields, read]
    change _ ∧ ((_ = other.core.last ∧ other.previous = _) ↔ _)
    rw [← (Derived.fixed_iff _ _).mp stable, previous, Option.some.injEq]
    exact ⟨Iff.rfl, Iff.rfl⟩
  constructor
  · intro i x h
    apply moved
    rw [Wave.Algebra.Array.getElem?_insert _ _ _ _ (by omega),
      ite_eq_right (by omega), ite_eq_right (by omega)]
    rfl
  · intro i h
    apply moved
    rw [Lifecycle.move_after_remove _ _ _ (by omega), Nat.sub_add_cancel (by omega)]

#print axioms survivor

end Checks.Recurrence.Inject.RowMove
