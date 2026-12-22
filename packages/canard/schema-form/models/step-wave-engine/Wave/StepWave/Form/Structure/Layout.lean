import Wave.StepWave.Form.Structure.Expansion
import Wave.Schema.Graph.ReadBound
import Wave.StepWave.Activity.NestedExtras

namespace Wave.StepWave.Form

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.Schema.Graph (follow)

-- A failed visit is distinct from an empty successful structure.
abbrev Layout (D : Type) := Option (List (Addr × List D))

namespace Schema

def eqStep : DecidableEq Step := by
  intro a b
  cases a <;> cases b
  · rename_i x y
    exact if h : x = y then isTrue (congrArg Step.key h) else isFalse (fun e => h (Step.key.inj e))
  · exact isFalse (by intro h; contradiction)
  · exact isFalse (by intro h; contradiction)
  · rename_i x y
    exact if h : x = y then isTrue (congrArg Step.index h) else isFalse (fun e => h (Step.index.inj e))

local instance : DecidableEq Step := eqStep

variable {N D : Type} (g : Schema N D) (raw : Raw N)

def table (fuel : Nat) : Layout D :=
  (g.visit raw fuel [[]]).map fun ps => ps.map fun p => (p,g.sites raw p)

def atSite (x : Layout D) (p : Addr) : Option (List D) :=
  x.bind fun xs => xs.lookup p

def pathsOf (x : Layout D) : List Addr := (x.getD []).map Prod.fst

theorem listed (ps : List Addr) (fuel : Nat) (done : g.visit raw fuel [[]] = some ps) :
    pathsOf (g.table raw fuel) = ps := by
  simp [pathsOf,table,done,List.map_map,Function.comp_def]

theorem exact_table (fuel : Nat) (done : (g.table raw fuel).isSome = true) (p : Addr) :
    atSite (g.table raw fuel) p = g.shape raw p := by
  obtain ⟨ps,h⟩ := Option.isSome_iff_exists.mp (show (g.visit raw fuel [[]]).isSome = true by
    simpa [table] using done)
  have get (xs : List Addr) :
      (xs.map (fun q => (q,g.sites raw q))).lookup p =
        if p ∈ xs then some (g.sites raw p) else none := by
    induction xs with
    | nil => simp
    | cons q xs ih =>
      by_cases same : p = q
      · subst q; simp
      · have no : (p == q) = false := by simp [same]
        simp [List.lookup,same,ih,no]
  unfold atSite table
  rw [h,Option.map_some,Option.bind_some,get]
  simp only [g.exact_paths raw fuel ps h]
  unfold shape
  cases eq : follow (g.edges raw) [] p with
  | none => rfl
  | some q =>
    obtain rfl := ((Wave.Schema.Graph.projected_path _ _ _ _ _).mp eq).1
    rfl

def keysAt (x : Layout D) (p : Addr) : Object String Unit :=
  let ns := (pathsOf x).filterMap fun q =>
    match q.getLast? with
    | some (.key k) => some k
    | _ => none
  Object.ofRead (fun k => if p ++ [.key k] ∈ pathsOf x then some () else none) (by
    refine ⟨ns,?_⟩
    intro k outside
    rw [ite_eq_right]
    · rfl
    intro mem
    exact outside (List.mem_filterMap.mpr ⟨_,mem,by simp⟩))

def namesAt (x : Layout D) : Activity.Extras.Nested.Names where
  keys := keysAt x
  slot p i := (atSite x (p ++ [.index i])).isSome

theorem direct (fuel : Nat) (ps : List Addr) (done : g.visit raw fuel [[]] = some ps)
    (p : Addr) (k : String) :
    (namesAt (g.table raw fuel) p).has k = true ↔
      (g.shape raw (p ++ [.key k])).isSome = true := by
  rw [← g.exact_paths raw fuel ps done,← Object.isSome_read]
  simp [namesAt,keysAt,listed _ _ _ _ done]

def depthOf (x : Layout D) := depth (pathsOf x)

theorem read_bound (fuel : Nat) (ps : List Addr) (done : g.visit raw fuel [[]] = some ps)
    (rule : Addr → Interpretation N) (r : Raw N) (extra : Nat) :
    let x := g.table raw fuel
    let read := Wave.Schema.Graph.Reading.compose rule (fun p => (atSite x p).isSome) [] r
    read (depthOf x + extra) = read (depthOf x) := by
  intro x read
  apply Wave.Schema.Graph.Reading.cut
  intro p len
  have ok : (g.table raw fuel).isSome = true := by simp [table,done]
  dsimp only [x,depthOf] at *
  rw [listed _ _ _ _ done] at len
  rw [List.nil_append,exact_table _ _ _ ok,enough _ _ _ _ done _ (Nat.le_of_eq len.symm)]
  rfl

#print axioms listed
#print axioms exact_table
#print axioms direct
#print axioms read_bound

end Schema
end Wave.StepWave.Form
