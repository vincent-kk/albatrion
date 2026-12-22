import Checks.Scenes.AfterWrite.Price

namespace Checks.Scenes.AfterWrite.Price

open Wave.Schema.Controls Wave.Recurrence Checks.Recurrence.AfterWrite
open StructureChain (rule pair)

def number (value : Option Nat) := (value.map toString).getD "undefined"

variable (hs : List (Inject.Handler Nat))

private def row (extra : State (form hs) → List String) (label : String) (n : Nat)
    (s : State (form hs)) :=
  let bit := fun b : Bool => if b then "1" else "0"
  let flags := pair s.flags
  let last := ((s.data.core.last.read "copy").map fun xs => number xs.head?.join).getD "off"
  let write := ((request hs s).map fun v => number (numericReading rule v)).getD "-"
  let showKey := fun k => number (cell hs s k)
  "| " ++ String.intercalate " | " ([label, toString n, showKey "on",
    bit flags.1 ++ bit flags.2, showKey "mode", showKey "price", showKey "copy", last,
    write] ++ extra s) ++ " |"

-- Show two waves even when the state is fixed sooner. Both examples
-- establish the bound and use the same external input sequence.
def table (columns : List String) (extra : State (form hs) → List String) :=
  let header := ["input", "wave", "on", "active", "mode", "price", "copy",
    "last price", "write copy"] ++ columns
  let rows := fun label s => [0,1,2].map fun i =>
    row hs extra (if i = 0 then label else "") i (run (form hs) s i)
  String.intercalate "\n" (
    ["| " ++ String.intercalate " | " header ++ " |",
     "| " ++ String.intercalate " | " (header.map fun _ => "---") ++ " |"] ++
    rows "initial (00)" (load hs (seed false) 7) ++
    rows "initial (11)" (load hs (seed true) 7) ++
    rows "on.setValue(0)" (close hs (seed true) 7) ++
    rows "on.setValue(1)" (reopen hs (seed true) 7))

end Checks.Scenes.AfterWrite.Price
