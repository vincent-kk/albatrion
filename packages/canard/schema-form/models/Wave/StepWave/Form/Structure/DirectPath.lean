import Wave.StepWave.Form.Structure.StaticRef

namespace Wave.StepWave.Form.DirectPath

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr)
open StaticRef

variable {N : Type} (doc : Value N) (admit : Addr → Bool)

-- An edge keeps the same data location. The endpoints are schema addresses.
inductive Walk : Addr → Addr → Nat → Prop
  | stay (p) : Walk p p 0
  | more {p q r n} : link doc admit p = some (some q) →
      Walk q r n → Walk p r (n+1)

variable {doc admit} {p q : Addr} {n : Nat}

theorem suffix (path : Walk doc admit p q n) (m : Nat) (xs : List Addr)
    (done : chain doc admit m p = some xs) :
    ∃ ys, chain doc admit (m-n) q = some ys ∧ xs.length = n + ys.length := by
  induction path generalizing m xs with
  | stay => exact ⟨xs,done,by simp⟩
  | @more p q r n h _ ih =>
    cases m with
    | zero => contradiction
    | succ m =>
      rw [skip _ _ _ _ _ h] at done
      obtain ⟨zs,ok,rfl⟩ := Option.map_eq_some_iff.mp done
      obtain ⟨ys,hit,len⟩ := ih _ _ ok
      exact ⟨ys,by simpa using hit,by simp only [List.length_cons]; omega⟩

theorem broken (path : Walk doc admit p q n) (bad : link doc admit q = none) (m : Nat) :
    chain doc admit m p = none := by
  cases h : chain doc admit m p with
  | none => rfl
  | some xs =>
    obtain ⟨ys,ok,_⟩ := suffix path m xs h
    generalize m-n = fuel at ok
    cases fuel <;> simp [chain,bad] at ok

theorem cycle (path : Walk doc admit p q n) {d : Nat}
    (again : Walk doc admit q q (d+1)) (m : Nat) :
    chain doc admit m p = none := by
  cases h : chain doc admit m p with
  | none => rfl
  | some xs =>
    obtain ⟨ys,ok,_⟩ := suffix path m xs h
    obtain ⟨zs,hit,len⟩ := suffix again _ _ ok
    have eq := sufficient _ _ _ _ _ hit (m-n) (Nat.sub_le _ _)
    rw [ok] at eq
    obtain rfl := Option.some.inj eq
    omega

theorem distinct (path : Walk doc admit p q n)
    (bad : link doc admit q = none) {r : Addr} {j d : Nat}
    (other : Walk doc admit p r j) (again : Walk doc admit r r (d+1)) : False := by
  induction path generalizing r j d with
  | stay p =>
    cases other with
    | stay =>
      cases again with
      | more h => rw [bad] at h; contradiction
    | more h => rw [bad] at h; contradiction
  | @more p q z n edge tail ih =>
    cases other with
    | more h later =>
      rw [edge] at h
      cases h
      exact ih bad later again
    | stay =>
      cases again with
      | more h later =>
        rw [edge] at h
        cases h
        exact ih bad later (.more edge later)

#print axioms suffix
#print axioms broken
#print axioms cycle
#print axioms distinct
end Wave.StepWave.Form.DirectPath
