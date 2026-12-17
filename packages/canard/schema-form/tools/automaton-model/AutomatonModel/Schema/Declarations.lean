import AutomatonModel.Schema.Evidence
import AutomatonModel.Engine.WriteValues

namespace AutomatonModel.Schema
open Engine

abbrev SchemaPath := List String

inductive ConstructionProblem where
  | missingKind | staticTypeConflict | staticConstantConflict | invalidShape (reason : String)
  | inferredContainerUnion | unconstrainedAlternative | traversalLimit
  | ambiguousTag (property : String)
  | unresolvedReference (name : String) | recursiveReference (name : String)
  | inactiveValue | virtualControl (group : String) (key : String) | requiredVirtual (group : String)
  deriving DecidableEq, Repr

structure ConstructionError where
  path : SchemaPath
  problem : ConstructionProblem
  deriving DecidableEq, Repr

def rebaseRef (up : Nat) : Ref → Ref
  | .context key => .context key
  | .value n names => .value (up + n) names
  | .stored n names => .stored (up + n) names
  | .count n names => .count (up + n) names
  | .atValue n address => .atValue (up + n) address
  | .typeValue n address => .typeValue (up + n) address
  | .atCount n address => .atCount (up + n) address
  | .hostSource => .hostSource

structure Guard where
  up : Nat
  expected : Bool
  predicate : Predicate
  site : SchemaPath

def Guard.below (g : Guard) : Guard := { g with up := g.up + 1 }

private def evaluateGuards : List Guard → List Reading → GateAnswer
  | [], _ => .selected true
  | g :: rest, readings =>
    match g.predicate.2 (readings.take g.predicate.1.length) with
    | .threw => .threw
    | .selected enabled =>
      if enabled == g.expected then evaluateGuards rest (readings.drop g.predicate.1.length)
      else .selected false

private def readForTarget (target : Pattern) (selectsType : Bool) (up : Nat) (isIf : Bool) (read : Ref) : Ref :=
  match rebaseRef up read with
  | .value total path =>
    if selectsType && target.take (target.length - total) ++ path.map Step.name == target then
      if isIf && total == 0 && path.isEmpty then .hostSource else .stored total path
    else .value total path
  | .atValue total path =>
    if !selectsType then .atValue total path
    else if isIf && total == 0 && path.isEmpty then .hostSource
    else .typeValue total path
  | other => other

def combineGuards (guards : List Guard) (target : Pattern) (selectsType : Bool) : Option Predicate :=
  if guards.isEmpty then none
  else some (guards.flatMap (fun g => g.predicate.1.map (readForTarget target selectsType g.up (g.site.getLast? == some "if"))), evaluateGuards guards)

structure Position where
  pattern : Pattern := []
  path : SchemaPath := []
  vector : List (Nat × Nat) := []
  guards : List Guard := []
  itemStarts : List (Nat × Nat) := []
  fragment : Bool := false
  guardedFragment : Bool := false
  plain : Bool := false

def Position.child (position : Position) (edge : Step) (index : Nat) (path : SchemaPath) : Position :=
  { position with pattern := position.pattern ++ [edge], path := position.path ++ path
                  vector := position.vector ++ [(0, index)], guards := position.guards.map Guard.below
                  fragment := false, guardedFragment := false }

def Position.branch (position : Position) (keyword : String) (kind index : Nat)
    (guards : List Guard := []) (plain : Bool := false) : Position :=
  let path := if kind == 2 then [keyword] else [keyword, toString index]
  { position with path := position.path ++ path
                  vector := position.vector ++ [(kind, index)]
                  guards := position.guards ++ guards, fragment := true,
                  guardedFragment := position.guardedFragment || !guards.isEmpty,
                  plain := position.plain || plain }

structure Row where
  declaration : Declaration
  path : SchemaPath
  controls : FieldControls
  options : Options
  default : Present Tree
  constraints : Conjunction
  authoredAllOf : List Authored
  guardSites : List (SchemaPath × Bool)
  guards : List Guard
  ownerGuards : List Guard := []
  routes : List Step

private def FieldControls.keys (controls : FieldControls) (initial : Present Tree) : List SettingKey :=
  [(SettingKey.derived, controls.derived.isSome), (.default, controls.default.isSome || initial.isSome),
    (.departure, controls.unsetOnInactive.isSome), (.visible, controls.visible.isSome),
    (.readOnly, controls.readOnly.isSome), (.disabled, controls.disabled.isSome),
    (.resetInteraction, controls.resetInteraction.isSome), (.watch, controls.watch.isSome)].filterMap (fun (key, set) => if set then some key else none)

private def Options.keys (opts : Options) : List SettingKey :=
  [(SettingKey.terminal, opts.terminal.isSome), (.omitEmpty, opts.omitEmpty.isSome),
    (.omitTrailingEmpty, opts.omitTrailingEmpty.isSome), (.virtual, opts.virtual.isSome),
    (.propertyOrder, opts.propertyOrder.isSome), (.trim, opts.trim.isSome)].filterMap (fun (key, set) => if set then some key else none)

private def compileFormula (up : Nat) (f : Formula) : Formula :=
  ⟨f.reads.map (rebaseRef up), f.run⟩

private def initialFormula (tree : Tree) : Formula :=
  ⟨[], fun _ => if tree.containsCycle then .threw else .set tree.data.reading⟩

def FieldControls.rules (controls : FieldControls) (initial : Present Tree) (up : Nat) : List Rule :=
  let formula := controls.derived.join.map fun f =>
    Rule.mk .derived (compileFormula up f)
  let value := if controls.default.isSome then controls.default.join else initial.join.map initialFormula
  let seed := value.map fun f => Rule.mk .default (compileFormula up f)
  let handlers := (controls.injectTo.join.getD []).map fun (target, f) => Rule.mk (.inject (rebaseRef up target)) (compileFormula up f)
  let leaves := controls.unsetOnInactive.join.bind fun mode => match mode with
    | .enabled true => some ⟨.clear, ⟨[], fun _ => .keep⟩⟩
    | .enabled false => none
    | .resolver f => some ⟨.clear, compileFormula up f⟩
  formula.toList ++ seed.toList ++ handlers ++ leaves.toList

/-- Rows that supply settings carry a key even when it was explicitly undefined. -/
def makeRow (whereAt : Position) (node : Node) (kinds : Option (List Kind))
    (up : Nat := 0) (structural : Bool := true) : Row :=
  let controls := node.controls
  let routes := node.properties.map (Step.name ∘ Prod.fst) ++
    (List.range node.tuple.length).map Step.position ++ (if node.tail.isSome then [.item] else [])
  let flags := [(Flag.visible, controls.visible), (.readOnly, controls.readOnly), (.disabled, controls.disabled)].filterMap
    fun (flag, expression) => expression.join.map fun (reads, run) => (flag, reads.map (rebaseRef up), run)
  let reset := controls.resetInteraction.join.map fun (reads, run) => (reads.map (rebaseRef up), run)
  { declaration := {
      pattern := whereAt.pattern
      kind := Kind.nodeType (kinds.getD [.number])
      types := kinds.getD []
      active := combineGuards whereAt.guards whereAt.pattern node.types.isSome
      flags
      resetInteraction := reset
      rules := controls.rules node.default up
      origin := some {
        rank := ⟨whereAt.vector, 0⟩, expressionUp := up, itemStarts := whereAt.itemStarts
        structural, anchor := kinds.isSome, plainAlternative := whereAt.plain
        declaredKinds := node.explicitKinds
        output := ⟨node.options.omitEmpty.join, node.options.omitTrailingEmpty.join,
          node.options.propertyOrder.join⟩
        terminal := node.options.terminal.join
        namedInputIsTerminal := node.options.namedInputIsTerminal
        containerRoute := !routes.isEmpty || node.hasProperties || node.hasPrefixItems
        watch := (controls.watch.join.map Watch.reads).getD [] |>.map (rebaseRef up)
        settings := controls.keys node.default ++ node.options.keys } }
    path := whereAt.path, controls, options := node.options, default := node.default
    constraints := Conjunction.single node.constraints, authoredAllOf := node.allOf
    guardSites := whereAt.guards.map (fun g => (g.site, g.expected))
    guards := whereAt.guards
    routes }

end AutomatonModel.Schema
