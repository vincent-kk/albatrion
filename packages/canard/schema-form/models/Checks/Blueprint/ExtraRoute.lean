import Checks.Blueprint.AddressSplit

namespace Checks.Blueprint.ExtraRoute

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)

variable {N D : Type}

-- A typed suffix can be folded into its owning payload. The outer
-- write still visits the prefix, even when it encounters a missing slot.
theorem localWrite (r : Raw N) (p q : Addr) (v : Raw N) :
    write r (p ++ q) v = write r p (write (read? r p).join q v) := by
  induction p generalizing r with
  | nil => rfl
  | cons step p ih =>
    cases step with
    | key k =>
      exact congrArg (fun a => some (Value.object ((Value.fields r).write k a)))
        (ih ((Value.fields r).read k))
    | index i =>
      by_cases ok : i < (positions r).length
      · simp only [List.cons_append,write,modify_inside _ _ _ _ ok,read?,dite_true,ok]
        exact congrArg (fun a => some (Value.array ((positions r).write ⟨i,ok⟩ a)))
          (ih ((positions r).read ⟨i,ok⟩))
      · simp only [List.cons_append,write,modify_outside _ _ _ _ (Nat.le_of_not_gt ok)]

-- Comparison only. Allowing descent uses the existing object-first
-- coordinate rule with no schema constraints on either container.
def payload (v : Raw N) : List String → Option Addr
  | [] => some []
  | n :: ns =>
    (Route.coordinate (fun (_ : Unit) _ => true) [()] v n).bind fun step =>
      (payload (read? v [step]).join ns).map (step :: ·)

theorem spelled (v : Raw N) (ns : List String) (q : Addr)
    (ok : payload v ns = some q) : q.map Route.spelling = ns := by
  induction ns generalizing v q with
  | nil => cases ok; rfl
  | cons n ns ih =>
    simp only [payload,Option.bind_eq_some_iff,Option.map_eq_some_iff] at ok
    obtain ⟨step,h,t,success,rfl⟩ := ok
    rw [List.map_cons,Route.selected _ _ _ _ _ h,ih _ _ success]

variable (g : Schema N D) (allows : D → Value.Kind → Bool)
    (permit : Addr → String → Bool) (deep : Bool)

def locate (r : Raw N) (ns : List String) : Option Addr :=
  (AddressSplit.cut g allows g.roots r ns).bind fun z =>
    match z.2 with
    | [] => some z.1
    | k :: rest =>
      let p := z.1 ++ [.key k]
      if permit z.1 k && (deep || rest.isEmpty) then
        (payload (read? r p).join rest).map (p ++ ·)
      else none

theorem unchanged (r : Raw N) (ns : List String) (p : Addr)
    (ok : Route.bindPath g allows g.roots r ns = some p) :
    locate g allows permit deep r ns = some p := by
  rw [locate,(AddressSplit.declared _ _ _ _ _ _).mpr ok]
  rfl

theorem admitted (r : Raw N) (ns : List String) (p : Addr)
    (ok : locate g allows permit deep r ns = some p)
    (outside : Route.bindPath g allows g.roots r ns = none) :
    ∃ owner k rest q, p = owner ++ [.key k] ++ q ∧ permit owner k = true ∧
      (deep = true ∨ rest = []) ∧
      g.targets (owner.foldl g.targets g.roots) (.key k) = [] ∧
      ns = owner.map Route.spelling ++ k :: rest ∧ q.map Route.spelling = rest := by
  obtain ⟨⟨owner,tail⟩,hit,ok⟩ := Option.bind_eq_some_iff.mp ok
  cases tail with
  | nil =>
    have same := (AddressSplit.declared _ _ _ _ _ _).mp hit
    rw [outside] at same
    contradiction
  | cons k rest =>
    obtain ⟨eq,_,blank,_⟩ := AddressSplit.owner _ _ _ _ _ _ _ _ hit
    dsimp only at ok
    split at ok
    · rename_i yes
      obtain ⟨auth,shape⟩ := Bool.and_eq_true_iff.mp yes
      obtain ⟨q,read,rfl⟩ := Option.map_eq_some_iff.mp ok
      exact ⟨owner,k,rest,q,rfl,auth,by simpa using shape,blank,eq,spelled _ _ _ read⟩
    · contradiction

#print axioms localWrite
#print axioms spelled
#print axioms unchanged
#print axioms admitted

end Checks.Blueprint.ExtraRoute
