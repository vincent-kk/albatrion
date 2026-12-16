import AutomatonModel.Engine.Inputs

namespace AutomatonModel.Engine
open Shape (Slot)

/-- Only an occupied source can belong to a node type that the new solution replaces. -/
def State.replacedAt (s : State) (places : List Place) (slot : Slot) : Bool :=
  (s.cell slot).any fun c => (places.find? (·.slot == slot)).any fun p =>
    c.kind.isSome && c.kind != some p.kind

/-- A source below a replaced lifetime belongs to its discarded subtree. -/
def State.keptAt (s : State) (places : List Place) : Slot → Bool
  | .root => !s.replacedAt places .root
  | slot@(.prop owner _) | slot@(.item owner _) | slot@(.vacant owner _) =>
    !s.replacedAt places slot && s.keptAt places owner

/-- Adopt a source without rewriting its contents or dates. -/
def adoptCell (places : List Place) (slot : Slot) (cell : Cell) : Cell :=
  { cell with kind := ((places.find? (·.slot == slot)).map (some ∘ Place.kind)).getD cell.kind }

/-- The committed solution ends replaced lifetimes, including everything owned below them. -/
def State.commit (s : State) (places : List Place) : State :=
  { s with
    cells := s.cells.filterMap fun e =>
      if s.keptAt places e.1 then some (e.1, adoptCell places e.1 e.2) else none
    live := places
    isOpen := true
  }

end AutomatonModel.Engine
