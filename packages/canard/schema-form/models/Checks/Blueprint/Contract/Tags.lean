import Checks.Blueprint.Contract.Graph

namespace Checks.Blueprint.Contract

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
local instance : DecidableEq Step := Schema.eqStep

abbrev Gate := Raw Nat → Addr → Bool

def Parts.guards (b : Blueprint) (gate : Addr → Option Gate) (p : Addr) :=
  ((b.lookup p).map Node.sites).getD [] |>.filterMap gate

def Parts.children (q : Addr) (xs : List Data) : List Addr :=
  (List.range xs.length).map fun i => q ++ [.index i]

namespace Tags

inductive Label where
  | num (n : Nat)
  | str (s : String)
  | bool (b : Bool)
  | null
  deriving DecidableEq

def scalar : Value Nat → Option Label
  | .number n => some (.num n)
  | .string s => some (.str s)
  | .boolean b => some (.bool b)
  | .null => some .null
  | _ => none

def name (d : Data) := (d.get "controls").bind (·.get "discriminator")

-- A synthetic address is not in the reference catalog. It carries no
-- defaults, types or expressions from any alternative.
def expose (b : Blueprint) : Result Blueprint := do
  let mut out := []
  for (p,n) in b do
    if let some tag := name n.source then
      let q := p ++ [.key "controls",.key "discriminator"]
      let .str "kind" := tag | throw (pointer q ++ " expected kind")
      unless (n.source.get "oneOf").isSome || (n.source.get "anyOf").isSome do
        throw (pointer q ++ " expected a choice group")
      unless (n.properties.lookup "kind").isSome do
        out := (q,⟨.obj [],[q],[],[],none⟩) ::
          (p,{n with properties := n.properties ++ [("kind",q)]}) :: out
        continue
    out := (p,n) :: out
  return out.reverse

-- A selector is needed before sampling a branch. Follow only conjunctions
-- at this address. A guard on the branch itself is checked separately.
def unconditional (b : Blueprint) (gate : Addr → Option Gate) :
    Nat → Addr → Result (List Addr)
  | 0,p => throw (pointer p ++ " cyclic in-place expansion outside contract")
  | fuel+1,p => do
    let some n := b.lookup p | throw (pointer p ++ " missing declaration")
    let mut sites := n.sites
    for q in n.sites do
      if let some (.arr xs) := (b.lookup q).bind (·.source.get "allOf") then
        for r in Parts.children (q ++ [.key "allOf"]) xs do
          if (Parts.guards b gate r).isEmpty then
            sites := sites ++ (← unconditional b gate fuel r)
    return sites

def common (first : List Label) (rest : List (List Label)) :=
  first.filter fun k => rest.all (·.contains k)

theorem common_iff (first : List Label) (rest : List (List Label)) (k : Label) :
    k ∈ common first rest ↔ ∀ xs ∈ first :: rest, k ∈ xs := by
  simp [common,List.all_eq_true]

#print axioms common_iff

-- No provider is different from providers with no common label.
def labels (b : Blueprint) (gate : Addr → Option Gate) (p : Addr) : Result (List Label) := do
  let sites ← unconditional b gate b.length p
  let fields := sites.filterMap fun q => (b.lookup q).bind (·.properties.lookup "kind")
  let sources := (← fields.mapM (unconditional b gate b.length)).flatten
  let mut offered : List (List Data) := []
  for q in sources do
    let some m := b.lookup q | throw (pointer q ++ " missing tag")
    if let some v := m.source.get "const" then offered := [v] :: offered
    if let some v := m.source.get "enum" then
      let .arr vs := v | throw (pointer q ++ " expected enum array")
      offered := vs :: offered
  let groups ← offered.mapM fun vs => vs.mapM fun v => do
    let some k := scalar v.value | throw (pointer p ++ " expected scalar tag")
    return k
  let first :: rest := groups | return []
  let ks := common first rest
  if ks.isEmpty then throw (pointer p ++ " expected one kind const or enum")
  return ks

def matchesAt (ks : List Label) : Gate := fun root p =>
  let tag := (read? root (p ++ [.key "kind"])).join.bind scalar
  tag.any fun k => Kind.hit id k ks

def group {α : Type} (b : Blueprint) (gate : Addr → Option Gate)
    (object : α → Bool) (q : Addr) (ps : List (Addr × α)) :
    Result (List (Option Gate × Addr × α)) := do
  let bs ← ps.mapM fun (p,arm) => do
    let ks ← if object arm then labels b gate p else pure []
    return (ks,p,arm)
  if bs.all (·.1.isEmpty) then
    throw (pointer ((ps.head?.map Prod.fst).getD q) ++ " expected one kind const or enum")
  unless Kind.accepts id "kind" bs do throw (pointer q ++ " overlapping kind labels")
  return bs.map fun (ks,p) => (if ks.isEmpty then none else some (matchesAt ks),p)

theorem unique {α : Type} (bs : List (List Label × α)) (ok : Kind.accepts id "kind" bs = true)
    (root : Raw Nat) (p : Addr) :
    (bs.filter fun x => matchesAt x.1 root p).length ≤ 1 := by
  unfold matchesAt
  cases (read? root (p ++ [.key "kind"])).join.bind scalar with
  | none =>
    have empty : bs.filter (fun _ => false) = [] := List.filter_eq_nil_iff.mpr (by simp)
    simp [empty]
  | some k => exact ((Kind.exact_test id "kind" bs).mp ok).2 k

#print axioms unique

end Tags
end Checks.Blueprint.Contract
