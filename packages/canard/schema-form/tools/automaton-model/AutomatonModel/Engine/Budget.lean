import AutomatonModel.Engine.Places

namespace AutomatonModel.Engine
open Shape (Slot)

abbrev AuthoredRule := Nat × Nat

inductive PathStep where
  | property (key : String)
  | position (index : Nat)
  deriving DecidableEq, Ord, Repr

/-- A birth address is retained even when an array item changes position. -/
def typedPath (members : Slot → List Nat) : Slot → List PathStep
  | .root => []
  | .prop owner key => typedPath members owner ++ [.property key]
  | .item owner number => typedPath members owner ++ [.position ((members owner).idxOf number)]
  | .vacant owner index => typedPath members owner ++ [.position index]

structure Origin where
  lineage : List Lifetime
  address : List PathStep
  layer : Nat
  deriving DecidableEq, Repr

def Origin.earlier (a b : Origin) : Bool :=
  match compare a.address b.address with
  | .lt => true
  | .gt => false
  | .eq => a.layer ≤ b.layer

structure LineageCount where
  chain : Nat
  origin : Origin
  deriving DecidableEq, Repr

abbrev Ancestry := List (AuthoredRule × LineageCount)

def Ancestry.join (before after : Ancestry) : Ancestry :=
  after.foldl (fun ancestry (rule, new) =>
    let count := match ancestry.lookup rule with
      | none => new
      | some old =>
        ⟨max old.chain new.chain, if old.origin.earlier new.origin then old.origin else new.origin⟩
    (rule, count) :: ancestry.filter (·.1 != rule)) before

structure Reaction where
  rule : RuleId
  lineage : List Lifetime
  address : List PathStep
  deriving DecidableEq, Repr

structure Admission where
  reaction : Reaction
  count : LineageCount
  deriving DecidableEq, Repr

def Admission.group (entry : Admission) : Origin × AuthoredRule :=
  (entry.count.origin, entry.reaction.rule.2)

structure BudgetViolation where
  rule : RuleId
  origin : Origin
  chain : Bool
  spread : Bool
  deriving DecidableEq, Repr

/-- Both authored limits live here, including the seam for future recursive demands. -/
structure Budget where
  layer : Nat := 0
  history : List Admission := []
  lineage : List (List Lifetime × Ancestry) := []
  births : List ((Slot × List Lifetime) × Ancestry) := []

def Budget.chainLimit : Nat := 64

def Budget.spreadLimit : Nat := 512

def Budget.atLineage (budget : Budget) (lineage : List Lifetime) : Ancestry :=
  (budget.lineage.lookup lineage).getD []

def Budget.record (budget : Budget) (lineage : List Lifetime) (inherited : Ancestry) : Budget :=
  let joined := (budget.atLineage lineage).join inherited
  { budget with lineage := (lineage, joined) :: budget.lineage.filter (·.1 != lineage) }

def Budget.prepare (budget : Budget) (reaction : Reaction) : Admission :=
  let previous := (budget.atLineage reaction.lineage).lookup reaction.rule.2
  let origin := (previous.map LineageCount.origin).getD ⟨reaction.lineage, reaction.address, budget.layer⟩
  let chain := (previous.map LineageCount.chain).getD 0 + 1
  ⟨reaction, ⟨chain, origin⟩⟩

def countGroup (history : List Admission) (group : Origin × AuthoredRule) : Nat :=
  (history.filter (·.group == group)).length

private def Admission.errorOrder (a b : Admission) : Bool :=
  let (declaration, rule) := a.reaction.rule.2
  let (otherDeclaration, otherRule) := b.reaction.rule.2
  let order := match compare declaration otherDeclaration with
    | .eq => compare rule otherRule
    | different => different
  match order with
  | .lt => true
  | .gt => false
  | .eq => compare a.reaction.address b.reaction.address != .gt

def Budget.violations (budget : Budget) (proposed : List Admission) : List BudgetViolation :=
  (proposed.mergeSort Admission.errorOrder).filterMap fun entry =>
    let overChain := entry.count.chain > chainLimit
    let overSpread := countGroup budget.history entry.group + countGroup proposed entry.group > spreadLimit
    if overChain || overSpread then
      some ⟨entry.reaction.rule, entry.count.origin, overChain, overSpread⟩
    else none

/-- All requests use the ledger before the layer. No handler runs when that batch is refused. -/
def Budget.admit (budget : Budget) (reactions : List Reaction) : Except (List BudgetViolation) Budget :=
  if reactions.isEmpty then .ok budget else
  let batch := reactions.map budget.prepare
  let rejected := budget.violations batch
  if rejected.isEmpty then
    let advanced := batch.foldl (fun next e => next.record e.reaction.lineage [(e.reaction.rule.2, e.count)]) budget
    .ok { advanced with history := batch ++ budget.history, layer := budget.layer + 1 }
  else .error rejected

end AutomatonModel.Engine
