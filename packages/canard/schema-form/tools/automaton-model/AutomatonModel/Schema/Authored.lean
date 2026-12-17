import AutomatonModel.Schema.Constraints

namespace AutomatonModel.Schema
open Engine

/-- Absence and an explicitly undefined value are distinct. -/
abbrev Present (α : Type) := Option (Option α)

abbrev Predicate := List Ref × (List Reading → GateAnswer)
abbrev FlagExpression := List Ref × (List Reading → Bool)

inductive Watch where
  | paths (reads : List Ref)
  | text (authored : String)

def Watch.reads : Watch → List Ref
  | .paths reads => reads
  | .text _ => []

inductive Departure where
  | enabled (value : Bool)
  | resolver (expression : Formula)

structure FieldControls where
  active : Present Predicate := none
  derived : Present Formula := none
  default : Present Formula := none
  watch : Present Watch := none
  injectTo : Present (List (Ref × Formula)) := none
  unsetOnInactive : Present Departure := none
  visible : Present FlagExpression := none
  readOnly : Present FlagExpression := none
  disabled : Present FlagExpression := none
  resetInteraction : Present FlagExpression := none
  inactiveValue : Present Tree := none

structure VirtualGroup where
  fields : List String := []
  controls : FieldControls := {}

structure Options where
  terminal : Present Bool := none
  omitEmpty : Present Bool := none
  omitTrailingEmpty : Present Bool := none
  propertyOrder : Present (List String) := none
  virtual : Present (List (String × VirtualGroup)) := none
  trim : Present Bool := none
  namedInputIsTerminal : Bool := false

structure Discriminator where
  propertyName : String
  mapping : List (Tree × Nat) := []

mutual
inductive Authored where
  | schema (keys : List Keyword)

inductive Keyword where
  | type (kinds : List Kind)
  | nullable (value : Bool)
  | properties (fields : List (String × Authored))
  | prefixItems (items : List Authored)
  | items (items : Authored)
  | legacyItems (items : List Authored)
  | additionalItems (items : Option Authored)
  | allOf (branches : List Authored)
  | if_ (test : Predicate)
  | then_ (schema : Authored)
  | else_ (schema : Authored)
  | oneOf (branches : List Authored)
  | anyOf (branches : List Authored)
  | discriminator (tag : Discriminator)
  | default (value : Option Tree)
  | constraint (entry : Constraint)
  | ref (path : String)
  | definitions (entries : List (String × Authored))
  | controls (controls : FieldControls) (fields : List (String × FieldControls) := [])
  | options (options : Options)
end

mutual
def Authored.weight : Authored → Nat
  | .schema keys => 1 + (keys.map Keyword.weight).sum
termination_by schema => sizeOf schema

def Keyword.weight (keyword : Keyword) : Nat :=
  match keyword with
  | .properties entries | .definitions entries =>
    1 + (entries.map fun entry => entry.2.weight).sum
  | .prefixItems items | .legacyItems items | .oneOf items | .anyOf items | .allOf items =>
    1 + (items.map Authored.weight).sum
  | .items child | .then_ child | .else_ child => child.weight + 1
  | .additionalItems (some child) => child.weight + 1
  | _ => 1
termination_by sizeOf keyword
decreasing_by
  all_goals try decreasing_tactic
  all_goals
    rename_i member
    obtain ⟨name, child⟩ := entry
    have smaller := List.sizeOf_lt_of_mem member
    simp only [Prod.mk.sizeOf_spec] at smaller
    simp only [Keyword.properties.sizeOf_spec, Keyword.definitions.sizeOf_spec]
    omega
end

structure Node where
  types : Option (List Kind) := none
  nullable : Bool := false
  properties : List (String × Authored) := []
  hasProperties : Bool := false
  fixed : List Authored := []
  hasPrefixItems : Bool := false
  items : Option Authored := none
  additional : Option Authored := none
  legacy : Option (List Authored) := none
  allOf : List Authored := []
  test : Option Predicate := none
  yes : Option Authored := none
  no : Option Authored := none
  oneOf : List Authored := []
  anyOf : List Authored := []
  discriminator : Option Discriminator := none
  default : Present Tree := none
  constraints : List Constraint := []
  ref : Option String := none
  definitions : List (String × Authored) := []
  controls : FieldControls := {}
  fields : List (String × FieldControls) := []
  options : Options := {}

def Node.gather (seen : Node) : Keyword → Node
  | .type kinds => { seen with types := some kinds }
  | .nullable value => { seen with nullable := value }
  | .properties fields => { seen with properties := fields, hasProperties := true }
  | .prefixItems items => { seen with fixed := items, hasPrefixItems := true }
  | .items items => { seen with items := some items }
  | .legacyItems items => { seen with legacy := some items }
  | .additionalItems tail => { seen with additional := tail }
  | .allOf branches => { seen with allOf := branches }
  | .if_ test => { seen with test := some test }
  | .then_ schema => { seen with yes := some schema }
  | .else_ schema => { seen with no := some schema }
  | .oneOf branches => { seen with oneOf := branches }
  | .anyOf branches => { seen with anyOf := branches }
  | .discriminator tag => { seen with discriminator := some tag }
  | .default value => { seen with default := some value }
  | .constraint entry => { seen with constraints := seen.constraints ++ [entry] }
  | .ref path => { seen with ref := some path }
  | .definitions entries => { seen with definitions := entries }
  | .controls controls fields => { seen with controls, fields }
  | .options options => { seen with options }

def Authored.view : Authored → Node
  | .schema keys => keys.foldl Node.gather {}

def Node.tuple (n : Node) : List Authored := n.legacy.getD n.fixed

def Node.hasArrayShape (n : Node) : Bool :=
  n.hasPrefixItems || n.legacy.isSome || n.items.isSome

def Node.tail (n : Node) : Option Authored :=
  if n.legacy.isSome then n.additional else n.items

end AutomatonModel.Schema
