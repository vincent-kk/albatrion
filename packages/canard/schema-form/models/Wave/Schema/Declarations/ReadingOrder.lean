import Wave.Schema.Declarations.Effective

namespace Wave.Schema.Declarations.ReadingOrder

open Wave.Algebra Wave.Schema

variable {N D : Type} (base : Interpretation N) (allow : D → Value.Kind → Bool)
  (raw : Option (Value N))

-- A proof witness from the conversion order, shared across every
-- choice of allowed kinds. No equality test on stored trees is used.
def candidates : List (Value N) :=
  match raw with
  | none => []
  | some v => v :: ((base.asString v).map Value.string).toList ++ (base.fallback v).toList

theorem length : (candidates base raw).length ≤ 3 := by
  cases raw with
  | none => exact Nat.zero_le _
  | some v => cases h : base.asString v <;> cases g : base.fallback v <;> simp [candidates, h, g]

theorem first (ds : List D) :
    let r := joint base allow ds
    Field.read r raw = (candidates base raw).find? (fun v => r.allows v.kind) := by
  intro r
  cases raw with
  | none => rfl
  | some v =>
    change r.apply v = _
    have text : r.asString v = base.asString v := rfl
    have other : r.fallback v = base.fallback v := rfl
    simp only [Interpretation.apply, Interpretation.infer, candidates, text, other,
      List.cons_append, List.find?_cons]
    cases d : r.allows v.kind with
    | true => simp
    | false =>
      cases a : base.asString v <;> cases f : base.fallback v <;>
        cases b : r.allows .string <;> simp [Value.kind, b, Option.filter] <;> rfl

-- If the old winner is still permitted, changing the winner strictly
-- shortens the prefix rejected by the new predicate.
theorem priority {A : Type} (xs : List A) (p q : A → Bool)
    (keep : ∀ x, xs.find? p = some x → q x = true) :
    xs.findIdx q ≤ xs.findIdx p ∧
    (xs.findIdx q = xs.findIdx p → xs.find? q = xs.find? p) := by
  induction xs with
  | nil => simp
  | cons x xs ih =>
    cases a : p x with
    | true =>
      have b := keep x (by simp [a])
      simp [List.findIdx_cons, a, b]
    | false =>
      cases b : q x with
      | true => simp [List.findIdx_cons, a, b]
      | false =>
        simp [a] at keep
        simpa [List.findIdx_cons, a, b] using ih keep

theorem narrowing (before after : List D)
    (less : ∀ k, (joint base allow after).allows k = true →
      (joint base allow before).allows k = true) :
    Field.read (joint base allow after) raw = Field.read (joint base allow before) raw ↔
      ∀ v, Field.read (joint base allow before) raw = some v →
        (joint base allow after).allows v.kind = true := by
  constructor
  · intro eq v hv
    exact Field.read_allowed _ _ (eq.trans hv)
  rw [first, first]
  generalize candidates base raw = xs
  induction xs with
  | nil => exact fun _ => rfl
  | cons x xs ih =>
    intro ok
    cases p : (joint base allow before).allows x.kind with
    | true =>
      have q := ok x (by simp [p])
      simp [p, q]
    | false =>
      have q := Bool.eq_false_iff.mpr (mt (less x.kind) (by simp [p]))
      simp [p, q] at ok ⊢
      exact ih ok

theorem host (common selected : List D) :
    Field.read (joint base allow (common ++ selected)) raw =
      Field.read (joint base allow common) raw ↔
      ∀ v, Field.read (joint base allow common) raw = some v →
        ∀ d ∈ selected, allow d v.kind = true := by
  rw [narrowing base allow raw common (common ++ selected)
    (by simp [joint]; exact fun _ h _ => h)]
  constructor
  · intro keep v hv d mem
    exact List.all_eq_true.mp (keep v hv) d (List.mem_append_right _ mem)
  · intro keep v hv
    have h := Field.read_allowed _ _ hv
    exact List.all_eq_true.mpr fun d hit =>
      (List.mem_append.mp hit).elim (List.all_eq_true.mp h d) (keep v hv d)

-- The rank is used only in the proof. Missing is ordered after all
-- available candidates, even when more than one has the same kind.
def rank (ds : List D) :=
  (candidates base raw).findIdx (fun v => (joint base allow ds).allows v.kind)

theorem bound (ds : List D) : rank base allow raw ds ≤ 3 :=
  Nat.le_trans (List.findIdx_le_length ..) (length base raw)

theorem progress (before after : List D)
    (keep : ∀ v, Field.read (joint base allow before) raw = some v →
      (joint base allow after).allows v.kind = true) :
    rank base allow raw after ≤ rank base allow raw before ∧
    (rank base allow raw after = rank base allow raw before →
      Field.read (joint base allow after) raw = Field.read (joint base allow before) raw) := by
  rw [first] at keep
  rw [first, first]
  exact priority _ _ _ keep

#print axioms progress
#print axioms bound
#print axioms host
#print axioms narrowing
#print axioms length
#print axioms first
#print axioms priority

end Wave.Schema.Declarations.ReadingOrder
