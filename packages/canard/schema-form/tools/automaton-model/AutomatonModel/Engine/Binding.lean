import AutomatonModel.Engine.Output
import AutomatonModel.Engine.Validity

namespace AutomatonModel.Engine
open Shape (Slot)

def State.patternOf (s : State) (F : Form) : Slot → Pattern
  | .root => []
  | .prop owner key => s.patternOf F owner ++ [.name key]
  | .item array number =>
    let pattern := s.patternOf F array
    pattern ++ [F.itemStep pattern ((s.members array).idxOf number)]
  | .vacant array index => s.patternOf F array ++ [.position index]

/-- Static ownership applies to an authored portion even before it first becomes live. -/
def State.dataOwner (s : State) (F : Form) (slot : Slot) : Option Slot :=
  if F.hasContainerStrategy then
    (lineage slot).find? (fun owner =>
      s.holdsTerminal owner || F.terminalByDeclaration (s.patternOf F owner))
  else s.terminalOwner slot

def State.compactTerminalTemplates (s : State) (F : Form) : State :=
  if !F.hasContainerStrategy
  then s
  else
    let isPiece := fun slot => (lineage slot).tail.any fun owner =>
      F.terminalByDeclaration (s.patternOf F owner)
    ({ s with
      cells := s.cells.filter (!isPiece ·.1)
      rawSources := s.rawSources.filter (!isPiece ·.slot)
      seeds := s.seeds.filter (!isPiece ·) } : State).endUnlisted

end AutomatonModel.Engine
