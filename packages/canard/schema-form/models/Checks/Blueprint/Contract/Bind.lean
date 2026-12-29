import Checks.Blueprint.Contract.Controls

namespace Checks.Blueprint.Contract

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Wave.Schema.Controls (Formula)
open Wave.Recurrence.Inject (Entries RootValue)

local instance : DecidableEq Step := Schema.eqStep

abbrev Model := Program Nat Site Addr Addr (Engine.numeric Nat)
abbrev State := Engine.Frame Nat Site Addr Addr (Engine.numeric Nat)
abbrev Expression := Addr → Formula Nat
abbrev Handler := Addr → Option Nat → RootValue Nat → Entries Nat

-- The schema pointer identifies the declaration. Each returned function
-- receives the actual occurrence. A JS closure is registered separately
-- at its owning schema object, never serialized as a JSON string.
structure Host where
  base : Addr → Wave.Schema.Interpretation Nat
  -- Include extra keys that only a host function can supply.
  extraKeys : List String := []
  validator : Option Validator := none
  active : Addr → String → Option Gate := fun _ _ => none
  derived : Addr → String → Option Expression := fun _ _ => none
  inject : Addr → Option Handler := fun _ => none
  destination : Layout Site → String → String → Destination Nat Site := fun _ _ k => .field k
  permits : Layout Site → String → String → Bool := fun _ _ _ => false

structure Binding where
  kinds : List Value.Kind
  fallback : Raw Nat
  gate : Option Gate
  expr : Option Expression
  handler : Option Handler
  omitEmpty : Option Bool
  trim : Option Bool
  terminal : Option Bool

def kind (p : Addr) : Data → Result Value.Kind
  | .str "number" => .ok .number
  | .str "string" => .ok .string
  | .str "boolean" => .ok .boolean
  | .str "null" => .ok .null
  | .str "object" => .ok .object
  | .str "array" => .ok .array
  | _ => .error (pointer p ++ " unsupported type")

def service {α : Type} (p : Addr) (k : String) (args : List (String × Data))
    (resolve : Addr → String → Option α) : Result (Option α) := do
  let some arg := args.lookup k | return none
  let loc := pointer (p ++ [.key "controls",.key k])
  let .str s := arg | throw (loc ++ " expected a string")
  let some f := resolve p s | throw (loc ++ " no host binding")
  return some f

def bind (host : Host) (p : Addr) (d : Data) : Result Binding := do
  let kinds ← match d.get "type" with
    | none => pure Value.Kind.all
    | some (.arr []) => throw (pointer p ++ " empty type list")
    | some (.arr xs) => xs.mapM (kind p)
    | some x => do pure [← kind p x]
  let args ← members d p "controls"
  for (k,_) in args do
    unless ["active","derived","default","discriminator","fields","visible","disabled","readOnly"].contains k do
      throw (pointer (p ++ [.key "controls",.key k]) ++ " outside contract")
  let fallback := (args.lookup "default") <|> d.get "default"
  match fallback with
  | some (.arr (_ :: _)) | some (.obj (_ :: _)) =>
    throw (pointer p ++ " expected a scalar or empty container default")
  | _ => pure ()
  -- Literal true needs no predicate, including on a fragment edge.
  let gate ← match args.lookup "active" with
    | some (.bool true) => pure none
    | other => other.mapM (Controls.active host.active p)
  let expr ← service p "derived" args host.derived
  let opts ← members d p "options"
  let flag := fun k => match opts.lookup k with
    | some (.bool v) => some v
    | _ => none
  return ⟨kinds,fallback.map Data.value,gate,expr,(if location p then host.inject p else none),
    flag "omitEmpty",flag "omitTrailingEmpty",flag "terminal"⟩

-- A controls.fields provider contributes at the owner's rank without
-- adding a graph edge or a child type. Paths resolve from that owner.
def childControl (host : Host) (d : Addr) (v : Data) : Result Binding := do
  let b ← bind host d (.obj [("controls",v)])
  return {b with
    gate := b.gate.map fun g r p => g r p.dropLast
    expr := b.expr.map fun f p => f p.dropLast
    handler := (host.inject d).map fun f p => f p.dropLast}

def providers (fields : List (Addr × Addr × Binding)) (d : Site) : List Site :=
  fields.filterMap fun (target,ptr,c) =>
    if target == d.ptr && (c.fallback.isSome || c.expr.isSome || c.handler.isSome) then
      some ⟨ptr,d.rank.dropLast.dropLast,d.scope,none⟩
    else none

-- Initial and subsequent interpretations share the host conversions.
-- Delay the initial lookup until the allowed kinds are actually queried.
def initialRule (base : Addr → Wave.Schema.Interpretation Nat)
    (allows : Site → Value.Kind → Bool) (sites : Addr → List Site) (p : Addr) :=
  {base p with allows := fun k =>
    (Wave.Schema.Declarations.joint (base p) allows (sites p)).allows k}

theorem afterSelection (base : Addr → Wave.Schema.Interpretation Nat)
    (allows : Site → Value.Kind → Bool) (sites : Addr → List Site) (p : Addr) (ds : List Site) :
    Wave.Schema.Declarations.joint (initialRule base allows sites p) allows ds =
      Wave.Schema.Declarations.joint (base p) allows ds := rfl
#print axioms afterSelection

-- Rank the winning handler, then its numeric positions. Stability leaves
-- ties in layout preorder. Entries within a firing stay together.
def itemIndices (p : Addr) := p.filterMap fun
  | .index i => some i
  | .key _ => none

def sourceOrder (has : Addr → Bool) (x : Layout Site) : List Addr :=
  let tagged := (x.getD []).map fun (p,ds) =>
    let winner := ds.reverse.find? fun d => d.offers && has d.ptr
    (p,(winner.map Site.rank).getD [],itemIndices p)
  (Schema.ranked tagged fun a b =>
    if a.2.1 == b.2.1 then decide (a.2.2 ≤ b.2.2) else decide (a.2.1 ≤ b.2.1)).map Prod.fst

theorem sourcePermutation (has : Addr → Bool) (x : Layout Site) :
    (sourceOrder has x).Perm (Schema.pathsOf x) := by
  unfold sourceOrder
  apply List.Perm.trans (List.Perm.map Prod.fst (Schema.perm_ranked _ _))
  simp [Schema.pathsOf,List.map_map,Function.comp_def]

#print axioms sourcePermutation

structure Compiled where
  program : Model
  first : Schema Nat Site

-- Identifiers are declaration pointers rather than function equality.
-- The effective keyword order comes from the same graph as field reading.
def compileInput (host : Host) (fuel : Nat) (doc : Data) : Result Compiled := do
  let declared ← Tags.expose (← prepare doc)
  let b ← Controls.options declared
  -- The form has a permanent root. Check its own reference chain only.
  -- A conditional fragment contributes declarations to that root.
  for site in ((b.lookup []).map Node.sites).getD [] do
    let guardValue := (b.lookup site).bind fun n =>
      (n.source.get "controls").bind (·.get "active")
    match guardValue with
    | some (.bool false) | some (.str _) =>
      throw (pointer (site ++ [.key "controls",.key "active"]) ++ " cannot disable the root")
    | _ => pure ()
  let fields ← (← Controls.owners b).mapM fun (target,d,v) => do
    return (target,d,← childControl host d v)
  let direct ← b.mapM fun (p,n) => do return (p,← bind host p n.source)
  let bound := direct ++ fields.map Prod.snd
  let lookup := fun p => bound.lookup p
  -- Settings are optional offers. Type constraints, child edges and
  -- activation guards still use every applicable declaration.
  let settings := fun (d : Site) => if d.offers then lookup d.ptr else none
  let gate := fun p => (lookup p).bind Binding.gate
  let getExpr := fun p => (lookup p).bind Binding.expr
  let getBody := fun p => (lookup p).bind Binding.handler
  let kinds := fun p => ((lookup p).map Binding.kinds).getD []
  let plans ← Parts.preparePlans b host.validator doc gate kinds
  let active := Parts.graph b plans kinds
  let fixed := plans.map fun (p,e) => (p,Parts.resolve kinds none e)
  let gates := b.map fun (p,_) =>
    let parent := fields.filterMap fun (q,_,c) => if q == p then c.gate else none
    let own := Parts.guards b gate p
    (p,Controls.enabled parent own,parent.isEmpty && own.isEmpty)
  -- Resolve terminal with the same precedence for child admission
  -- and public projection. Skip lookups if no site sets the option.
  let terminal : List Site → Bool := if bound.any (fun e => e.2.terminal.isSome) then
    fun ds => ((ds.filterMap fun d => (settings d).bind Binding.terminal).getLast?).getD false
    else fun _ => false
  let graph := {active with
    terminal := terminal
    enabled := fun r p d => (gates.lookup d.ptr).all fun g => g.1 r p
    expand := fun r p d => providers fields d ++ active.expand r p d
    fixed := fun d => providers fields d ++
      ((fixed.lookup d.ptr).getD []).map (Site.under d.rank d.scope)}
  let first := {graph with
    enabled := fun _ _ d => (gates.lookup d.ptr).all Prod.snd
    expand := fun _ _ d => graph.fixed d}
  let program : Model := {
    graph := graph
    output := some {
      keys := ((declared.flatMap fun e => e.2.properties.map Prod.fst) ++ host.extraKeys).eraseDups
      options := fun ds =>
        let applied := ds.filterMap settings
        let last := fun (field : Binding → Option Bool) => (applied.filterMap field).getLast?
        ⟨last Binding.omitEmpty,(last Binding.trim).getD false,
          terminal ds⟩ }
    fuel := fuel
    order := if bound.any (fun t => t.2.handler.isSome) then
      sourceOrder (fun p => (getBody p).isSome) else Schema.pathsOf
    key := Address.key
    addr := Address.addr
    base := initialRule host.base graph.allows graph.initialSites
    fallback := fun x p => Wave.Schema.Graph.Evaluation.pick
      (fun d => (settings d).bind Binding.fallback) (Schema.atSite x) p
    formula := fun d => ((settings d).bind Binding.expr).map fun _ => d.ptr
    handler := fun d => ((settings d).bind Binding.handler).map fun _ => d.ptr
    expr := fun k d => ((getExpr d).map (fun f => f (Address.addr k))).getD ⟨[],fun _ => none⟩
    body := fun k d v root => ((getBody d).map (fun f => f (Address.addr k) v root)).getD []
    permits := host.permits
    destination := host.destination
    protect := fun _ _ _ => true }
  return ⟨program,first⟩

def compile (host : Host) (fuel : Nat) (doc : Data) : Result Model :=
  (compileInput host fuel doc).map Compiled.program

end Checks.Blueprint.Contract
