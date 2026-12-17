namespace AutomatonModel.Schema.StrategyAnswer

inductive Input where
  | terminal (enabled : Bool)
  | showHidden (enabled : Bool)
  | quantity (quantity : Int)
  | plain (value : String)
  | whole
  deriving Repr

def inputs : List Input :=
  [.terminal false, .terminal true, .showHidden false, .showHidden true,
   .quantity 2, .quantity 5, .plain "P2", .whole]

structure Contents where
  plain : Option String := none
  hidden : Option String := none
  initial : Option String := none
  computed : Option Int := none
  deriving DecidableEq, Repr

structure State where
  terminal : Bool
  shown : Bool
  quantity : Int
  box : Contents
  deriving Repr

def loaded : State :=
  ⟨false, false, 1, ⟨some "P", some "H", some "D", some 2⟩⟩

/-- The oracle stores four possible values and the three independent switches. -/
def step (before : State) : Input → State
  | .terminal enabled =>
    if enabled == before.terminal then before
    else if enabled then
      { before with
        terminal := true
        box := { before.box with hidden := if before.shown then before.box.hidden else none } }
    else
      { before with
        terminal := false
        box := { before.box with
          initial := before.box.initial.or (some "D")
          computed := before.box.computed.or (some (2 * before.quantity)) } }
  | .showHidden shown => { before with shown }
  | .quantity quantity =>
    { before with
      quantity
      box := if before.terminal || before.quantity == quantity then before.box
        else { before.box with computed := some (2 * quantity) } }
  | .plain value => if before.terminal then before
    else { before with box := { before.box with plain := some value } }
  | .whole =>
    let hidden := if before.terminal || before.shown then some "X" else before.box.hidden
    let computed := if before.terminal then none else some (2 * before.quantity)
    { before with box := ⟨some "W", hidden, none, computed⟩ }

def outcomeIsRefusal (s : State) : Input → Bool
  | .plain _ => s.terminal
  | _ => false

def readings (s : State) : Contents :=
  { s.box with hidden := if s.terminal || s.shown then s.box.hidden else none }

end AutomatonModel.Schema.StrategyAnswer
