import Wave.StepWave.Form.Structure.Graph

namespace Wave.StepWave.Form.Schema

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Graph
open Wave.StepWave.Tree (Addr Raw)

variable {N D : Type} (g : Schema N D) (root : Raw N)

-- The budget counts field occurrences, not distinct graph nodes.
-- Exhaustion discards the unfinished set of declarations.
def visit : Nat → List Addr → Option (List Addr)
  | _, [] => some []
  | 0, _ :: _ => none
  | fuel+1, p :: pending =>
    (visit fuel (g.next root p ++ pending)).map (p :: ·)

theorem budget (fuel : Nat) (xs : List Addr) :
    (g.visit root fuel xs).isSome = (Bounded.inspect (g.next root) fuel xs).isSome := by
  induction fuel generalizing xs with
  | zero => cases xs <;> rfl
  | succ fuel ih =>
    cases xs with
    | nil => rfl
    | cons p xs => rw [visit,Option.isSome_map,Bounded.inspect,ih]

theorem terminates :
    (∃ fuel paths, g.visit root fuel [[]] = some paths) ↔ FiniteBelow (g.edges root) [] := by
  constructor
  · rintro ⟨fuel,ps,h⟩
    have hit := g.budget root fuel [[]]
    rw [h] at hit
    obtain ⟨n,done⟩ := Option.isSome_iff_exists.mp hit.symm
    exact Bounded.sound _ _ (g.covers root) fuel _ done [] (by simp)
  · intro finite
    obtain ⟨fuel,done⟩ := Bounded.complete _ _ (g.covers root) [] finite
    exact ⟨fuel,Option.isSome_iff_exists.mp ((g.budget root fuel [[]]).trans (by rw [done];rfl))⟩

def reachable (xs : List Addr) (q : Addr) :=
  ∃ p ∈ xs, ∃ r, follow (g.edges root) p r = some q

theorem unfold_reach (xs : List Addr) (p q : Addr) :
    g.reachable root (p :: xs) q ↔ q = p ∨ g.reachable root (g.next root p ++ xs) q := by
  constructor
  · rintro ⟨x,mem,r,h⟩
    rcases List.mem_cons.mp mem with rfl | rest
    · cases r with
      | nil => left; exact (Option.some.inj h).symm
      | cons k r =>
        obtain ⟨y,edge,more⟩ := Option.bind_eq_some_iff.mp h
        exact .inr ⟨y,List.mem_append_left _ ((g.covers root _ _).mpr ⟨k,edge⟩),r,more⟩
    · exact .inr ⟨x,List.mem_append_right _ rest,r,h⟩
  · rintro (rfl | ⟨x,mem,r,h⟩)
    · exact ⟨q,by simp,[],rfl⟩
    rcases List.mem_append.mp mem with child | rest
    · obtain ⟨k,edge⟩ := (g.covers root _ _).mp child
      exact ⟨p,by simp,k::r,by simp [follow,edge,h]⟩
    · exact ⟨x,List.mem_cons_of_mem _ rest,r,h⟩

theorem paths (fuel : Nat) (xs ps : List Addr) (done : g.visit root fuel xs = some ps) (q : Addr) :
    q ∈ ps ↔ g.reachable root xs q := by
  induction fuel generalizing xs ps with
  | zero =>
    cases xs with
    | nil => simp [visit] at done; simp [done,reachable]
    | cons => contradiction
  | succ fuel ih =>
    cases xs with
    | nil => simp [visit] at done; simp [done,reachable]
    | cons p xs =>
      rw [visit] at done
      obtain ⟨ys,h,rfl⟩ := Option.map_eq_some_iff.mp done
      rw [List.mem_cons,unfold_reach,ih _ _ h]

theorem exact_paths (fuel : Nat) (ps : List Addr) (done : g.visit root fuel [[]] = some ps) (q : Addr) :
    q ∈ ps ↔ (g.shape root q).isSome = true := by
  rw [paths _ _ _ _ _ done,shape,Option.isSome_map,Option.isSome_iff_exists]
  have eq (r p : Addr) (h : follow (g.edges root) [] r = some p) : p = r :=
    ((projected_path _ _ _ _ _).mp h).1
  constructor
  · rintro ⟨p,mem,r,h⟩
    simp at mem
    subst p
    have e := eq _ _ h
    subst r
    exact ⟨q,h⟩
  · rintro ⟨p,h⟩
    obtain rfl := eq _ _ h
    exact ⟨[],by simp,_,h⟩

def depth (ps : List Addr) := ps.foldr (fun p n => max (p.length + 1) n) 0

theorem shorter (p : Addr) (xs : List Addr) (h : p ∈ xs) : p.length < depth xs := by
  induction xs with
  | nil => contradiction
  | cons x xs ih =>
    change p.length < max (x.length+1) (depth xs)
    rcases List.mem_cons.mp h with rfl | tail
    · omega
    · have := ih tail; omega

theorem enough (fuel : Nat) (ps : List Addr) (done : g.visit root fuel [[]] = some ps)
    (p : Addr) (large : depth ps ≤ p.length) : g.shape root p = none := by
  cases hit : g.shape root p with
  | none => rfl
  | some s =>
    have inside := (g.exact_paths root fuel ps done p).mpr (by rw [hit]; rfl)
    exact False.elim (Nat.not_lt_of_ge large (shorter p _ inside))

#print axioms budget
#print axioms terminates
#print axioms unfold_reach
#print axioms paths
#print axioms exact_paths
#print axioms shorter
#print axioms enough

end Wave.StepWave.Form.Schema
