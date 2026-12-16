import AutomatonModel.Schema.RankProofs

namespace AutomatonModel.Schema
open Engine

private def failAt (whereAt : Position) (problem : ConstructionProblem) : Except ConstructionError α :=
  .error ⟨whereAt.path, problem⟩

private def firstVirtualError (name : String) (group : VirtualGroup) : Option ConstructionProblem :=
  let disallowed := [("default", group.controls.default.isSome), ("derived", group.controls.derived.isSome),
    ("injectTo", group.controls.injectTo.isSome), ("unsetOnInactive", group.controls.unsetOnInactive.isSome)]
  if group.controls.inactiveValue.isSome then some .inactiveValue else
  (disallowed.find? (·.2)).map (fun entry => .virtualControl name entry.1)

private def internalRead : Ref → Bool
  | .stored _ _ | .hostSource | .typeValue _ _ => true
  | _ => false

private def validateReads (position : Position) (reads : List Ref) : Except ConstructionError Unit :=
  if reads.any internalRead then
    failAt position (.invalidShape "source reads are reserved for type-selecting conditions")
  else pure ()

private def validateControlReads (position : Position) (controls : FieldControls) :
    Except ConstructionError Unit := do
  let tests := [controls.visible, controls.readOnly, controls.disabled, controls.resetInteraction]
  let reads := (controls.active.join.toList.flatMap Prod.fst) ++
    (tests.flatMap fun test => test.join.toList.flatMap Prod.fst) ++
    (controls.derived.join.toList ++ controls.default.join.toList ++
      (controls.injectTo.join.getD []).map Prod.snd).flatMap Formula.reads ++
    (controls.watch.join.toList.flatMap Watch.reads)
  validateReads position reads
  if let some (.resolver resolve) := controls.unsetOnInactive.join then
    validateReads position resolve.reads

private def validateKeywords (position : Position) (node : Node) : Except ConstructionError Unit := do
  if node.controls.inactiveValue.isSome then failAt position .inactiveValue
  validateControlReads { position with path := position.path ++ ["controls"] } node.controls
  validateReads { position with path := position.path ++ ["if"] } (node.test.toList.flatMap Prod.fst)
  for (name, controls) in node.fields do
    let here := { position with path := position.path ++ ["controls", "fields", name] }
    if controls.inactiveValue.isSome then failAt here .inactiveValue
    validateControlReads here controls
  for (name, group) in node.options.virtual.join.getD [] do
    let here := { position with path := position.path ++ ["options", "virtual", name] }
    if let some problem := firstVirtualError name group then failAt here problem
    validateControlReads here group.controls
    if node.constraints.any (fun c => match c with | .required keys => keys.contains name | _ => false)
      then failAt here (.requiredVirtual name)
  if node.types.any (fun kinds => kinds.isEmpty || kinds.contains .union) then
    failAt position (.invalidShape "type must name at least one concrete kind")
  if node.legacy.isSome && (node.hasPrefixItems || node.items.isSome) then
    failAt position (.invalidShape "a legacy items tuple cannot also declare prefixItems or homogeneous items")
  if node.constraints.any (fun c => match c with | .multipleOf n => n ≤ 0 | _ => false) then
    failAt position (.invalidShape "multipleOf must be positive")
  if node.types.any (fun kinds =>
    !node.properties.isEmpty && !kinds.contains .object ||
    (!node.tuple.isEmpty || node.tail.isSome) && !kinds.contains .array) then
    failAt position (.invalidShape "properties and array templates need a compatible kind")

private def referencePath (reference : String) : Option SchemaPath :=
  if reference == "#" then some []
  else if reference.startsWith "#/" then
    some (((reference.drop 2).toString.splitOn "/").map (fun token =>
      (token.replace "~1" "/").replace "~0" "~"))
  else none

private def locate (schema : Authored) : SchemaPath → Option Authored
  | [] => some schema
  | "then" :: rest => schema.view.yes.bind (fun child => locate child rest)
  | "else" :: rest => schema.view.no.bind (fun child => locate child rest)
  | "additionalItems" :: rest => schema.view.additional.bind (fun child => locate child rest)
  | "items" :: rest =>
    let node := schema.view
    match node.legacy with
    | none => node.items.bind (fun child => locate child rest)
    | some prefixItems =>
      match rest with
      | [] => none
      | name :: path => do
        let child ← name.toNat?.bind (prefixItems[·]?)
        locate child path
  | key :: name :: rest => do
    let node := schema.view
    let child ← match key with
      | "properties" => node.properties.lookup name
      | "$defs" | "definitions" => node.definitions.lookup name
      | "allOf" => name.toNat?.bind (node.allOf[·]?)
      | "oneOf" => name.toNat?.bind (node.oneOf[·]?)
      | "anyOf" => name.toNat?.bind (node.anyOf[·]?)
      | "prefixItems" => name.toNat?.bind (node.fixed[·]?)
      | _ => none
    locate child rest
  | [_] => none

private def authoredChildren (node : Node) : List (SchemaPath × Authored) :=
  let named := node.properties.map fun (key, child) => (["properties", key], child)
  let defined := node.definitions.map fun (key, child) => (["$defs", key], child)
  let indexed := fun keyword (children : List Authored) => children.zipIdx.map fun (child, index) =>
    ([keyword, toString index], child)
  let optional := fun keyword (child : Option Authored) => child.toList.map (fun schema => ([keyword], schema))
  named ++ defined ++ indexed "prefixItems" node.fixed ++ indexed "items" (node.legacy.getD []) ++
    indexed "allOf" node.allOf ++ indexed "oneOf" node.oneOf ++ indexed "anyOf" node.anyOf ++
    optional "items" node.items ++ optional "additionalItems" node.additional ++
    optional "then" node.yes ++ optional "else" node.no

private def validateAuthored : Nat → Position → Authored → Except ConstructionError Unit
  | 0, position, _ => failAt position .traversalLimit
  | fuel + 1, position, schema => do
    let view := schema.view
    validateKeywords position view
    for (path, child) in authoredChildren view do
      validateAuthored fuel { position with path := position.path ++ path } child

private def withoutActive (schema : Authored) : Authored :=
  match schema with
  | .schema keys =>
    let view := schema.view
    .schema (keys ++ [.controls { view.controls with active := none } view.fields])

private def throughReferences (resource : Authored) : Nat → Authored → List Authored
  | 0, _ => []
  | fuel + 1, schema =>
    let target := schema.view.ref.bind referencePath |>.bind (locate resource)
    schema :: target.toList.flatMap (throughReferences resource fuel)

private def tagValues (resource : Authored) (fuel : Nat) (name : String) (branch : Authored) : List Tree :=
  (throughReferences resource fuel branch).flatMap fun occurrence =>
    (occurrence.view.properties.lookup name).toList.flatMap fun property =>
      (throughReferences resource fuel property).flatMap fun resolved =>
        resolved.view.constraints.flatMap fun constraint => match constraint with
          | .const value => [value]
          | .enum values => values
          | _ => []

private def readTag (site : SchemaPath) (tag : Discriminator) (index : Nat) (inferred : List Tree) : Option Guard :=
  let values := (tag.mapping.filter (·.2 == index)).map Prod.fst ++ inferred
  if values.isEmpty then none else some ⟨0, true,
    ⟨[.value 0 [tag.propertyName]], fun r =>
      .selected (values.any (literalEq (.leaf (r.headD none))))⟩, site⟩

private def childControls (whereAt : Position) (node : Node) (edge : Step) (index : Nat)
    (path : SchemaPath) : List Row :=
  if !whereAt.fragment then [] else
  let overlay := { whereAt.child edge index path with vector := whereAt.vector }
  [makeRow overlay { controls := { node.controls with active := none } } none 1 false]

private def fieldRows (whereAt : Position) (node : Node) : List Row :=
  node.fields.map fun (name, controls) =>
    let child := whereAt.child (.name name) 0 ["controls", "fields", name]
    let guards := controls.active.join.toList.map (fun predicate => ⟨1, true, predicate, child.path ++ ["active"]⟩)
    let row := makeRow { child with vector := whereAt.vector } { controls := controls } none 1 false
    { row with ownerGuards := if guards.isEmpty then [] else child.guards ++ guards }

private def validateTags (site : Position) (resource : Authored) (fuel : Nat) (node : Node) :
    Except ConstructionError Unit := do
  if let some tag := node.discriminator then
    let mut seen : List (Tree × (String × Nat)) := []
    for (keyword, alternatives) in [("oneOf", node.oneOf), ("anyOf", node.anyOf)] do
      for (branch, index) in alternatives.zipIdx do
        let explicit := (tag.mapping.filter (·.2 == index)).map Prod.fst
        let inferred := tagValues resource fuel tag.propertyName branch
        for value in explicit ++ inferred do
          if seen.any (fun (earlier, owner) => owner != (keyword, index) && literalEq earlier value) then
            failAt { site with path := site.path ++ [keyword, toString index, "discriminator"] }
              (.ambiguousTag tag.propertyName)
          seen := (value, (keyword, index)) :: seen

private def tagRows (whereAt : Position) (node : Node) (resource : Authored) (fuel : Nat) : List Row :=
  match node.discriminator with
  | none => []
  | some tag =>
    if node.properties.any (·.1 == tag.propertyName) then [] else
    let values := tag.mapping.map Prod.fst ++
      (node.oneOf ++ node.anyOf).flatMap (tagValues resource fuel tag.propertyName)
    let kinds := Kind.normalize (values.filterMap Tree.literalKind)
    if kinds.isEmpty then [] else
      let child := whereAt.child (.name tag.propertyName) node.properties.length ["discriminator", tag.propertyName]
      let copy := makeRow child {} (some kinds)
      [{ copy with declaration := { copy.declaration with
        origin := copy.declaration.origin.map (fun origin => { origin with tagCopy := true }) } }]

/-- The traversal counts authored depth and follows only acyclic reference paths. -/
private def collect : Nat → Authored → List SchemaPath → Position → Authored → Except ConstructionError (List Row)
  | 0, _, _, position, _ => failAt position .traversalLimit
  | fuel + 1, resource, trail, position, schema => do
    let node := schema.view
    validateTags position resource fuel node
    let guards := position.guards ++ (node.controls.active.join.toList.map (fun p => ⟨0, true, p, position.path ++ ["controls", "active"]⟩))
    let guardedFragment := position.guardedFragment || (position.fragment && node.hasGating)
    let here := { position with guards, guardedFragment }
    let model := if here.fragment && node.hasChildren then
      { node with controls := {
          node.controls with
          derived := none, default := none, watch := none, injectTo := none, unsetOnInactive := none
          visible := none, readOnly := none, disabled := none, resetInteraction := none } }
      else node
    let kinds := if here.guardedFragment then none
      else inferKinds here.pattern.isEmpty (fuel + 1) schema
    if kinds == some [] then failAt here .staticTypeConflict
    if node.types.isNone && kinds.any (fun inferred =>
      (inferred.contains .object || inferred.contains .array) && (inferred.filter (· != .null)).length > 1) then
      failAt here .inferredContainerUnion
    let mut rows := []
    if let some path := node.ref then
      let reference := { here with path := here.path ++ ["$ref", path] }
      let some steps := referencePath path | failAt reference (.unresolvedReference path)
      let name := steps.getLastD path
      if trail.contains steps then failAt reference (.recursiveReference name)
      let some target := locate resource steps | failAt reference (.unresolvedReference name)
      let target := if node.controls.active.isSome then withoutActive target else target
      let targetRows ← collect fuel resource (steps :: trail) { reference with path := steps } target
      rows := rows ++ targetRows
    let structural := !here.fragment && (node.ref.isNone || kinds.isSome || node.hasChildren)
    rows := rows ++ [makeRow here model kinds 0 structural] ++ fieldRows here node ++ tagRows here node resource fuel
    for ((name, child), index) in node.properties.zipIdx do
      let atChild := here.child (.name name) index ["properties", name]
      let emitted ← collect fuel resource trail atChild child
      rows := rows ++ childControls here node (.name name) index ["properties", name] ++ emitted
    for (child, index) in node.tuple.zipIdx do
      let keyword := if node.legacy.isSome then "items" else "prefixItems"
      let atChild := here.child (.position index) index [keyword, toString index]
      let emitted ← collect fuel resource trail atChild child
      rows := rows ++ childControls here node (.position index) index [keyword, toString index] ++ emitted
    if let some child := node.tail then
      let keyword := if node.legacy.isSome then "additionalItems" else "items"
      let scope := { here with itemStarts := here.itemStarts ++ [(here.pattern.length, node.tuple.length)] }
      let emitted ← collect fuel resource trail (scope.child .item 0 [keyword]) child
      rows := rows ++ childControls scope node .item 0 [keyword] ++ emitted
    for (child, index) in node.allOf.zipIdx do
      rows := rows ++ (← collect fuel resource trail (here.branch "allOf" 1 index) child)
    if let some test := node.test then
      if let some child := node.yes then
        rows := rows ++ (← collect fuel resource trail (here.branch "then" 2 0 [⟨0, true, test, here.path ++ ["if"]⟩]) child)
      if let some child := node.no then
        rows := rows ++ (← collect fuel resource trail (here.branch "else" 2 1 [⟨0, false, test, here.path ++ ["if"]⟩]) child)
    for (branches, keyword, rank) in [(node.oneOf, "oneOf", 3), (node.anyOf, "anyOf", 4)] do
      for (child, index) in branches.zipIdx do
        let guard := node.discriminator.bind fun tag =>
          readTag (here.path ++ ["discriminator", keyword, toString index]) tag index
            (tagValues resource fuel tag.propertyName child)
        let plain := guard.isNone && !child.view.hasGating
        if plain && kinds.isNone && !here.fragment && node.ref.isNone &&
            child.view.ref.isNone && (declaredTypeEvidence fuel child).isNone then
          failAt (here.branch keyword rank index) .unconstrainedAlternative
        let emitted ← collect fuel resource trail (here.branch keyword rank index guard.toList plain) child
        if node.discriminator.isNone || guard.isSome || child.view.hasGating then
          rows := rows ++ emitted
    return rows

private def bindOwnerGuards (rows : List Row) : List Row :=
  let owners := rows.filter fun row => !row.ownerGuards.isEmpty
  rows.map fun row =>
    let declaration := row.declaration
    let inherited := (owners.filter fun source => source.declaration.matches declaration.pattern)
      |>.flatMap (·.ownerGuards)
    if inherited.isEmpty then row else
      let active := combineGuards (row.guards ++ inherited) declaration.pattern
        (declaration.origin.any (·.declaredKinds.isSome))
      { row with declaration := { declaration with active } }

private def constantLiterals (row : Row) : List Tree :=
  row.constraints.clauses.filterMap fun c => match c with | .const value => some value | _ => none

private def validateRows (rows : List Row) : Except ConstructionError Unit := do
  for row in rows do
    let pattern := row.declaration.pattern
    let shared := rows.filter fun other => other.declaration.matches pattern
    if !shared.any (·.declaration.anchor) then throw ⟨row.path, .missingKind⟩
    let admittance := shared.filter (·.declaration.admitsPlace)
    let mandatory := shared.filter (fun candidate => candidate.declaration.origin.all (! ·.plainAlternative) &&
      admittance.all (fun holder => candidate.guardSites.all holder.guardSites.contains))
    let literals := mandatory.flatMap constantLiterals
    if literals.head?.any (fun first => !literals.all (literalEq first)) then
      throw ⟨row.path, .staticConstantConflict⟩
    let conflicts := mandatory.filterMap (fun r => r.declaration.origin.bind (·.declaredKinds))
    if let first :: rest := conflicts then
      if (rest.foldl Kind.intersect first).isEmpty then
        throw ⟨row.path, .staticTypeConflict⟩
    let virtualNames := shared.flatMap (fun candidate => (candidate.options.virtual.join.getD []).map Prod.fst)
    let required := row.constraints.clauses.flatMap fun c => match c with | .required keys => keys | _ => []
    if let some name := required.find? virtualNames.contains then
      throw ⟨row.path ++ ["required", name], .requiredVirtual name⟩

structure Compiled where
  form : Form
  rows : List Row
  wellFormed : form.WellFormed
  declarationsMatch : form.declarations = rows.map (·.declaration)
  strictRanks : List.Pairwise (fun a b => compare a.rank b.rank = .lt) rows

/-- Construction reports authored errors with their schema path. -/
def compile (schema : Authored) (limit : Nat := 64) : Except ConstructionError Compiled := do
  let root := schema.view
  let budget := (schema.weight + 1) * (root.definitions.length + schema.weight + 2)
  validateAuthored (schema.weight + 1) {} schema
  let rows ← collect budget schema [] {} schema
  let ordered := rankRows (bindOwnerGuards rows)
  validateRows ordered
  let form : Form := { declarations := ordered.map (·.declaration), limit }
  if wellFormed : form.WellFormed then
    return ⟨form, ordered, wellFormed, rfl, rankRows_strict (bindOwnerGuards rows)⟩
  else throw ⟨[], .invalidShape "root, parent kind or positive equation limit is missing"⟩

def Compiled.selectedRows (compiled : Compiled) (ids : List Nat) : List Row :=
  (compiled.rows.zipIdx.filter (fun (_, id) => ids.contains id)).map Prod.fst

def Compiled.settingRow (compiled : Compiled) (p : Place) (key : SettingKey) : Option Row :=
  (compiled.form.settingWinner p.selected key).bind (compiled.rows[·]?)

def Compiled.callbackConstraints (compiled : Compiled) (p : Place) : CallbackConstraints :=
  let selected := compiled.selectedRows p.selected
  let constraints := selected.foldl (fun combined row => combined.conjoin row.constraints) ({} : Conjunction)
  constraints.callback ((selected.flatMap (·.authoredAllOf)).map (·.view.constraints))

structure CallbackSchema where
  types : List Kind
  nullable : Bool
  constraints : CallbackConstraints
  settings : List (SettingKey × Nat)
  layoutRow : Option Nat
  authoredAllOf : List Authored

def Compiled.callbackSchema (compiled : Compiled) (p : Place) : CallbackSchema :=
  let keys := [SettingKey.derived, .default, .departure, .visible, .readOnly, .disabled,
    .resetInteraction, .terminal, .omitEmpty, .omitTrailingEmpty, .virtual, .propertyOrder, .watch, .trim]
  { types := p.accepted
    nullable := p.accepted.contains .null
    constraints := compiled.callbackConstraints p
    layoutRow := (compiled.form.kindAnchor p.selected).map Prod.fst
    authoredAllOf := (compiled.selectedRows p.selected).flatMap (·.authoredAllOf)
    settings := keys.filterMap fun key => (compiled.form.settingWinner p.selected key).map (key, ·) }

theorem compile_wellFormed (schema : Authored) (limit : Nat) (compiled : Compiled)
    (_success : compile schema limit = .ok compiled) : compiled.form.WellFormed :=
  compiled.wellFormed

end AutomatonModel.Schema
