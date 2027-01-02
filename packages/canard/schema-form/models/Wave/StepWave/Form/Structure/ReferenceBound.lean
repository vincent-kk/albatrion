import Wave.StepWave.Form.Structure.DirectPath

namespace Wave.StepWave.Form.ReferenceBound

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr)
open StaticRef DirectPath

local instance : DecidableEq Step := Wave.StepWave.Form.Schema.eqStep

variable {N : Type} (doc : Value N) (admit : Addr → Bool)

-- A pool can overestimate the reachable addresses, even with duplicates.
-- A walk outside the pool witnesses an incomplete coverage assumption.
theorem alternatives (n : Nat) (pool : List Addr) (size : pool.length = n) (p : Addr) :
    (∃ xs, chain doc admit n p = some xs) ∨
    (∃ q i, i < n ∧ Walk doc admit p q i ∧ link doc admit q = none) ∨
    (∃ q i d, i + (d+1) ≤ n ∧ Walk doc admit p q i ∧ Walk doc admit q q (d+1)) ∨
    (∃ q i, i ≤ n ∧ Walk doc admit p q i ∧ q ∉ pool) := by
  induction n generalizing pool p with
  | zero =>
    exact Or.inr (Or.inr (Or.inr ⟨p,0,Nat.le_refl _,.stay p,by simp [List.eq_nil_of_length_eq_zero size]⟩))
  | succ n ih =>
    by_cases mem : p ∈ pool
    · cases h : link doc admit p with
      | none => exact Or.inr (Or.inl ⟨p,0,by omega,.stay p,h⟩)
      | some v =>
        cases v with
        | none => exact Or.inl ⟨[p],by simp [chain,h]⟩
        | some q =>
          have len : (pool.erase p).length = n := by rw [List.length_erase_of_mem mem,size];rfl
          rcases ih _ len q with ⟨xs,ok⟩ | ⟨r,i,lt,path,bad⟩ |
              ⟨r,i,d,le,path,again⟩ | ⟨r,i,le,path,out⟩
          · exact Or.inl ⟨p :: xs,by rw [skip _ _ _ _ _ h,ok];rfl⟩
          · exact Or.inr (Or.inl ⟨r,i+1,by omega,.more h path,bad⟩)
          · exact Or.inr (Or.inr (Or.inl ⟨r,i+1,d,by omega,.more h path,again⟩))
          · by_cases eq : r = p
            · subst r
              exact Or.inr (Or.inr (Or.inl ⟨p,0,i,by omega,.stay p,.more h path⟩))
            · exact Or.inr (Or.inr (Or.inr ⟨r,i+1,by omega,.more h path,
                fun rmem => out ((List.mem_erase_of_ne eq).mpr rmem)⟩))
    · exact Or.inr (Or.inr (Or.inr ⟨p,0,Nat.zero_le _,.stay p,mem⟩))

variable (pool : List Addr) (p : Addr)
    (cover : ∀ q i, Walk doc admit p q i → q ∈ pool)
include cover

theorem classify :
    chain doc admit pool.length p = none ↔
    (∃ q i, i < pool.length ∧ Walk doc admit p q i ∧ link doc admit q = none) ∨
    (∃ q i d, i + (d+1) ≤ pool.length ∧ Walk doc admit p q i ∧ Walk doc admit q q (d+1)) := by
  constructor
  · intro miss
    rcases alternatives doc admit _ pool rfl p with ⟨xs,hit⟩ | bad | loop | ⟨q,i,_,path,out⟩
    · rw [miss] at hit; contradiction
    · exact Or.inl bad
    · exact Or.inr loop
    · exact False.elim (out (cover q i path))
  · rintro (⟨_,_,_,path,bad⟩ | ⟨_,_,_,_,path,again⟩)
    · exact broken path bad _
    · exact cycle path again _

-- Extending this budget cannot change either failure or the returned chain.
theorem bound (m : Nat) (le : pool.length ≤ m) :
    chain doc admit m p = chain doc admit pool.length p := by
  cases h : chain doc admit pool.length p with
  | some xs => exact sufficient _ _ _ _ _ h _ le
  | none =>
    rcases (classify doc admit pool p cover).mp h with ⟨_,_,_,path,bad⟩ | ⟨_,_,_,_,path,again⟩
    · exact broken path bad _
    · exact cycle path again _

omit cover in
theorem covered (start : p ∈ pool)
    (closed : ∀ q r, q ∈ pool → link doc admit q = some (some r) → r ∈ pool)
    (q : Addr) (i : Nat) (path : Walk doc admit p q i) : q ∈ pool := by
  induction path with
  | stay => exact start
  | more edge _ ih => exact ih (closed _ _ start edge)

omit cover in
theorem target {q r : Addr} (edge : link doc admit q = some (some r)) : admit r = true := by
  simp only [link,Option.bind_eq_bind,Option.bind_eq_some_iff] at edge
  obtain ⟨v,_,h⟩ := edge
  split at h
  · cases h
  · rename_i s _
    obtain ⟨t,ok,e⟩ := Option.map_eq_some_iff.mp h
    obtain rfl := Option.some.inj e
    exact ((Wave.Schema.Graph.Pointer.target doc admit s t).mp ok).1
  · contradiction

omit cover in
theorem finite_targets (all : ∀ q, admit q = true → q ∈ pool) (m : Nat)
    (large : pool.length + 1 ≤ m) :
    chain doc admit m p = chain doc admit (pool.length+1) p := by
  apply bound doc admit (p :: pool) p _ m large
  exact covered doc admit _ _ List.mem_cons_self
    (fun _ q _ edge => List.mem_cons_of_mem _ (all q (target doc admit edge)))

#print axioms alternatives
#print axioms classify
#print axioms bound
#print axioms covered
#print axioms target
#print axioms finite_targets
end Wave.StepWave.Form.ReferenceBound
