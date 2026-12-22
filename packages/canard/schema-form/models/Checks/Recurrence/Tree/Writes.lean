import Wave.StepWave.Tree.Writes

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Algebra.Value.Path

variable {N : Type} (old : Raw N)

-- Only a mark for a present original can restore a whole subtree.
def restore (held : List Addr) (proposed : Raw N) : Raw N :=
  held.foldl (fun tree p => match (read? old p).join with
    | none => tree
    | some v => write tree p (some v)) proposed

theorem restore_self (held : List Addr) : restore old held old = old := by
  induction held with
  | nil => rfl
  | cons p ps ih =>
    rw [restore, List.foldl_cons]
    cases e : read? old p with
    | none => exact ih
    | some x =>
      cases x with
      | none => exact ih
      | some v =>
        have same : write old p (some v) = old :=
          modify_present old p (fun _ => some v) e rfl
        change restore old ps (write old p (some v)) = old
        rw [same, ih]

-- For an existing location, restoring the entire ancestor makes
-- an arbitrary list of strict descendants observationally inert.
theorem whole (p : Addr) (v : Value N) (atParent : read? old p = some (some v))
    (ws : List (Change N)) :
    restore old [p] (applyAll old (ws.map fun w => (p ++ w.1, w.2))) = old := by
  have erase (xs : List (Change N)) (tree : Raw N) :
      write (applyAll tree (xs.map fun w => (p ++ w.1, w.2))) p (some v) =
      write tree p (some v) := by
    induction xs generalizing tree with
    | nil => rfl
    | cons w ws ih =>
      rw [List.map_cons]
      change write (applyAll (write tree (p ++ w.1) w.2) _) p (some v) = _
      rw [ih, Wave.Algebra.Value.Path.Ordered.parent_last]
  simp only [restore, List.foldl_cons, List.foldl_nil, atParent, Option.join_some, erase]
  exact modify_present old p (fun _ => some v) atParent rfl

#print axioms restore_self
#print axioms whole

end Wave.StepWave.Tree
