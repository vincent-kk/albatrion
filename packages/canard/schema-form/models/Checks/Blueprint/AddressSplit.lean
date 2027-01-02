import Wave.StepWave.Engine

namespace Checks.Blueprint.AddressSplit

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)

variable {N D : Type} (g : Schema N D) (allows : D → Value.Kind → Bool)

-- The suffix begins at the first undeclared object key. Keep it as
-- text. Finding the owner confers no permission to write the suffix.
def objectKey : Step → Bool
  | .key _ => true
  | .index _ => false

def cut (ds : List D) (v : Raw N) : List String → Option (Addr × List String)
  | [] => if ds.isEmpty then none else some ([],[])
  | name :: rest =>
    if ds.isEmpty then none else
      (Route.coordinate allows ds v name).bind fun step =>
        let next := g.targets ds step
        if objectKey step && next.isEmpty then some ([],name :: rest)
        else (cut next (read? v [step]).join rest).map fun z => (step :: z.1,z.2)

theorem empty (v : Raw N) (ns : List String) :
    Route.bindPath g allows [] v ns = none := by
  induction ns generalizing v with
  | nil => rfl
  | cons n ns ih =>
    rw [Route.bindPath]
    cases Route.coordinate allows [] v n with
    | none => rfl
    | some step =>
      have nil : g.targets [] step = [] := by
        cases step <;> simp [Schema.targets,Schema.edgesAt,Schema.outgoing]
      simp [nil,ih]

theorem declared (ds : List D) (v : Raw N) (ns : List String) (p : Addr) :
    cut g allows ds v ns = some (p,[]) ↔ Route.bindPath g allows ds v ns = some p := by
  induction ns generalizing ds v p with
  | nil => cases ds <;> simp [cut,Route.bindPath]
  | cons n ns ih =>
    cases ds with
    | nil => simp [cut,empty]
    | cons d ds =>
      simp only [cut,List.isEmpty_cons,Bool.false_eq_true,ite_false,Route.bindPath]
      cases h : Route.coordinate allows (d::ds) v n with
      | none => simp
      | some step =>
        simp only [Option.bind_some]
        split
        · rename_i miss
          have nil := List.isEmpty_iff.mp (Bool.and_eq_true_iff.mp miss).2
          simp [nil,empty]
        · cases p with
          | nil => simp [Option.map_eq_some_iff]
          | cons k p =>
            simp [Option.map_eq_some_iff,← ih]

#print axioms empty
#print axioms declared

theorem owner (ds : List D) (v : Raw N) (ns : List String)
    (p : Addr) (k : String) (rest : List String)
    (hit : cut g allows ds v ns = some (p,k :: rest)) :
    ns = p.map Route.spelling ++ k :: rest ∧
    Route.bindPath g allows ds v (p.map Route.spelling) = some p ∧
    g.targets (p.foldl g.targets ds) (.key k) = [] ∧
    Route.coordinate allows (p.foldl g.targets ds) (read? v p).join k = some (.key k) := by
  induction ns generalizing ds v p with
  | nil => cases ds <;> simp [cut] at hit
  | cons n ns ih =>
    rw [cut] at hit
    split at hit
    · contradiction
    · rename_i nonempty
      obtain ⟨step,h,tail⟩ := Option.bind_eq_some_iff.mp hit
      have spell := Route.selected allows ds v n step h
      dsimp only at tail
      split at tail
      · rename_i miss
        obtain ⟨key,blank⟩ := Bool.and_eq_true_iff.mp miss
        cases step with
        | index i => contradiction
        | key name =>
          cases tail
          change name = _ at spell
          subst name
          exact ⟨rfl,by simp [Route.bindPath,nonempty],List.isEmpty_iff.mp blank,h⟩
      · obtain ⟨⟨q,ss⟩,ok,eq⟩ := Option.map_eq_some_iff.mp tail
        cases eq
        obtain ⟨suffix,found,blank,focus⟩ := ih _ _ _ ok
        refine ⟨by simp [spell,suffix],?_,blank,?_⟩
        · simp only [List.map_cons,spell,Route.bindPath,h,Option.bind_some,found,Option.map_some]
        · rw [show step :: q = [step] ++ q from rfl,read_join_append]
          exact focus

-- A relative address carries a count of upward steps supplied by the
-- parser. Anchor at the source occurrence and retain the external tokens.
def absolute (source : Addr) (up : Nat) (tail : List String) : Option (List String) :=
  (Reference.relative up [] source).map fun base => base.map Route.spelling ++ tail

theorem rebase (base suffix : Addr) (tail : List String) :
    absolute (base ++ suffix) suffix.length tail = some (base.map Route.spelling ++ tail) := by
  simp [absolute,Reference.relative]

theorem above (source : Addr) (up : Nat) (tail : List String) (bad : source.length < up) :
    absolute source up tail = none := by
  simp [absolute,Reference.relative,Nat.not_le.mpr bad]

#print axioms owner
#print axioms rebase
#print axioms above

end Checks.Blueprint.AddressSplit
