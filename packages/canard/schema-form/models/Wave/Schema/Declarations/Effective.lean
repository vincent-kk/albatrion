import Wave.Schema.Declarations
import Wave.Schema.Lifecycle.Laws

namespace Wave.Schema.Declarations

open Wave.Algebra Wave.Schema

variable {D N A : Type} (base : Interpretation N) (allows : D → Value.Kind → Bool)
  (offer : D → Option A) (ds : List D)

-- Scope: simultaneously applicable constraints on the six stored kinds.
-- The conversion functions are fixed. This is not a validator.
def joint : Interpretation N :=
  {base with allows := fun k => ds.all fun d => allows d k}

-- Resolve one form keyword alongside the constraints. Instantiating A
-- with an option distinguishes an explicit cancellation from omission.
theorem one_pass (k : Value.Kind) :
    ds.foldl (fun acc d => (acc.1 && allows d k, offer d <|> acc.2)) (true, none) =
      ((joint base allows ds).allows k, (ds.filterMap offer).getLast?) := by
  have aux (b : Bool) (prev : Option A) :
      ds.foldl (fun acc d => (acc.1 && allows d k, offer d <|> acc.2)) (b, prev) =
        (b && ds.all (fun d => allows d k),
          ds.foldl (fun acc d => offer d <|> acc) prev) := by
    induction ds generalizing b prev with
    | nil => simp
    | cons d ds ih => simp only [List.foldl_cons, ih, List.all_cons, Bool.and_assoc]
  rw [aux, scan]
  simp [joint]

theorem perm {other : List D} (h : ds.Perm other) :
    joint base allows ds = joint base allows other := by
  have same : (fun k => ds.all fun d => allows d k) =
      (fun k => other.all fun d => allows d k) := by
    funext k
    apply Bool.eq_iff_iff.mpr
    simp [List.all_eq_true, h.mem_iff]
  unfold joint
  rw [same]

theorem accepts (v : Value N) :
    Field.read (joint base allows ds) (some v) = some v ↔
      ∀ d ∈ ds, allows d v.kind = true := by
  rw [Field.read, Option.bind_some, Interpretation.apply_self_iff]
  exact List.all_eq_true

theorem empty_iff :
    (∀ raw, Field.read (joint base allows ds) raw = none) ↔
      ∀ v : Value N, ¬ ∀ d ∈ ds, allows d v.kind = true := by
  constructor
  · intro h v all
    have := (accepts base allows ds v).mpr all
    rw [h] at this
    contradiction
  intro missing raw
  cases h : Field.read (joint base allows ds) raw with
  | none => rfl
  | some v => exact False.elim (missing v (List.all_eq_true.mp (Field.read_allowed _ _ h)))

#print axioms one_pass
#print axioms perm
#print axioms accepts
#print axioms empty_iff

end Wave.Schema.Declarations
