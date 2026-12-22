import Wave.StepWave.Form.Structure.StaticRef
import Wave.StepWave.Form.Structure.Fragments
import Wave.StepWave.Form.Program

namespace Wave.StepWave.Form.RefOrder

open Wave.Algebra Wave.StepWave.Tree
open Wave.Schema.Declarations
open Wave.StepWave.Form.Fragments

variable {D G A N : Type} (part : Addr → Part G D)
    (test : G → Bool) (check : D → Bool) (offer : D → Option A)

def block (p : Addr) := (compile test check (part p)).sites

def pick (ds : List D) := (ds.filterMap offer).getLast?

theorem append (ds more : List D) :
    pick offer (ds ++ more) = (pick offer more <|> pick offer ds) := by
  have h (xs : List D) (v : Option A) := scan offer xs v
  have hs (xs : List D) : pick offer xs = xs.foldl (fun old d => offer d <|> old) none := by
    rw [h]; simp [pick]
  rw [hs,List.foldl_append,← hs,h]
  rfl

theorem conflict (ds more : List D) :
    pick offer (ds ++ more) ≠ pick offer (more ++ ds) ↔
      ∃ x y, pick offer ds = some x ∧ pick offer more = some y ∧ x ≠ y := by
  rw [append,append]
  cases pick offer ds <;> cases pick offer more <;> simp [ne_comm]

variable (doc : Value N) (admit : Addr → Bool) (p q : Addr) (n : Nat)
    (xs : List Addr) (edge : StaticRef.link doc admit p = some (some q))
    (ok : StaticRef.chain doc admit n q = some xs)

include edge ok in
theorem targetFirst :
    let sites := block part test check
    let linked := StaticRef.chain doc admit (n+1) p
    linked.map (fun ys => pick offer (ys.reverse.flatMap sites)) =
      some (pick offer (sites p) <|> pick offer (xs.reverse.flatMap sites)) := by
  intro sites linked
  unfold linked
  rw [StaticRef.skip _ _ _ _ _ edge,ok]
  simp only [Option.map_some,List.reverse_cons,List.flatMap_append,List.flatMap_singleton,append]

include edge ok in
theorem localFirst :
    let sites := block part test check
    (StaticRef.chain doc admit (n+1) p).map (fun ys => pick offer (ys.flatMap sites)) =
      some (pick offer (xs.flatMap sites) <|> pick offer (sites p)) := by
  intro sites
  rw [StaticRef.skip _ _ _ _ _ edge,ok]
  simp only [Option.map_some,List.flatMap_cons,append]

theorem validation (xs : List Addr) :
    let validAt := fun p => (compile test check (part p)).valid
    xs.reverse.all validAt = xs.all validAt := by
  intro validAt
  exact Bool.eq_iff_iff.mpr (by simp [List.all_eq_true])

-- Reverse the owners, never the declarations within an owner.
-- An invalid or exhausted chain does not yield an empty declaration list.
def resolve : Option (Effective D) :=
  (StaticRef.chain doc admit n p).map fun owners =>
    ⟨owners.all (fun r => (compile test check (part r)).valid),
      owners.reverse.flatMap (block part test check)⟩

include edge ok in
theorem selected :
    let result := resolve part test check doc admit p (n+1)
    let active := block part test check
    result.map Effective.valid =
      some ((compile test check (part p)).valid &&
        xs.all (fun r => (compile test check (part r)).valid)) ∧
    result.map (fun e => pick offer e.sites) =
      some (pick offer (active p) <|> pick offer (xs.reverse.flatMap active)) := by
  intro result active
  constructor
  · unfold result resolve
    rw [StaticRef.skip _ _ _ _ _ edge,ok]
    rfl
  · unfold result resolve
    rw [Option.map_map]
    exact targetFirst part test check offer doc admit p q n xs edge ok

theorem frame {I J : Type} {C : Integrated.Channel N} (a : Program N D I J C)
    (x : Layout D) (r : Addr) (back : a.addr (a.key r) = r)
    (linked : Schema.atSite x r = (resolve part test check doc admit p n).map Effective.sites) :
    let ds := resolve part test check doc admit p n
    (a.frame x).formula x (a.key r) = ds.bind (fun e => pick a.formula e.sites) ∧
    (a.frame x).handler x (a.key r) = ds.bind (fun e => pick a.handler e.sites) := by
  intro ds
  simp only [Program.frame,Wave.Schema.Graph.Evaluation.pick,back,linked]
  unfold ds
  cases resolve part test check doc admit p n <;> exact ⟨rfl,rfl⟩

#print axioms append
#print axioms conflict
#print axioms targetFirst
#print axioms localFirst
#print axioms validation
#print axioms selected
#print axioms frame
end Wave.StepWave.Form.RefOrder
