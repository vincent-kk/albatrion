/-! Answers for the row form. This sheet uses only the start, default and pause rules. -/
namespace AutomatonModel.Schema.InitializationAnswer

structure RowInput where
  qty : Option Int := none
  hidden : Option String := none
  total : Option Int := none
  deriving DecidableEq, Repr

structure Initial where
  showHidden : Bool
  rows : Option (List RowInput)
  deriving DecidableEq, Repr

structure Row where
  original : RowInput
  qty : Int
  total : Int
  hidden : Option String
  deriving DecidableEq, Repr

structure Sheet where
  original : Initial
  showHidden : Bool
  rows : List Row
  deriving DecidableEq, Repr

def Row.start (original : RowInput) (fallback : Int := 5) : Row :=
  let qty := original.qty.getD fallback
  ⟨original, qty, original.total.getD (2 * qty), original.hidden⟩

def Initial.startRows (value : Initial) : List Row :=
  match value.rows with
  | none => [Row.start {} 1]
  | some [] => []
  | some (first :: rest) => Row.start first 1 :: rest.map (Row.start ·)

def start (value : Initial) : Sheet :=
  ⟨value, value.showHidden, value.startRows⟩

inductive Action where
  | show (value : Bool)
  | qty
  | memo
  | push
  | remove
  deriving DecidableEq, Repr

def Sheet.updateFirst (s : Sheet) (change : Row → Row) : Sheet :=
  match s.rows with
  | [] => s
  | first :: rest => { s with rows := change first :: rest }

def say (s : Sheet) : Action → Sheet
  | .show value => { s with showHidden := value }
  | .qty => s.updateFirst fun row =>
    if row.qty == 7 then row else { row with qty := 7, total := 14 }
  | .memo => if s.showHidden then s.updateFirst fun row => { row with hidden := some "written" } else s
  | .push => { s with rows := s.rows ++ [Row.start ⟨none, some "pushed", none⟩] }
  | .remove => { s with rows := s.rows.drop 1 }

inductive Restore where
  | original | value | root | rows | item
  deriving DecidableEq, Repr

def replacement : Initial := ⟨false, some [⟨some 3, some "replacement", some 23⟩]⟩

def restore (s : Sheet) : Restore → Sheet
  | .original | .root => start s.original
  | .value => start replacement
  | .rows => { s with rows := s.original.startRows }
  | .item => s.updateFirst fun row => Row.start row.original

def inputs : List Initial := [
  ⟨false, none⟩, ⟨true, some []⟩, ⟨false, some [{}]⟩,
  ⟨false, some [⟨some 2, some "hidden", some 19⟩, {}]⟩,
  ⟨true, some [⟨some 3, some "visible", some 17⟩]⟩]

def actions : List Action := [.show true, .show false, .qty, .memo, .push, .remove]

def resets : List Restore := [.original, .value, .root, .rows, .item]

end AutomatonModel.Schema.InitializationAnswer
