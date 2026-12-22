import Checks.Schema.Graph.Selection

namespace Wave.Schema.Declarations

open Wave.Schema.Graph

variable {D I : Type} (guard : D → Bool) (offer : D → Option I) (ds : List D)

-- Evaluating the guard first or ignoring a disabled contribution in
-- the original order gives the same winner, including an empty list.
theorem guarded_scan :
    ((ds.filter guard).filterMap offer).getLast? =
      ds.foldl (fun acc d => if guard d then offer d <|> acc else acc) none := by
  have fold (xs : List D) (acc : Option I) :
      (xs.filter guard).foldl (fun a d => offer d <|> a) acc =
        xs.foldl (fun a d => if guard d then offer d <|> a else a) acc := by
    induction xs generalizing acc with
    | nil => rfl
    | cons d xs ih =>
      cases h : guard d <;> simp only [List.filter_cons, h, Bool.false_eq_true,
        ite_false, ite_true, List.foldl_cons, ih]
  rw [← fold, scan]
  simp

theorem guarded_last (i : I) :
    ((ds.filter guard).filterMap offer).getLast? = some i ↔
      ∃ xs d ys, ds = xs ++ d :: ys ∧ guard d = true ∧ offer d = some i ∧
        ∀ e ∈ ys, guard e = true → offer e = none := by
  let keep := fun d => if guard d then offer d else none
  have eq : (ds.filter guard).filterMap offer = ds.filterMap keep := by
    induction ds with
    | nil => rfl
    | cons d ds ih =>
      cases h : guard d <;> simp [List.filterMap_cons, h, keep] at ih ⊢ <;> rw [ih]
  rw [eq, last_iff]
  have won (d : D) : keep d = some i ↔ guard d = true ∧ offer d = some i := by
    cases h : guard d <;> simp [keep, h]
  have skip (d : D) : keep d = none ↔ (guard d = true → offer d = none) := by
    cases h : guard d <;> simp [keep, h]
  simp only [won, skip, and_assoc]

-- The owner and the local gate both have to apply. Their order cannot
-- move one declaration past another or affect a tie between two sites.
theorem nested (owner : D → Bool) :
    (ds.filter owner).filter guard = ds.filter (fun d => owner d && guard d) := by
  rw [List.filter_filter]
  simp [Bool.and_comm]

#print axioms guarded_scan
#print axioms guarded_last
#print axioms nested

end Wave.Schema.Declarations
