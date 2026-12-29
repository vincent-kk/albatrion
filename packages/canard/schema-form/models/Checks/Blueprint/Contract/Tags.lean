import Checks.Blueprint.Contract.Graph

namespace Checks.Blueprint.Contract

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
local instance : DecidableEq Step := Schema.eqStep

abbrev Gate := Raw Nat → Addr → Bool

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

-- Follow direct references on the option and on its tag declaration.
-- An untagged arm has no provider. A present provider must be valid.
def labels (b : Blueprint) (p : Addr) : Result (List Label) := do
  let some n := b.lookup p | throw (pointer p ++ " missing branch")
  let fields := n.sites.filterMap fun q => (b.lookup q).bind (·.properties.lookup "kind")
  let sources := fields.flatMap fun q => ((b.lookup q).map Node.sites).getD []
  let mut offered := []
  for q in sources do
    let some m := b.lookup q | throw (pointer q ++ " missing tag")
    if let some v := m.source.get "const" then offered := [v] :: offered
    if let some v := m.source.get "enum" then
      let .arr vs := v | throw (pointer q ++ " expected enum array")
      offered := vs :: offered
  if offered.isEmpty then return []
  let [vs@(_::_)] := offered | throw (pointer p ++ " expected one kind const or enum")
  vs.mapM fun v => do
    let some k := scalar v.value | throw (pointer p ++ " expected scalar tag")
    return k

def matchesAt (ks : List Label) : Gate := fun root p =>
  let tag := (read? root (p ++ [.key "kind"])).join.bind scalar
  tag.any fun k => Kind.hit id k ks

def group (b : Blueprint) (q : Addr) (ps : List Addr) : Result (List (Option Gate × Addr)) := do
  let bs ← ps.mapM fun p => do return (← labels b p,p)
  if bs.all (·.1.isEmpty) then
    throw (pointer (ps.head?.getD q) ++ " expected one kind const or enum")
  unless Kind.accepts id "kind" bs do throw (pointer q ++ " overlapping kind labels")
  return bs.map fun (ks,p) => (if ks.isEmpty then none else some (matchesAt ks),p)

theorem unique (bs : List (List Label × Addr)) (ok : Kind.accepts id "kind" bs = true)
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
