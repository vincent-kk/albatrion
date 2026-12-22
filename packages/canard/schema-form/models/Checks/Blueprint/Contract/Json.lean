import Lean.Elab.Term
import Lean.Data.Json
import Lean.Elab.Deriving.ToExpr

namespace Checks.Blueprint.Contract

-- An ordered document literal for the natural-number contract examples.
inductive Data where
  | null
  | bool (b : Bool)
  | num (n : Nat)
  | str (s : String)
  | arr (xs : List Data)
  | obj (xs : List (String × Data))
  deriving Lean.ToExpr

open Lean Std.Internal.Parsec Std.Internal.Parsec.String

-- Lean.Json validates the input. Visit its containers in source order
-- because the order of properties matters to a form. Reuse Lean's
-- scanner for escaped keys, literals and numbers.
private def members {α : Type} (close : Char) (item : Parser α) : Parser (List α) := do
  skip
  ws
  if (← peek!) == close then
    skip
    return []
  let first ← item
  let rest ← many (do let _ ← pchar ','; ws; item)
  let _ ← pchar close
  return first :: rest.toList

private def ordered : Nat → Parser Data
  | 0 => fail "document too deep"
  | n+1 => do
    let v ← match ← peek! with
      | '{' => do
        let pairs ← members '}' (do
          let _ ← pchar '"'
          let name ← Json.Parser.str
          ws
          let _ ← pchar ':'
          ws
          return (name,← ordered n))
        let names := pairs.map Prod.fst
        if names.eraseDups.length != names.length then fail "duplicate JSON member"
        pure (Data.obj pairs)
      | '[' => Data.arr <$> members ']' (ordered n)
      | _ => do
        match ← Json.Parser.anyCore 1 with
        | .str s => pure (.str s)
        | .bool b => pure (.bool b)
        | .null => pure .null
        | .num x =>
          let .ok k := (Json.num x).getNat? | fail "expected a natural number"
          pure (.num k)
        | _ => fail "expected a scalar"
    ws
    return v

-- Parsing is a host operation. Proofs below this boundary reduce
-- ordinary concrete Lean data, without running a parser in the kernel.
elab "contract_json% " src:term : term => do
  let e ← Elab.Term.elabTerm src (some (mkConst ``String))
  let some s := Meta.getStringValue? e | throwError "expected a literal or include_str"
  let .ok _ := Json.parse s | throwError "invalid JSON document"
  match Parser.run (ws *> ordered (s.length + 1) <* eof) s with
  | .ok v => return toExpr v
  | .error msg => throwError "{msg}"

end Checks.Blueprint.Contract
