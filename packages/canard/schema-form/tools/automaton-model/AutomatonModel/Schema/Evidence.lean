import AutomatonModel.Schema.Authored

namespace AutomatonModel.Schema
open Engine

def Tree.literalKind : Tree → Option Kind
  | .leaf (some (.num _)) => some .number
  | .leaf (some (.str _)) => some .string
  | .leaf (some (.bool _)) => some .boolean
  | .leaf (some .null) => some .null
  | _ => none

def Node.withNullable (node : Node) (kinds : List Kind) : List Kind :=
  Kind.normalize (if node.nullable then kinds ++ [.null] else kinds)

private def literalPool : Nat → Authored → List Tree
  | 0, _ => []
  | fuel + 1, schema =>
    let node := schema.view
    let own := node.constraints.flatMap fun c => match c with
      | .const value => [value]
      | .enum values => values
      | _ => []
    own ++ (node.allOf.filter (fun member => member.view.controls.active.join.isNone)).flatMap (literalPool fuel)

private def literalKinds (schema : Authored) (fuel : Nat) : Option (List Kind) :=
  let pool := literalPool fuel schema
  let kinds := pool.filterMap Tree.literalKind
  let concrete := kinds.eraseDups.filter (· != .null)
  if kinds.length != pool.length || pool.isEmpty || concrete.length > 1 then none
  else some kinds

def Node.explicitKinds (node : Node) : Option (List Kind) := node.types.map node.withNullable

def Node.hasChildren (node : Node) : Bool :=
  !node.properties.isEmpty || !node.tuple.isEmpty || node.tail.isSome

def Node.hasGating (node : Node) : Bool := (node.controls.active.join).isSome

private def mergeAlternatives (alternatives : List Authored) (readType : Authored → Option (List Kind)) :
    Option (List Kind) :=
  let ungated := alternatives.filter (fun option => !option.view.hasGating)
  let kinds := ungated.filterMap readType
  if ungated.isEmpty || kinds.length != ungated.length then none
  else some (Kind.normalize kinds.flatten)

private def conjoinAlternatives (one any : Option (List Kind)) : Option (List Kind) :=
  match one, any with
  | some a, some b => some (Kind.intersect a b)
  | some a, none | none, some a => some a
  | none, none => none

def declaredTypeEvidence : Nat → Authored → Option (List Kind)
  | 0, _ => none
  | fuel + 1, schema =>
    let node := schema.view
    let types := declaredTypeEvidence fuel
    let alternatives := conjoinAlternatives (mergeAlternatives node.oneOf types) (mergeAlternatives node.anyOf types)
    node.explicitKinds.or (alternatives.map node.withNullable)

/-- Type keywords in ungated alternatives have precedence over property shape and literal evidence. -/
def inferKinds (atRoot : Bool) (fuel : Nat) (schema : Authored) : Option (List Kind) :=
  let node := schema.view
  let inferred :=
    if atRoot then none
    else if node.hasProperties && node.hasArrayShape then some [.object, .array]
    else if node.hasProperties then some [.object]
    else if node.hasArrayShape then some [.array]
    else none
  (declaredTypeEvidence fuel schema).or ((inferred.or (literalKinds schema fuel)).map node.withNullable)

end AutomatonModel.Schema
