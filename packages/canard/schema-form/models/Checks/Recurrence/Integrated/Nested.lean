import Checks.Recurrence.Integrated.Impact
import Wave.Algebra.Value.Path.Ordered

open Checks.Recurrence

namespace Wave.StepWave.Integrated.Nested

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Controls
open Wave.Algebra.Value.Path.Ordered

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C) (s : Memory N X I J C)
    (base : Fields N) (k : String)

-- Everything except one subtree is held identical. The reference
-- completion suffices, even if the alternative would change the branch.
theorem single (x y : Option (Value N)) :
    finish g s (base.write k x) = finish g s (base.write k y) ↔
      (receives g s (finish g s (base.write k x)).shape k → x = y) := by
  rw [finish_iff]
  constructor
  · intro all hit
    simpa using all k hit
  · intro eq j hit
    by_cases same : j = k
    · subst j
      rw [eq hit]
    · simp [Object.read_write_at, same]

-- Parent and child payloads are from the same snapshot. A schema
-- authorization check precedes this comparison of relative order.
theorem overlap (p q : List Step) (parent child : Option (Value N)) :
    let root := base.read k
    let a := write (write root (p ++ q) child) p parent
    let b := write (write root p parent) (p ++ q) child
    finish g s (base.write k a) = finish g s (base.write k b) ↔
      (receives g s (finish g s (base.write k (write root p parent))).shape k →
        read? root p = none ∨ write parent q child = parent) := by
  intro root a b
  rw [single]
  unfold a b
  rw [commute_iff, parent_last]

theorem ordered (p : List Step) (parent : Option (Value N))
    (earlier later : List (List Step × Option (Value N))) :
    let put := fun tree (r : List Step × Option (Value N)) => write tree (p ++ r.1) r.2
    let below := fun tree (r : List Step × Option (Value N)) => write tree r.1 r.2
    finish g s (base.write k ((earlier ++ ([], parent) :: later).foldl put (base.read k))) =
      finish g s (base.write k (write (base.read k) p (later.foldl below parent))) := by
  exact congrArg (fun v => finish g s (base.write k v))
    (last_parent (base.read k) p parent earlier later)

-- Restoring a child by a path write succeeds precisely when its
-- path has array positions in the new parent. Object keys may be new.
theorem restore_iff (tree : Option (Value N)) (p : List Step) (v : Value N) :
    read? (write tree p (some v)) p = some (some v) ↔ read? tree p ≠ none := by
  rw [write, read?_modify]
  cases read? tree p <;> simp

-- A whole-parent protection makes every descendant request redundant
-- at this boundary. This says nothing about an unprotected sibling.
theorem held (on : active g s.shape k = true) (marked : s.held k = true)
    (v : Value N) (raw : s.raw.read k = some v) (p : List Step) (child : Option (Value N)) :
    finish g s (base.write k (write (base.read k) p child)) = finish g s base := by
  have same := (single g s base k (write (base.read k) p child) (base.read k)).mpr
    (by simp [receives, on, marked, raw])
  simpa using same

-- The inner lifecycle has produced two possible stored objects.
-- A surrounding object transmits their difference if it receives
-- the proposal. No inner observation is reconstructed from the raw.
theorem parent (x y : Fields N) :
    let embed := fun obj => base.write k (some (.object obj))
    finish g s (embed x) = finish g s (embed y) ↔
      (receives g s (finish g s (embed x)).shape k → x = y) := by
  intro embed
  unfold embed
  rw [single]
  simp

-- Below a continuing unprotected parent, the inner protection
-- decides the outcome of a child overwrite at arbitrary depth.
theorem two_levels (inner : Fields N) (marks : String → Bool) (j : String)
    (a b : Option (Value N)) :
    let child := fun x => AfterWrite.restore inner marks (inner.write j x)
    let result := fun x => finish g s (base.write k (some (.object (child x))))
    result a = result b ↔ (receives g s (result a).shape k →
      (marks j = false ∨ inner.read j = none) → a = b) := by
  intro child result
  unfold result
  rw [single]
  simp only [Option.some.injEq, Value.object.injEq]
  apply imp_congr_right
  intro _
  constructor
  · intro eq free
    have h := congrArg (fun o => o.read j) eq
    simp only [child, AfterWrite.Mask.read, Object.read_write] at h
    rcases free with f | f <;> simpa [f] using h
  · intro eq
    apply Object.ext
    intro i
    simp only [child, AfterWrite.Mask.read, Object.read_write_at]
    by_cases atKey : i = j
    · subst i
      by_cases free : marks j = false ∨ inner.read j = none
      · rw [eq free]
      simp only [not_or, Bool.not_eq_false] at free
      obtain ⟨v, hv⟩ := Option.ne_none_iff_exists'.mp free.2
      simp [free.1, hv]
    · simp [atKey]

#print axioms parent
#print axioms two_levels
#print axioms single
#print axioms overlap
#print axioms ordered
#print axioms restore_iff
#print axioms held

end Wave.StepWave.Integrated.Nested
