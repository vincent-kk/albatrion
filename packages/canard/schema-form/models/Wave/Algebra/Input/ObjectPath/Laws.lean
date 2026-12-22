import Wave.Algebra.Input.ObjectPath.Basic
import Wave.Algebra.Input.Laws
import Wave.Algebra.Value.ObjectPath.Laws

namespace Wave.Algebra.Input

open Value.ObjectPath

variable {Number : Type} (base : Option (Value Number)) (path : List String) (p : Input Number)

/-- Merging a nested input merges at the target and writes that result back. -/
theorem merge_nest :
    (nest path p).merge base = write base path (p.merge (read base path)) := by
  induction path generalizing base with
  | nil => rfl
  | cons k rest ih =>
    rw [nest, merge_single, ih, write, Value.ObjectPath.read]

theorem overwrite_nest :
    (nest path p).overwrite = write none path p.overwrite := by
  rw [overwrite, merge_nest, read_none, overwrite]

theorem merge_nest_eq_write_iff :
    (nest path p).merge base = write base path p.overwrite ↔
      p.merge (read base path) = p.overwrite := by
  rw [merge_nest]
  constructor
  · intro eq
    have h := congrArg (fun s => read s path) eq
    simpa only [read_write] using h
  · exact congrArg (write base path)

theorem merge_nest_undefined :
    (nest path .undefined).merge base = write base path none :=
  merge_nest base path .undefined

/-- Inputs below distinct siblings may themselves contain arbitrary nested changes. -/
theorem merge_nest_comm (pre left right : List String) (q : Input Number)
    {i j : String} (h : j ≠ i) :
    (nest (pre ++ j :: right) q).merge ((nest (pre ++ i :: left) p).merge base) =
      (nest (pre ++ i :: left) p).merge ((nest (pre ++ j :: right) q).merge base) := by
  simp only [merge_nest, read_write_of_ne _ _ _ _ _ h, read_write_of_ne _ _ _ _ _ (Ne.symm h)]
  exact write_comm _ _ _ _ _ _ h

end Wave.Algebra.Input
