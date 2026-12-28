import Checks.Blueprint.Contract.Tags

namespace Checks.Blueprint.Contract

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
local instance : DecidableEq Step := Schema.eqStep

-- The host compiles an original if pointer in the full document.
-- Its predicate receives only the reading at the current occurrence.
abbrev Validator := Data → Addr → Option (Raw Nat → Bool)

-- A shared source keeps its pointer. Each use supplies its own rank.
structure Site where
  ptr : Addr
  rank : List Nat
  deriving DecidableEq

def Site.under (base : List Nat) (s : Site) : Site := ⟨s.ptr,base ++ s.rank⟩

-- Data edges contribute depth to precedence. Fragment edges retain their order.
def Site.precedence (s : Site) := pairs s.rank
where
  pairs : List Nat → List Nat
    | k :: i :: rest => k :: (if k = 0 then 0 else i) :: pairs rest
    | rest => rest

namespace Parts

abbrev Part := Fragments.Part Gate Site
abbrev Plans := List (Addr × Part)
-- The second projection contains only declarations available before
-- sampling any guard. Active controls constrain presence after this read.
abbrev Planned := Part × List Site
abbrev Build := StateT (List (Addr × Planned)) (Except String)

def condition (plugin : Option Validator) (doc : Data) (p : Addr) :
    Result (Option Gate) := do
  let some request := plugin | return none
  let q := p ++ [.key "if"]
  let some test := request doc q | throw (pointer q ++ " no validator binding")
  return some (fun root path => test (read? root path).join)

def children (q : Addr) (xs : List Data) : List Addr :=
  (List.range xs.length).map fun i => q ++ [.index i]

-- Untagged alternatives must say how to select their contributions.
-- Each conditional wrapper owns its then and else. A successful whole
-- branch validation is never used to guess which fields to display.
def conditional (b : Blueprint) (p : Addr) : Bool :=
  match b.lookup p with
  | none => false
  | some n =>
    n.sites.any (fun q => (b.lookup q).any fun t => (t.source.get "if").isSome) &&
    n.sites.all fun q => (b.lookup q).any fun t =>
      match t.source with
      | .obj pairs => pairs.all fun (k,_) =>
        ["if","then","else","$ref","$defs","title","description","required"].contains k
      | _ => false

-- Prefix the cached local ranks once per fragment edge. A reference
-- contributes its target block before the local block at the same rank.
mutual
  def under (r : List Nat) : Part → Part
    | .site d => .site (d.under r)
    | .cond g a b => .cond g (under r a) (under r b)
    | .allOf ps => .allOf (blocks r ps)
    | .oneOf bs => .oneOf (choices r bs)
    | .anyOf bs => .anyOf (choices r bs)
  def blocks (r : List Nat) : List Part → List Part
    | [] => []
    | p :: ps => under r p :: blocks r ps
  def choices (r : List Nat) : List (Gate × Part) → List (Gate × Part)
    | [] => []
    | (g,p) :: ps => (g,under r p) :: choices r ps
end

def block (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (sub : List Nat → Addr → Build Planned) (p : Addr) : Build Planned := do
  let some n := b.lookup p | throw (pointer p ++ " missing declaration")
  let .obj pairs := n.source | throw (pointer p ++ " expected object")
  let mut parts : List Part := [.site ⟨p,[]⟩]
  let mut fixed : List (List Site) := [[⟨p,[]⟩]]
  for (k,v) in pairs do
    let q := p ++ [.key k]
    match k,v with
    | "if",_ =>
      if (n.source.get "then").isSome || (n.source.get "else").isSome then
        let some g ← liftM (condition plugin doc p) | continue
        let arm := fun key => if (n.source.get key).isSome then
          Prod.fst <$> sub [2,if key == "then" then 0 else 1] (p ++ [.key key])
          else pure (.allOf [])
        parts := .cond g (← arm "then") (← arm "else") :: parts
    | "allOf",.arr xs =>
      let ps ← (children q xs).zipIdx.mapM fun (a,i) => sub [1,i] a
      parts := .allOf (ps.map Prod.fst) :: parts
      fixed := (ps.flatMap Prod.snd) :: fixed
    | "anyOf",.arr xs | "oneOf",.arr xs =>
      let ps := children q xs
      let guards ← if (Tags.name n.source).isSome then liftM (Tags.group b q ps)
        else do
          unless ps.all (conditional b) do
            throw (pointer q ++ " expected conditional wrappers or kind discriminator")
          pure (ps.map fun a => ((fun _ _ => true : Gate),a))
      let choices ← guards.zipIdx.mapM fun ((g,a),i) => do
        return (g,(← sub [if k == "oneOf" then 3 else 4,i] a).1)
      parts := (if k == "oneOf" then .oneOf choices else .anyOf choices) :: parts
    | _,_ => pure ()
  return (.allOf parts.reverse,fixed.reverse.flatten)

-- A fragment gate decides whether that fragment contributes anything.
-- The same syntax on a field edge is instead tested by Schema.select.
def guards (b : Blueprint) (gate : Addr → Option Gate) (p : Addr) :=
  ((b.lookup p).map Node.sites).getD [] |>.filterMap gate

def guardAll (gs : List Gate) : Gate := fun r p => gs.all (fun g => g r p)

-- Reuse plans by source address. No occurrence readings enter the cache.
-- Only in-place edges consume this syntax bound. Child edges stay in b.
def plan (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) : Nat → Addr → Build Planned
  | 0,p => throw (pointer p ++ " cyclic in-place expansion outside contract")
  | fuel+1,p => do
    if let some part := (← get).lookup p then return part
    let some n := b.lookup p | throw (pointer p ++ " missing declaration")
    let sub := fun r q => do
      let (localPart,sites) ← plan b plugin doc gate fuel q
      let part := under r localPart
      let fixed := sites.map (Site.under r)
      match guards b gate q with
      | [] => pure (part,fixed)
      | gs => pure (Fragments.Part.cond (guardAll gs) part (.allOf []),[])
    let chunks ← n.sites.mapM (block b plugin doc sub)
    let planned : Planned := (.allOf (chunks.map Prod.fst),chunks.flatMap Prod.snd)
    modify fun known => (p,planned) :: known
    return planned

def preparePlans (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) : Result (List (Addr × Planned)) := do
  let visit := plan b plugin doc gate b.length
  let (_,plans) ← (b.forM fun (p,_) => do let _ ← visit p; pure ()).run []
  return plans

def expression (plans : Plans) (p : Addr) : Part :=
  (plans.lookup p).getD (.allOf [])

-- Lower once for each stored plan, before reading any occurrence.
def lowered (plans : Plans) : Plans :=
  plans.map fun (p,e) => (p,ActiveBranches.lower e)

theorem loweredAt (plans : Plans) :
    expression (lowered plans) = fun p => ActiveBranches.lower (expression plans p) := by
  funext p
  induction plans with
  | nil => rfl
  | cons head tail ih =>
    obtain ⟨q,e⟩ := head
    by_cases same : p = q
    · subst q; simp [expression,lowered]
    · simpa [expression,lowered,List.lookup,show (p == q) = false by simp [same]] using ih

-- Child edges extend the occurrence rank even on a recursive return.
-- Repeated items share a declaration rank. Their data indices order firings.
def graph (b : Blueprint) (plans : Plans) (check : Raw Nat → Addr → Site → Bool) :
    Schema Nat Site where
  roots := [⟨[],[]⟩]
  rank := some Site.precedence
  position := some Site.rank
  properties d := (((b.lookup d.ptr).map Node.properties).getD []).zipIdx.map fun ((k,p),i) =>
    (k,⟨p,d.rank ++ [0,i]⟩)
  items d i := (b.lookup d.ptr).toList.flatMap fun n =>
    (n.items i).map fun p => ⟨p,d.rank ++ [0,if i < n.initial.length then i else 0]⟩
  expand r p d :=
    (Fragments.compile (fun g => g r p) (check r p) (expression plans d.ptr)).sites.map
      (Site.under d.rank)

def schema (b : Blueprint) (plans : Plans) := graph b (lowered plans) (fun _ _ _ => true)

-- Lowering preserves every ordered list of contributions before ranking.
theorem sameGraph (b : Blueprint) (plans : Plans) (check : Raw Nat → Addr → Site → Bool) :
    schema b plans = graph b plans check := by
  unfold schema graph
  rw [loweredAt]
  congr 1
  funext r p d
  rw [ActiveBranches.sites,Fragments.independent _ _ (check r p)]

#print axioms sameGraph

end Parts
end Checks.Blueprint.Contract
