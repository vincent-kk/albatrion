import AutomatonModel.Engine.Inputs

namespace AutomatonModel.Engine
open Shape (Slot)

/-- Reachability consumes each discovered row once, including when a read closes a cycle. -/
private def visitRows (deps : Array (List Nat)) (pending reached : List Nat) : List Nat :=
  match _found : pending.find? (fun n => reached.contains n) with
  | none => reached
  | some row =>
    visitRows deps (pending.erase row) ((reached ++ deps[row]?.getD []).eraseDups)
termination_by pending.length
decreasing_by
  have member := List.mem_of_find?_eq_some _found
  have nonempty := List.length_pos_of_mem member
  rw [List.length_erase_of_mem member]
  omega

def reachable (deps : Array (List Nat)) (start : Nat) : List Nat :=
  visitRows deps (List.range deps.size) [start]

/-- Mutually reachable rows form a component. The first ready component precedes its readers. -/
def components (deps : Array (List Nat)) : Option (List (List Nat)) := do
  let ids := List.range deps.size
  if deps.all List.isEmpty then return ids.map (fun i => [i])
  let reach := deps.mapIdx (fun i _ => reachable deps i)
  let groups := ids.foldl (fun groups i =>
    if groups.any (·.contains i) then groups else
      let group := ids.filter fun j =>
        (reach[i]?.getD []).contains j && (reach[j]?.getD []).contains i
      groups ++ [group]) []
  let mut remaining := groups
  let mut ordered := []
  for _ in groups do
    let next ← remaining.find? fun group =>
      group.all fun i => (deps[i]?.getD []).all fun j =>
        group.contains j || ordered.any (·.contains j)
    remaining := remaining.erase next
    ordered := ordered ++ [next]
  pure ordered

def Ref.target (base : Slot) : Ref → Option Slot
  | .context _ => none
  | .hostSource => some base
  | .atValue up path | .atCount up path | .typeValue up path =>
    some (descend (climb up base) ((path.takeWhile (fun step => match step with
      | .property _ => true | _ => false)).filterMap (fun step => match step with
      | .property key => some key | _ => none)))
  | .value up path | .stored up path | .count up path => some (descend (climb up base) path)

/-- Occurrences are bound even when gated off, so an absent field can have readers in the graph. -/
def Form.bind (F : Form) (members : Slot → List Nat) (slot : Slot) (prefixPath : Pattern) : Pattern → List Slot
  | [] => [slot]
  | step :: rest =>
    let children : List Slot := match step with
      | .name key => [.prop slot key]
      | .position index => [match (members slot)[index]? with
        | some number => .item slot number
        | none => .vacant slot index]
      | .item => (members slot).zipIdx.filterMap fun (number, index) =>
        if F.itemStep prefixPath index == .item then some (.item slot number) else none
    children.flatMap fun child => F.bind members child (prefixPath ++ [step]) rest

def Form.bindAuthored (F : Form) (d : Declaration) (members : Slot → List Nat)
    (slot : Slot) (trail : Pattern) : Pattern → List Slot
  | [] => [slot]
  | edge :: rest =>
    let children : List (Slot × Step) := match edge with
      | .name key => [(.prop slot key, Step.name key)]
      | .position index =>
        let child := ((members slot)[index]?).map (.item slot) |>.getD (.vacant slot index)
        [(child, .position index)]
      | .item =>
        let first := ((d.origin.bind (·.itemStarts.lookup trail.length))).getD 0
        let current : List (Slot × Step) := (members slot).zipIdx.filterMap fun (number, index) =>
          if first ≤ index then some (.item slot number, F.itemStep trail index) else none
        let declared : List Nat := Shape.distinctInOrder (F.declarations.filterMap fun (other : Declaration) =>
          if other.matchesPrefix trail then
            match other.pattern[trail.length]? with
            | some (.position index) =>
              if first ≤ index && (members slot).length ≤ index then some index else none
            | _ => none
          else none)
        current ++ declared.map fun index => (.vacant slot index, .position index)
    children.flatMap fun (child, arrived) => F.bindAuthored d members child (trail ++ [arrived]) rest

def Form.bindingSlots (F : Form) (d : Declaration) (members : Slot → List Nat) : List Slot :=
  if d.origin.isNone then F.bind members .root [] d.pattern
  else F.bindAuthored d members .root [] d.pattern

inductive EquationBody where
  | gate (test : List Reading → GateAnswer)
  | formula (run : List Reading → Answer)

structure Equation where
  key : EquationKey
  kind : Kind
  reads : List Ref
  body : EquationBody
  blocked : List Nat := []
  ranked : Bool := false
  silent : Bool := false

def Form.selectedOrders (s : State) (overlay : SourceOverlay) (places : List Place) (slot : Slot) : List Nat :=
  match places.find? (·.slot == slot) with
  | some p => if s.layout overlay p == .array then s.selectedMembers overlay slot p.lineage else []
  | none => []

def Equation.silentAt (declaration : Declaration) (slot : Slot) (index : Nat)
    (blockers : List Nat) (needed : Bool) : List Equation :=
  if needed then
    [{ key := ⟨slot, index, some declaration.rules.length⟩, kind := declaration.kind, reads := []
       body := .formula (fun _ => .keep), blocked := blockers, ranked := true, silent := true }]
  else []

theorem Equation.silentAt_slot (d : Declaration) (slot : Slot) (index : Nat)
    (blockers : List Nat) (needed : Bool) (eqn : Equation)
    (present : eqn ∈ Equation.silentAt d slot index blockers needed) : eqn.key.slot = slot := by
  cases needed <;> simp [Equation.silentAt] at present
  rw [present]

/-- Declaration occurrence order, with positions enumerated numerically. -/
def Form.boundEquations (F : Form) (members : Slot → List Nat) : Array Equation :=
  let declarations := F.declarations.zipIdx.map fun (d, id) => (d, id, F.bindingSlots d members)
  let sources := declarations.filterMap fun (d, id, slots) =>
    if d.states .derived then some (id, slots) else none
  let watches := declarations.filterMap fun (d, _, slots) =>
    let reads := (d.origin.map (·.watch)).getD []
    if reads.isEmpty then none else some (slots, reads)
  (declarations.flatMap fun (d, index, slots) =>
    let ranked := d.origin.isSome
    slots.flatMap fun slot =>
      let statesFormula := (sources.filter (fun (_, slots) => slots.contains slot)).map Prod.fst
      let blockers := statesFormula.filter (index < ·)
      let watched := (watches.flatMap (fun (bound, reads) => if bound.contains slot then reads else [])).eraseDups
      let gate := (d.active.map fun (reads, test) =>
        { key := ⟨slot, index, none⟩, kind := d.kind, reads, body := .gate test }).toList
      let formulas := d.rules.zipIdx.filterMap fun (rule, order) => match rule.kind with
        | .derived => if (d.rules.drop (order + 1)).any (·.kind.setting == some .derived)
            then none
          else some { key := ⟨slot, index, some order⟩, kind := d.kind,
                      reads := rule.formula.reads ++ watched.filter (!rule.formula.reads.contains ·)
                      body := .formula (if ranked then fun input => rule.formula.run (input.take rule.formula.reads.length)
                        else rule.formula.run),
                      blocked := blockers, ranked }
        | _ => none
      let excludes := if d.states .derived then blockers else statesFormula ++ List.range index
      let silent := Equation.silentAt d slot index excludes (ranked && formulas.isEmpty && !statesFormula.isEmpty)
      gate ++ formulas ++ silent).toArray

def Form.equations (F : Form) (s : State) (overlay : SourceOverlay := {}) : Array Equation :=
  let bound := F.boundEquations (Form.selectedOrders s overlay (F.project s overlay))
  if F.closingBranches.isEmpty then bound else
    bound.filter fun eq => F.closingBranches.any fun host =>
      eq.key.slot != host && eq.key.slot.isWithin host

def Equation.influencesRead (consumer producer : Equation) (ref : Ref) : Bool :=
  match ref.target consumer.key.slot with
  | none => false
  | some target =>
    let source := producer.key.slot
    match ref with
    | .stored _ _ => target.isWithin source
    | .hostSource => target.isWithin source || (producer.key.rule.isNone && source.isWithin target)
    | .count _ _ | .atCount _ _ | .value _ _ | .atValue _ _ | .typeValue _ _ =>
      target.isWithin source || source.isWithin target
    | _ => target.isWithin source

/-- Admission and accepted kinds come from gates at the occurrence and along its owner path. -/
def Equation.readsEquation (consumer producer : Equation) : Bool :=
  let target := consumer.key.slot
  let source := producer.key.slot
  let admission := target.isWithin source &&
    (target != source || (consumer.key.rule.isSome && producer.key.rule.isNone))
  admission || consumer.reads.any (consumer.influencesRead producer)

def dependencyRows (equations : Array Equation) : Array (List Nat) :=
  equations.map fun eq => equations.toList.zipIdx.filterMap fun (other, index) =>
    if eq.readsEquation other then some index else none

end AutomatonModel.Engine
