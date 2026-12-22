namespace Wave.StepWave.Form.Schema

-- The library sort uses choice in its logical definition. Expose the
-- same stable sort to kernel reduction using structural bounds.
variable {α : Type} (le : α → α → Bool)

private def combine : Nat → List α → List α → List α
  | 0, xs, ys => xs ++ ys
  | _+1, [], ys => ys
  | _+1, xs, [] => xs
  | n+1, x::xs, y::ys =>
    if le x y then x :: combine n xs (y::ys) else y :: combine n (x::xs) ys

private theorem combine_eq (n : Nat) (xs ys : List α) (bound : xs.length + ys.length ≤ n) :
    combine le n xs ys = xs.merge ys le := by
  induction n generalizing xs ys with
  | zero => simp at bound; simp [bound,combine]
  | succ n ih =>
    cases xs <;> cases ys <;> try simp [combine]
    rw [List.merge]
    split <;> simp_all only [List.length_cons] <;> congr 1 <;> apply ih <;> simp <;> omega

private def sort : Nat → List α → List α
  | 0, xs => xs
  | _+1, [] => []
  | _+1, [x] => [x]
  | n+1, xs@(_::_::_) =>
    let mid := (xs.length + 1) / 2
    combine le xs.length (sort n (xs.take mid)) (sort n (xs.drop mid))

private theorem sort_eq (n : Nat) (xs : List α) (bound : xs.length ≤ n) :
    sort le n xs = xs.mergeSort le := by
  induction n generalizing xs with
  | zero => simp at bound; simp [bound,sort]
  | succ n ih =>
    match xs with
    | [] | [_] => simp [sort]
    | x::y::ys =>
      let zs := x::y::ys
      let mid := (zs.length + 1) / 2
      have size : 2 ≤ zs.length := by simp [zs]
      have small : zs.length ≤ n+1 := bound
      have halves := List.mergeSort_append (le := le) (zs.take mid) (zs.drop mid)
        (by simp [mid]; omega) (by simp [mid]; omega)
      rw [List.take_append_drop] at halves
      change combine le zs.length (sort le n (zs.take mid)) (sort le n (zs.drop mid)) =
        zs.mergeSort le
      rw [ih _ (by simp [mid]; omega),ih _ (by simp [mid]; omega),combine_eq,halves]
      simp [mid]; omega

def ranked (xs : List α) (cmp : α → α → Bool) := sort cmp xs.length xs

theorem ranked_eq (xs : List α) : ranked xs le = xs.mergeSort le :=
  sort_eq le _ xs (Nat.le_refl _)

theorem perm_ranked (xs : List α) (cmp : α → α → Bool) :
    (ranked xs cmp).Perm xs := by
  rw [ranked_eq]
  exact List.mergeSort_perm _ _

#print axioms ranked_eq
#print axioms perm_ranked
end Wave.StepWave.Form.Schema
