namespace Wave.Algebra

/-- A finite domain depends only on the keys, even for recursive values. -/
structure Object.Domain (K : Type u) where
  has : K → Bool
  finite : ∃ keys : List K, ∀ k, k ∉ keys → has k = false

/-- One value per present key. -/
structure Object (K : Type u) (X : Type v) extends Object.Domain K where
  value : ∀ k, has k = true → X

namespace Object

variable {K : Type u} {X : Type v}

/-- The object with no bindings. -/
def empty : Object K X where
  has _ := false
  finite := ⟨[], fun _ _ => rfl⟩
  value _ h := nomatch h

/-- Return none for a missing key and some x for every stored x. -/
def read (o : Object K X) (k : K) : Option X :=
  if h : o.has k then some (o.value k h) else none

/-- Build bindings from a reading with finite support. -/
def ofRead (f : K → Option X)
    (finite : ∃ keys : List K, ∀ k, k ∉ keys → (f k).isSome = false) : Object K X where
  has k := (f k).isSome
  finite := finite
  value k h := (f k).get h

/-- Replace the binding at one key. Writing none removes the binding. -/
def write [DecidableEq K] (o : Object K X) (k : K) (x : Option X) : Object K X :=
  ofRead (fun j => if j = k then x else o.read j) (by
    obtain ⟨keys, bound⟩ := o.finite
    refine ⟨k :: keys, fun j outside => ?_⟩
    simp only [List.mem_cons, not_or] at outside
    simp [outside.1, read, bound j outside.2])

/-- Apply the new readings at exactly the named keys. A named none clears a key. -/
def overlay (o : Object K X) (changes : Object K (Option X)) : Object K X :=
  ofRead (fun k => (changes.read k).getD (o.read k)) (by
    obtain ⟨left, hl⟩ := o.finite
    obtain ⟨right, hr⟩ := changes.finite
    refine ⟨left ++ right, fun k outside => ?_⟩
    simp only [List.mem_append, not_or] at outside
    simp [read, hl k outside.1, hr k outside.2])

end Object
end Wave.Algebra
