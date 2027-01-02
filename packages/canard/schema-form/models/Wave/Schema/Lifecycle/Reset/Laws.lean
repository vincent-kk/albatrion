import Wave.Schema.Lifecycle.Reset.Basic

namespace Wave.Schema.Lifecycle.Form

open Wave.Algebra

variable {N S : Type} (build : Option (Value N) → S)
  (s : Form N S) (raw : Option (Value N)) (op : S → S)

theorem reset_change : reset build (s.change op) = reset build s := rfl

theorem reset_idempotent : reset build (reset build s) = reset build s := rfl

theorem reset_after_changes (ops : List (S → S)) :
    reset build (ops.foldl change (beginWith build raw)) = beginWith build raw := by
  have preserve (xs : List (S → S)) (f : Form N S) : (xs.foldl change f).initial = f.initial := by
    induction xs generalizing f with
    | nil => rfl
    | cons _ _ ih => exact ih _
  unfold reset
  rw [preserve]
  rfl

/-- Even states reached by one common edit can have distinct reset results. -/
theorem current_insufficient {x y : Option (Value N)} (different : build x ≠ build y)
    (common : S) :
    ¬ ∃ restore : S → S, ∀ input,
      let f := (beginWith build input).change (fun _ => common)
      restore f.current = (reset build f).current := by
  rintro ⟨restore, h⟩
  exact different ((h x).symm.trans (h y))

end Wave.Schema.Lifecycle.Form
