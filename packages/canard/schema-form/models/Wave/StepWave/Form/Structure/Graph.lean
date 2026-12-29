import Wave.StepWave.Form.Structure.Rank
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
  allows : D → Value.Kind → Bool := fun _ _ => true
  -- Precedence among declarations at one location. Ties keep collection order.
  rank : Option (D → List Nat) := none
  -- Override the rank for listing child edges when source positions matter.
  position : Option (D → List Nat) := none
  -- The effective terminal option closes data edges only. All source
  -- declarations remain available to the schema and validator.
  terminal : List D → Bool := fun _ => false
  properties : D → List (String × D)
  items : D → Nat → List D
  -- Annotate competing edges at their destination before expanding each
  -- declaration. References and fragments inside an edge do not add edges.
  sharedEdge : D → D := id
  expand : Raw N → Addr → D → List D
  -- A field is enabled jointly by its applicable declaration edges.
  enabled : Raw N → Addr → D → Bool := fun _ _ _ => true
  -- Same-location declarations available without evaluating a guard.
  fixed : D → List D := fun d => [d]

namespace Schema
variable {N D : Type} (g : Schema N D) (root : Raw N)

def arrange (ds : List D) :=
  match g.rank with
  | none => ds
  | some rank => ranked ds (fun a b => decide (rank a ≤ rank b))

theorem rearranged (ds : List D) : (g.arrange ds).Perm ds := by
  unfold arrange
  split
  · exact List.Perm.refl _
  · exact perm_ranked _ _

@[simp] theorem arrange_nil : g.arrange [] = [] :=
  List.eq_nil_of_length_eq_zero (g.rearranged []).length_eq

#print axioms rearranged

-- Interleave property edges by position before taking first occurrences.
def childrenAt (ds : List D) :=
  let edges := ds.flatMap g.properties
  match g.position <|> g.rank with
  | none => edges
  | some position => ranked edges (fun a b => decide (position a.2 ≤ position b.2))

theorem children_perm (ds : List D) : (g.childrenAt ds).Perm (ds.flatMap g.properties) := by
  unfold childrenAt
  dsimp only
  split
  · exact List.Perm.refl _
  · exact perm_ranked _ _

#print axioms children_perm

def outgoing (ds : List D) := if g.terminal ds then [] else ds

def names (ds : List D) := (g.childrenAt (g.outgoing ds)).map Prod.fst

-- Preserve owner collection order here. At the destination, child
-- controls use the owner's rank and the child's own sites use its rank.
def edgesAt (ds : List D) : Step → List D
  | .key k => ((g.outgoing ds).flatMap g.properties).filterMap (fun e => if e.1 == k then some e.2 else none)
  | .index i => (g.outgoing ds).flatMap fun d => g.items d i

def targets (ds : List D) (k : Step) :=
  match g.edgesAt ds k with
  | a :: b :: rest => (a :: b :: rest).map g.sharedEdge
  | xs => xs

theorem targetCount (ds : List D) (k : Step) :
    (g.targets ds k).length = (g.edgesAt ds k).length := by
  unfold targets
  generalize g.edgesAt ds k = xs
  split <;> simp

#print axioms targetCount

-- Take one child edge, then resolve the declarations at its destination.
-- Following a recursive child always consumes a step of the data path.
def fixedTargets (ds : List D) (k : Step) :=
  g.arrange ((g.targets ds k).flatMap g.fixed)

theorem terminalEdges (ds : List D) (k : Step) (closed : g.terminal ds = true) :
    g.names ds = [] ∧ g.targets ds k = [] ∧ g.fixedTargets ds k = [] := by
  have empty : g.outgoing ds = [] := by simp [outgoing,closed]
  have noNames : g.names ds = [] := by
    have h := (g.children_perm []).length_eq
    simp only [List.flatMap_nil,List.length_nil] at h
    simp [names,empty,List.eq_nil_of_length_eq_zero h]
  have noTargets : g.targets ds k = [] := by cases k <;> simp [targets,edgesAt,empty]
  exact ⟨noNames,noTargets,by simp [fixedTargets,noTargets]⟩

#print axioms terminalEdges

def initialSites (p : Addr) :=
  p.foldl g.fixedTargets (g.arrange (g.roots.flatMap g.fixed))

-- Parent selection has already excluded inactive fragments. A guard on
-- a contributing edge controls the entire occurrence, never just one site.
def select (p : Addr) (ds : List D) :=
  if ds.all (g.enabled root p) then g.arrange (ds.flatMap (g.expand root p)) else []

theorem selected (p : Addr) (ds : List D) :
    g.select root p ds ≠ [] ↔
      (∀ d ∈ ds, g.enabled root p d = true) ∧ ds.flatMap (g.expand root p) ≠ [] := by
  unfold select
  split
  · rename_i h
    rw [and_iff_right (List.all_eq_true.mp h)]
    exact not_congr ⟨fun eq => List.eq_nil_of_length_eq_zero
      ((g.rearranged _).length_eq.symm.trans (by rw [eq]; rfl)),
      fun eq => by rw [eq,arrange_nil]⟩
  · rename_i h
    exact ⟨fun contra => (contra rfl).elim,fun both => (h (List.all_eq_true.mpr both.1)).elim⟩

theorem initial_independent (guards : Raw N → Addr → D → Bool) (p : Addr) :
    ({g with enabled := guards}).initialSites p = g.initialSites p := rfl

#print axioms selected
#print axioms initial_independent

-- Missing object parents admit declared children. Scalar and array
-- readings cannot provide an object branch. Array extent is checked by project.
def permitsStep (ds : List D) (k : Step) :=
  ds.all fun d => g.allows d (match k with | .key _ => .object | .index _ => .array)

def admitted (p : Addr) (ds : List D) (k : Step) (nodes : List D) :=
  if !g.permitsStep ds k then [] else
  match k, (read? root p).join with
  | .key _, some (.object _) | .key _, none | .index _, _ => nodes
  | _, _ => []

def advance (p : Addr) (ds : List D) (k : Step) :=
  g.admitted root p ds k (g.select root (p ++ [k]) (g.targets ds k))

def walk (p : Addr) (ds : List D) : Addr → List D
  | [] => ds
  | k :: q =>
    let next := g.advance root p ds k
    walk (p ++ [k]) next q

def sites (p : Addr) := g.walk root [] (g.select root [] g.roots) p

theorem extend (p : Addr) (k : Step) :
    g.sites root (p ++ [k]) =
      g.advance root p (g.sites root p) k := by
  have aux (q : Addr) (ds : List D) :
      g.walk root q ds (p ++ [k]) =
        g.advance root (q ++ p) (g.walk root q ds p) k := by
    induction p generalizing q ds with
    | nil => simp [walk]
    | cons j p ih => simp only [List.cons_append,walk,ih,List.append_assoc,List.nil_append]
  simpa [sites] using aux [] (g.select root [] g.roots)

theorem blocked (p : Addr) (k : Step)
    (denied : g.permitsStep (g.sites root p) k = false) :
    g.sites root (p ++ [k]) = [] := by
  rw [extend]
  simp [advance,admitted,denied]

#print axioms blocked

theorem noTerminalChild (p : Addr) (k : Step)
    (closed : g.terminal (g.sites root p) = true) :
    g.sites root (p ++ [k]) = [] := by
  rw [extend,advance,(g.terminalEdges _ k closed).2.1]
  have empty : g.select root (p ++ [k]) [] = [] := by simp [select]
  rw [empty]
  unfold admitted
  split
  · rfl
  cases (read? root p).join with
  | none => cases k <;> rfl
  | some v => cases k <;> cases v <;> rfl

#print axioms noTerminalChild

theorem represented (p : Addr) (n : String) (absent : n ∉ g.names (g.sites root p)) :
    g.sites root (p ++ [.key n]) = [] := by
  rw [extend]
  have no : g.targets (g.sites root p) (.key n) = [] := by
    apply List.eq_nil_of_length_eq_zero
    rw [targetCount, List.length_eq_zero_iff]
    apply List.eq_nil_iff_forall_not_mem.mpr
    intro d mem
    obtain ⟨e,member,hit⟩ := List.mem_filterMap.mp mem
    split at hit
    · exact absent (List.mem_map.mpr ⟨e,(g.children_perm _).mem_iff.mpr member,
        by rename_i ok; exact eq_of_beq ok⟩)
    · contradiction
  unfold advance admitted
  rw [no,show g.select root (p ++ [.key n]) [] = [] by simp [select]]
  split
  · rfl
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
