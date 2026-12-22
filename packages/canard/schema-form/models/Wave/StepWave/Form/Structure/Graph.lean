import Wave.Schema.Graph.Projection
import Wave.Schema.Graph.Bounded
import Wave.StepWave.Tree.Types

namespace Wave.StepWave.Form

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr Raw)
open Wave.Schema.Graph

-- Normalized nodes are addressed by D. Edges reuse node addresses.
-- Expansion at the same occurrence is finite and uses a single snapshot.
structure Schema (N D : Type) where
  roots : List D
  properties : D → List (String × D)
  items : D → Nat → List D
  expand : Raw N → Addr → D → List D
  -- Same-location declarations available without evaluating a guard.
  fixed : D → List D := fun d => [d]

namespace Schema
variable {N D : Type} (g : Schema N D) (root : Raw N)

def names (ds : List D) := (ds.flatMap g.properties).map Prod.fst

def targets (ds : List D) : Step → List D
  | .key k => (ds.flatMap g.properties).filterMap (fun e => if e.1 == k then some e.2 else none)
  | .index i => ds.flatMap fun d => g.items d i

-- Take one child edge, then resolve the declarations at its destination.
-- Following a recursive child always consumes a step of the data path.
def fixedTargets (ds : List D) (k : Step) :=
  (g.targets ds k).flatMap g.fixed

def initialSites (p : Addr) :=
  p.foldl g.fixedTargets (g.roots.flatMap g.fixed)

-- Missing object parents admit declared children. Scalar and array
-- readings cannot provide an object branch. Array extent is checked by project.
def advance (p : Addr) (ds : List D) (k : Step) :=
  let nodes := (g.targets ds k).flatMap (g.expand root (p ++ [k]))
  match k, (read? root p).join with
  | .key _, some (.object _) | .key _, none | .index _, _ => nodes
  | _, _ => []

def walk (p : Addr) (ds : List D) : Addr → List D
  | [] => ds
  | k :: q =>
    let next := g.advance root p ds k
    walk (p ++ [k]) next q

def sites (p : Addr) := g.walk root [] (g.roots.flatMap (g.expand root [])) p

theorem extend (p : Addr) (k : Step) :
    g.sites root (p ++ [k]) =
      g.advance root p (g.sites root p) k := by
  have aux (q : Addr) (ds : List D) :
      g.walk root q ds (p ++ [k]) =
        g.advance root (q ++ p) (g.walk root q ds p) k := by
    induction p generalizing q ds with
    | nil => simp [walk]
    | cons j p ih => simp only [List.cons_append,walk,ih,List.append_assoc,List.nil_append]
  simpa [sites] using aux [] (g.roots.flatMap (g.expand root []))

theorem represented (p : Addr) (n : String) (absent : n ∉ g.names (g.sites root p)) :
    g.sites root (p ++ [.key n]) = [] := by
  rw [extend]
  have no : g.targets (g.sites root p) (.key n) = [] := by
    apply List.eq_nil_iff_forall_not_mem.mpr
    intro d mem
    obtain ⟨e,member,hit⟩ := List.mem_filterMap.mp mem
    split at hit
    · exact absent (List.mem_map.mpr ⟨e,member,by rename_i ok; exact eq_of_beq ok⟩)
    · contradiction
  unfold advance
  rw [no]
  cases (read? root p).join with
  | none => rfl
  | some v => cases v <;> rfl

theorem support : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → g.sites root (p ++ [.key n]) = [] :=
  fun p => ⟨_,g.represented root p⟩

def edges := project root (g.sites root) (g.support root)

def shape : Addr → Option (List D) := fun p => (follow (g.edges root) [] p).map (g.sites root)

theorem at_path (p : Addr) :
    g.shape root p = some (g.sites root p) ↔
      read? root p ≠ none ∧ ∀ a k b, p = a ++ k :: b → g.sites root (a ++ [k]) ≠ [] := by
  have law := projected_path root (g.sites root) (g.support root) p
  constructor
  · intro h
    obtain ⟨q,reach,_⟩ := Option.map_eq_some_iff.mp h
    exact ((law q).mp reach).2
  · intro h
    rw [shape,show follow (g.edges root) [] p = some p from (law p).mpr ⟨rfl,h⟩]; rfl

def candidates (p : Addr) :=
  ((g.names (g.sites root p)).eraseDups.map Step.key) ++
    (List.range (positions (read? root p).join).length).map Step.index

def next (p : Addr) := (g.candidates root p).filterMap (g.edges root p).read

theorem covers (p q : Addr) :
    q ∈ g.next root p ↔ ∃ k, (g.edges root p).read k = some q := by
  rw [next,List.mem_filterMap]
  constructor
  · rintro ⟨k,_,h⟩; exact ⟨k,h⟩
  · rintro ⟨k,edge⟩
    refine ⟨k,?_,edge⟩
    obtain ⟨rfl,hit,slot⟩ := (projected_child root (g.sites root) (g.support root) p k q).mp edge
    cases k with
    | key n =>
      have mem : n ∈ g.names (g.sites root p) :=
        Classical.byContradiction fun h => hit (g.represented root p n h)
      simp [candidates,mem]
    | index i =>
      have lt : i < (positions (read? root p).join).length := by
        apply Classical.byContradiction
        intro no
        rw [read?_append] at slot
        cases h : read? root p with
        | none => simp [h] at slot
        | some v =>
          rw [h] at no
          simp [h,read?_outside v [] i (Nat.le_of_not_gt no)] at slot
      exact List.mem_append_right _ (List.mem_map.mpr ⟨i,List.mem_range.mpr lt,rfl⟩)

#print axioms extend
#print axioms represented
#print axioms support
#print axioms at_path
#print axioms covers

end Schema
end Wave.StepWave.Form
