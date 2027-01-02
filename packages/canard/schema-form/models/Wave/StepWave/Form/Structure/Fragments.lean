import Wave.StepWave.Form.Structure.Graph
import Wave.Schema.Declarations.Effective

namespace Wave.StepWave.Form.Fragments

open Wave.Algebra Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.Schema.Declarations (joint accepts)

-- D is a declaration with its own validation scope. G is a host test
-- or a form selector. Selection never substitutes for checking a branch.
inductive Part (G D : Type) where
  | site (d : D)
  | cond (g : G) (yes no : Part G D)
  | allOf (parts : List (Part G D))
  | anyOf (parts : List (G × Part G D))
  | oneOf (parts : List (G × Part G D))

structure Effective (D : Type) where
  valid : Bool
  sites : List D

variable {G D N A : Type} (test : G → Bool) (check : D → Bool)

def branches (exclusive : Bool) (xs : List (G × Effective D)) : Effective D :=
  let wins := (xs.filter (fun x => x.2.valid)).length
  ⟨if exclusive then decide (wins = 1) else decide (0 < wins),
    xs.flatMap (fun x => if test x.1 then x.2.sites else [])⟩

mutual
  def compile : Part G D → Effective D
    | .site d => ⟨check d,[d]⟩
    | .cond g a b => if test g then compile a else compile b
    | .allOf ps => ⟨(chain ps).all Effective.valid,(chain ps).flatMap Effective.sites⟩
    | .anyOf ps => branches test false (options ps)
    | .oneOf ps => branches test true (options ps)
  def chain : List (Part G D) → List (Effective D)
    | [] => []
    | p :: ps => compile p :: chain ps
  def options : List (G × Part G D) → List (G × Effective D)
    | [] => []
    | (g,p) :: ps => (g,compile p) :: options ps
end

mutual
  def valid : Part G D → Bool
    | .site d => check d
    | .cond g a b => if test g then valid a else valid b
    | .allOf ps => holds ps
    | .anyOf ps => decide (0 < wins ps)
    | .oneOf ps => decide (wins ps = 1)
  def holds : List (Part G D) → Bool
    | [] => true
    | p :: ps => valid p && holds ps
  def wins : List (G × Part G D) → Nat
    | [] => 0
    | (_,p) :: ps => if valid p then wins ps + 1 else wins ps
end

theorem validates (p : Part G D) :
    (compile test check p).valid = valid test check p := by
  induction p using Part.rec
    (motive_2 := fun ps => (chain test check ps).all Effective.valid = holds test check ps)
    (motive_3 := fun ps =>
      ((options test check ps).filter (fun x => x.2.valid)).length = wins test check ps)
    (motive_4 := fun x => (compile test check x.2).valid = valid test check x.2)
  · rfl
  · rename_i g a b ha hb
    cases h : test g <;> simp only [compile,valid,h,Bool.false_eq_true,ite_false,ite_true] <;> assumption
  · rename_i ps ih; exact ih
  · rename_i ps ih; simp only [compile,valid,branches,ih];rfl
  · rename_i ps ih; simp only [compile,valid,branches,ih];rfl
  · rfl
  · rename_i p ps hp ih; simp only [chain,holds,List.all_cons,hp,ih]
  · rfl
  · rename_i x ps hp ih
    obtain ⟨g,p⟩ := x
    change (compile test check p).valid = _ at hp
    simp only [options,wins,List.filter_cons,hp]
    split <;> simp [ih]
  · rename_i g p h; exact h

-- Holding host tests fixed, changing the leaf validation results alone
-- never changes the declaration list, including on invalid input.
def shown (xs : List (G × Effective D)) :=
  xs.flatMap (fun x => if test x.1 then x.2.sites else [])

theorem independent (other : D → Bool) (p : Part G D) :
    (compile test check p).sites = (compile test other p).sites := by
  induction p using Part.rec
    (motive_2 := fun ps => (chain test check ps).flatMap Effective.sites =
      (chain test other ps).flatMap Effective.sites)
    (motive_3 := fun ps => shown test (options test check ps) = shown test (options test other ps))
    (motive_4 := fun x => (compile test check x.2).sites = (compile test other x.2).sites)
  · rfl
  · rename_i g a b ha hb
    cases h : test g <;> simp only [compile,h,Bool.false_eq_true,ite_false,ite_true] <;> assumption
  · assumption
  · rename_i ps ih; exact ih
  · rename_i ps ih; exact ih
  · rfl
  · rename_i p ps hp ih; simp only [chain,List.flatMap_cons,hp,ih]
  · rfl
  · rename_i x ps hp ih
    obtain ⟨g,p⟩ := x
    unfold shown at *
    simp only [options,List.flatMap_cons,hp,ih]
  · assumption

def graph (roots : List D) (props : D → List (String × D)) (items : D → Nat → List D)
    (parts : D → Part G D) (sample : Raw N → Addr → G → Bool)
    (validate : Raw N → Addr → D → Bool) : Schema N D :=
  { roots, properties := props, items
    expand := fun root p d => (compile (sample root p) (validate root p) (parts d)).sites }

theorem meaning (p : Part G D) (base : Interpretation N) (allows : D → Value.Kind → Bool)
    (v : Value N) (offer : D → Option A) :
    let ds := (compile test check p).sites
    (Field.read (joint base allows ds) (some v) = some v ↔ ∀ d ∈ ds, allows d v.kind = true) ∧
    ds.foldl (fun old d => offer d <|> old) none = (ds.filterMap offer).getLast? := by
  intro ds
  refine ⟨accepts _ _ _ _,?_⟩
  simpa using Wave.Schema.Declarations.scan offer ds none

theorem duplicate (g : G) (d : D) (both : test g = true) (yes : check d = true) :
    let ps := [(g,Part.site d),(g,Part.site d)]
    compile test check (.anyOf ps) = ⟨true,[d,d]⟩ ∧
    compile test check (.oneOf ps) = ⟨false,[d,d]⟩ := by
  intro ps
  simp [ps,compile,options,branches,both,yes]

#print axioms validates
#print axioms independent
#print axioms meaning
#print axioms duplicate

end Wave.StepWave.Form.Fragments
