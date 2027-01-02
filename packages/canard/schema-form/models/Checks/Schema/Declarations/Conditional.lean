import Checks.Schema.Declarations.Guards

namespace Wave.Schema.Declarations.Conditional

-- A finite declaration fragment at one occurrence. The test C is
-- already scoped to its host. An omitted arm contributes no sites.
inductive Part (C D : Type) where
  | sites (ds : List D)
  | both (left right : Part C D)
  | choose (condition : C) (yes no : Part C D)

variable {C D I : Type} (sample : C → Bool)

def select : Part C D → List D
  | .sites ds => ds
  | .both a b => select a ++ select b
  | .choose c a b => if sample c then select a else select b

-- This is a proof representation for finite fragments, not an eager
-- expansion of a recursive schema. Only the containing tests are copied.
def routes : Part C D → List (List (C × Bool) × D)
  | .sites ds => ds.map fun d => ([], d)
  | .both a b => routes a ++ routes b
  | .choose c a b =>
    (routes a).map (fun x => ((c, true) :: x.1, x.2)) ++
    (routes b).map (fun x => ((c, false) :: x.1, x.2))

def admitted (x : List (C × Bool) × D) :=
  x.1.all fun p => sample p.1 == p.2

theorem flatten (part : Part C D) :
    ((routes part).filter (admitted sample)).map Prod.snd = select sample part := by
  have branch (xs : List (List (C × Bool) × D)) (c : C) (want : Bool) :
      (((xs.map (fun x => ((c, want) :: x.1, x.2))).filter (admitted sample)).map Prod.snd) =
        if sample c = want then (xs.filter (admitted sample)).map Prod.snd else [] := by
    rw [List.filter_map, List.map_map]
    cases h : sample c <;> cases want <;>
      simp [Function.comp_def, admitted, h, show (fun x : List (C × Bool) × D =>
        x.1.all fun p => sample p.1 == p.2) = admitted sample from rfl]
  induction part with
  | sites ds => simp [routes, select, List.filter_map, admitted, Function.comp_def]
  | both a b ha hb => simp [select, routes, List.filter_append, ha, hb]
  | choose c a b ha hb =>
    rw [routes, List.filter_append, List.map_append, branch, branch, ha, hb, select]
    cases sample c <;> simp

-- A common ordering of sites serves every keyword. The last supplying
-- site, not the last enabled fragment, decides the result.
theorem resolution (part : Part C D) (offer : D → Option I) :
    ((select sample part).filterMap offer).getLast? =
      (routes part).foldl (fun acc x =>
        if admitted sample x then offer x.2 <|> acc else acc) none := by
  rw [← flatten, List.filterMap_map]
  exact guarded_scan (admitted sample) (offer ∘ Prod.snd) _

-- A change to an unvisited test is harmless. This predicate describes
-- a derivation, not an additional subscription history in a form.
def inspected : Part C D → List C
  | .sites _ => []
  | .both a b => inspected a ++ inspected b
  | .choose c a b => c :: (if sample c then inspected a else inspected b)

theorem local_tests (other : C → Bool) (part : Part C D)
    (same : ∀ c ∈ inspected sample part, sample c = other c) :
    select sample part = select other part := by
  induction part with
  | sites => rfl
  | both a b ha hb =>
    rw [select, select, ha (fun c mem => same c (List.mem_append.mpr (.inl mem))),
      hb (fun c mem => same c (List.mem_append.mpr (.inr mem)))]
  | choose c a b ha hb =>
    have eq := same c (by simp [inspected])
    rw [select, select, ← eq]
    cases h : sample c with
    | true => exact ha fun d mem => same d (by simp [inspected, h, mem])
    | false => exact hb fun d mem => same d (by simp [inspected, h, mem])

#print axioms flatten
#print axioms resolution
#print axioms local_tests

end Wave.Schema.Declarations.Conditional
