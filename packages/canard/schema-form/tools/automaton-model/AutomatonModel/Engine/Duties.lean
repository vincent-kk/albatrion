import AutomatonModel.Engine.Store

namespace AutomatonModel.Engine

/-- An omission is an operation event. A previous subscription belongs to one field lifetime. -/
structure FormulaQuestion where
  id : RuleId
  prior : Option (List Reading)
  seen : List Reading
  hasClaim : Bool
  omitted : Bool
  switched : Bool := false
  deriving DecidableEq, Repr

def FormulaQuestion.readChanged (q : FormulaQuestion) : Bool :=
  q.prior.any (· != q.seen)

def FormulaQuestion.givenNothing (q : FormulaQuestion) : Bool :=
  (q.prior.isNone && !q.hasClaim) || q.omitted

def FormulaQuestion.hasReason (q : FormulaQuestion) : Prop :=
  q.readChanged ∨ q.givenNothing ∨ q.switched

def FormulaQuestion.shouldAsk (q : FormulaQuestion) : Bool :=
  q.readChanged || (q.givenNothing || q.switched)

theorem FormulaQuestion.shouldAsk_iff (q : FormulaQuestion) : q.shouldAsk = true ↔ q.hasReason := by
  simp only [FormulaQuestion.shouldAsk, FormulaQuestion.hasReason, Bool.or_eq_true]

end AutomatonModel.Engine
