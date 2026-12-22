import Checks.Blueprint.Contract.Controls

namespace Checks.Blueprint.Contract

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Wave.Schema.Controls (Formula)
open Wave.Recurrence.Inject (Entries RootValue)

local instance : DecidableEq Step := Schema.eqStep

abbrev Model := Program Nat Addr Addr Addr (Engine.numeric Nat)
abbrev State := Engine.Frame Nat Addr Addr Addr (Engine.numeric Nat)
abbrev Expression := Addr → Formula Nat
abbrev Handler := Addr → Option Nat → RootValue Nat → Entries Nat

-- The schema pointer identifies the declaration. Each returned function
-- receives the actual occurrence. A JS closure is registered separately
-- at its owning schema object, never serialized as a JSON string.
structure Host where
  base : Addr → Wave.Schema.Interpretation Nat
  validator : Option Validator := none
  active : Addr → String → Option Gate := fun _ _ => none
  derived : Addr → String → Option Expression := fun _ _ => none
  inject : Addr → Option Handler := fun _ => none
  destination : Layout Addr → String → String → Destination Nat Addr := fun _ _ k => .field k
  permits : Layout Addr → String → String → Bool := fun _ _ _ => false

structure Binding where
  kinds : List Value.Kind
  fallback : Raw Nat
  gate : Option Gate
  expr : Option Expression
  handler : Option Handler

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
    | none => pure [.number,.string,.boolean,.null,.array,.object]
    | some (.arr []) => throw (pointer p ++ " empty type list")
    | some (.arr xs) => xs.mapM (kind p)
    | some x => do pure [← kind p x]
  let args ← members d p "controls"
  for (k,_) in args do
    unless ["active","derived","default","discriminator","fields","visible","disabled","readOnly"].contains k do
      throw (pointer (p ++ [.key "controls",.key k]) ++ " outside contract")
  let fallback := ((args.lookup "default") <|> d.get "default").map Data.value
  match fallback with
  | some (.array _) | some (.object _) => throw (pointer p ++ " expected a scalar default")
  | _ => pure ()
  let gate ← (args.lookup "active").mapM (Controls.active host.active p)
  let expr ← service p "derived" args host.derived
  return ⟨kinds,fallback,gate,expr,if location p then host.inject p else none⟩

-- Initial and subsequent interpretations share the host conversions.
-- Delay the initial lookup until the allowed kinds are actually queried.
def initialRule (base : Addr → Wave.Schema.Interpretation Nat)
    (allows : Addr → Value.Kind → Bool) (sites : Addr → List Addr) (p : Addr) :=
  {base p with allows := fun k =>
    (Wave.Schema.Declarations.joint (base p) allows (sites p)).allows k}

theorem afterSelection (base : Addr → Wave.Schema.Interpretation Nat)
    (allows : Addr → Value.Kind → Bool) (sites : Addr → List Addr) (p : Addr) (ds : List Addr) :
    Wave.Schema.Declarations.joint (initialRule base allows sites p) allows ds =
      Wave.Schema.Declarations.joint (base p) allows ds := rfl
#print axioms afterSelection

-- Identifiers are declaration pointers rather than function equality.
-- The effective keyword order comes from the same graph as field reading.
def compile (host : Host) (fuel : Nat) (doc : Data) : Result Model := do
  let b ← Controls.options (← Tags.expose (← prepare doc))
  let guards ← Controls.owners host.active b
  let bound ← b.mapM fun (p,n) => do return (p,← bind host p n.source)
  let lookup := fun p => bound.lookup p
  let plans ← Parts.preparePlans b host.validator doc (fun p => (lookup p).bind Binding.gate)
  let getExpr := fun p => (lookup p).bind Binding.expr
  let getBody := fun p => (lookup p).bind Binding.handler
  let active := Parts.schema b (plans.map fun (p,e) => (p,Controls.wrap (guards.lookup p) e.1))
  let graph := {active with fixed := fun d => ((plans.lookup d).map Prod.snd).getD []}
  let allows := fun d k => (lookup d).any fun a => a.kinds.contains k
  return {
    graph := graph
    fuel := fuel
    key := Address.key
    addr := Address.addr
    base := initialRule host.base allows graph.initialSites
    allows := allows
    fallback := fun x p => Wave.Schema.Graph.Evaluation.pick
      (fun d => (lookup d).bind Binding.fallback) (Schema.atSite x) p
    formula := fun d => (getExpr d).map fun _ => d
    handler := fun d => (getBody d).map fun _ => d
    expr := fun k d => ((getExpr d).map (fun f => f (Address.addr k))).getD ⟨[],fun _ => none⟩
    body := fun k d v root => ((getBody d).map (fun f => f (Address.addr k) v root)).getD []
    permits := host.permits
    destination := host.destination
    protect := fun _ _ _ => true }

end Checks.Blueprint.Contract
