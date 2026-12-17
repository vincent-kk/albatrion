import AutomatonModel.Engine.WriteValues

namespace AutomatonModel.Engine
open Shape (Slot)

inductive MergeMode where
  | replace | merge
  deriving DecidableEq, Repr

/-- A pure caller transformer receives the value at the target's published address. -/
structure Updater where
  run : Reading → Tree

instance : Repr Updater where
  reprPrec _ _ := "updater"

inductive Edit where
  | merge (target : Slot) (patch : Tree)
  | update (target : Slot) (transform : Updater) (mode : MergeMode)
  | push (array : Slot) (tree : Tree)
  | pop (array : Slot)
  | clear (array : Slot)
  deriving Repr

inductive Input where
  | load (tree : Tree)
  | write (slot : Slot) (tree : Tree)
  | insert (array : Slot) (index : Nat) (tree : Tree)
  | remove (array : Slot) (index : Nat)
  | context (key : String) (value : Data)
  | edit (command : Edit)
  | restore (part : Slot)
  | automatic (enabled : Bool) (input : Input)
  deriving Repr

def Input.merge (target : Slot) (patch : Tree) : Input := .edit (.merge target patch)
def Input.update (target : Slot) (run : Reading → Tree) (mode : MergeMode := .replace) : Input :=
  .edit (.update target ⟨run⟩ mode)
def Input.push (target : Slot) (value : Tree) : Input := .edit (.push target value)
def Input.pop (target : Slot) : Input := .edit (.pop target)
def Input.poppedArray : Input → Option Slot
  | .edit (.pop target) => some target
  | .automatic _ input => input.poppedArray
  | _ => none
def Input.clear (target : Slot) : Input := .edit (.clear target)

def Input.reset (value : Option Tree := none) : Input :=
  value.map Input.load |>.getD (.restore .root)

def Input.resetPart (slot : Slot) : Input := .restore slot

def Input.usesAutomatic (fallback : Bool) : Input → Bool
  | .automatic enabled _ => enabled
  | _ => fallback

def Input.startScope : Input → Option Slot
  | .load _ => some .root
  | .restore part => some part
  | .automatic _ input => input.startScope
  | _ => none

def Input.insertedScope (nextItem : Nat) : Input → Option Slot
  | .insert array _ _ | .edit (.push array _) => some (.item array nextItem)
  | .automatic _ input => input.insertedScope nextItem
  | _ => none

/-- A full initialization starts with no values or reaction history. -/
def Input.isLoad : Input → Bool
  | .load _ | .restore .root => true
  | .automatic _ input => input.isLoad
  | _ => false

theorem Input.noLoad_of_noStart (i : Input) (ordinary : i.startScope = none) :
    i.isLoad = false := by
  induction i <;> simp_all [Input.startScope, Input.isLoad]

inductive Refusal where
  | closed
  | nonArray (atSlot : Slot)
  | outsideExtent (array : Slot) (index : Nat)
  | detached (atSlot : Slot)
  | cyclic (atSlot : Slot)
  deriving DecidableEq, Repr

def State.isArrayPlace (s : State) (slot : Slot) : Bool :=
  s.live.any fun p => p.slot == slot && p.accepted.contains .array

def State.publishedAt (s : State) (slot : Slot) : Reading :=
  s.out.at (s.outputAddress s.live {} slot)

def State.resolveUpdate (s : State) (slot : Slot) (updater : Updater) : Tree :=
  updater.run (s.publishedAt slot)

/-- A terminal owns a payload without independently addressable descendants. -/
def State.isDetached (s : State) (slot : Slot) : Bool :=
  !s.hasMembership slot || (lineage slot).tail.any s.holdsTerminal

private def State.checkTarget (s : State) (slot : Slot) (tree : Tree) : Option Refusal :=
  if s.isDetached slot then some (.detached slot)
  else if tree.containsCycle then some (.cyclic slot)
  else none

private def State.checkArray (s : State) (slot : Slot) : Option Refusal :=
  if s.isArrayPlace slot then none else some (.nonArray slot)

def State.refusal (s : State) (i : Input) : Option Refusal :=
  if !s.isOpen && !i.isLoad then some .closed else
  match i with
  | .load tree => if tree.containsCycle then some (.cyclic .root) else none
  | .restore part =>
    if !s.isOpen then some .closed
    else if part == .root || s.live.any (·.slot == part) then none else some (.detached part)
  | .automatic _ input => s.refusal input
  | .write slot tree => s.checkTarget slot tree
  | .insert array index tree => (s.checkArray array).orElse fun _ =>
    if index > (s.members array).length then some (.outsideExtent array index)
    else s.checkTarget array tree
  | .remove array index => (s.checkArray array).orElse fun _ =>
    if index < (s.members array).length then none else some (.outsideExtent array index)
  | .context _ _ => none
  | .edit (.merge target tree) => s.checkTarget target tree
  | .edit (.update target transform _) =>
    if s.isDetached target then some (.detached target)
    else if (s.resolveUpdate target transform).containsCycle then some (.cyclic target) else none
  | .edit (.push array tree) => (s.checkArray array).orElse (fun _ => s.checkTarget array tree)
  | .edit (.pop array) | .edit (.clear array) => s.checkArray array

def State.refuses (s : State) (i : Input) : Bool := (s.refusal i).isSome

theorem State.insert_refusal_bounds (s : State) (array : Slot) (index : Nat) (tree : Tree)
    (h : s.refuses (.insert array index tree) = false) : index ≤ (s.members array).length := by
  by_cases within : index ≤ (s.members array).length
  · exact within
  · have bad : (s.members array).length < index := Nat.lt_of_not_ge within
    unfold State.refuses State.refusal at h
    dsimp only at h
    split at h
    · simp at h
    · cases allowed : s.isArrayPlace array <;> simp [State.checkArray, allowed] at h

theorem State.remove_allowed (s : State) (array : Slot) (index number : Nat)
    (opened : s.isOpen = true) (kind : s.isArrayPlace array = true)
    (present : (s.members array)[index]? = some number) :
    s.refuses (.remove array index) = false := by
  have within := List.getElem?_eq_some_iff.mp present
  simp [State.refuses, State.refusal, State.checkArray, Input.isLoad, opened, kind, within.1]

theorem State.refuses_closed (s : State) (i : Input) (closed : s.isOpen = false)
    (ordinary : i.isLoad = false) : s.refuses i = true := by
  cases i <;> simp_all [State.refuses, State.refusal, Input.isLoad]
  case edit command =>
    cases command <;> simp [State.refusal, Input.isLoad, closed]

theorem State.detached_write_refusal (s : State) (slot : Slot) (tree : Tree)
    (opened : s.isOpen = true) (detached : s.isDetached slot = true) :
    s.refusal (.write slot tree) = some (.detached slot) := by
  simp [State.refusal, Input.isLoad, opened, State.checkTarget, detached]

theorem State.root_write_allowed (s : State) (tree : Tree) (opened : s.isOpen = true)
    (acyclic : tree.containsCycle = false) : s.refuses (.write .root tree) = false := by
  simp [State.refuses, State.refusal, State.checkTarget, Input.isLoad, opened, acyclic,
    State.isDetached, lineage, State.hasMembership, membershipIn]

end AutomatonModel.Engine
