import Wave.StepWave.Form.Structure.Layout

namespace Wave.StepWave.Form.Schema

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Graph
open Wave.StepWave.Tree (Addr Raw)

variable {N D : Type} (g : Schema N D) (tree out : Raw N)

-- Reference definition. Guards sample output. Traversal uses local data.
def sampling (v : Raw N) : Schema N D :=
  {g with expand := fun _ => g.expand v, enabled := fun _ => g.enabled v}

-- Keep both readings outside the recursive schema argument. Only the
-- selected declaration list and the data path vary on descent.
def walkBoth (p : Addr) (ds : List D) : Addr → List D
  | [] => ds
  | k :: q =>
    let nodes := g.select out (p ++ [k]) (g.targets ds k)
    walkBoth (p ++ [k]) (g.admitted tree p ds k nodes) q

def sitesBoth := g.walkBoth tree out [] (g.select out [] g.roots)

theorem sites_eq : g.sitesBoth tree out = (g.sampling out).sites tree := by
  have same (p : Addr) (ds : List D) (q : Addr) :
      g.walkBoth tree out p ds q = (g.sampling out).walk tree p ds q := by
    induction q generalizing p ds with
    | nil => rfl
    | cons k q ih =>
      rw [walkBoth,walk,ih]
      rfl
  funext q
  unfold sitesBoth sites
  rw [same]
  rfl

def childrenBoth (p : Addr) :=
  let sites := g.sitesBoth tree out
  let steps := ((g.names (sites p)).eraseDups.map Step.key) ++
    (List.range (positions (read? tree p).join).length).map Step.index
  steps.filterMap fun k =>
    let q := p ++ [k]
    if (sites q).isEmpty then none else (read? tree q).map fun _ => q

theorem next_eq : g.childrenBoth tree out = (g.sampling out).next tree := by
  funext p
  unfold childrenBoth next edges candidates
  rw [sites_eq]
  dsimp only
  congr 1
  funext k
  rw [project,Object.read_ofRead]

def visitBoth : Nat → List Addr → Option (List Addr)
  | _, [] => some []
  | 0, _::_ => none
  | n+1, p::ps => (visitBoth n (g.childrenBoth tree out p ++ ps)).map (p :: ·)

theorem visit_eq (n : Nat) (ps : List Addr) :
    g.visitBoth tree out n ps = (g.sampling out).visit tree n ps := by
  induction n generalizing ps with
  | zero => cases ps <;> rfl
  | succ n ih =>
    cases ps with
    | nil => rfl
    | cons p ps => rw [visitBoth,visit,ih,next_eq]

def tableBoth (n : Nat) : Layout D :=
  (g.visitBoth tree out n [[]]).map fun ps => ps.map fun p => (p,g.sitesBoth tree out p)

theorem table_eq (n : Nat) :
    g.tableBoth tree out n = (g.sampling out).table tree n := by
  rw [tableBoth,table,visit_eq,sites_eq]

#print axioms sites_eq
#print axioms next_eq
#print axioms visit_eq
#print axioms table_eq
end Wave.StepWave.Form.Schema
