import AutomatonModel.Laws
import AutomatonModel.Hard

namespace AutomatonModel.StageZeroB
open Shape (Slot)
open Engine Hard

private def mixed : Form := form [
  field "a" .number [] (some ([by_ "b"], fun r => .selected (decide (int (r.headD none) < 2)))),
  field "b" .number [derived [by_ "a"] (fun r => if (r.headD none).isSome then 1 else 2)],
  field "memo" .string]

private def dependencyFirst : Form := form [
  field "reader" .number [] (some ([by_ "producer"], fun r => r.headD none == some (n 4))),
  field "producer" .number [derived [] (fun _ => 4)]]

#guard seen dependencyFirst [.load (.obj [("reader", num 3)])] ==
  some [("/reader", n 3), ("/producer", n 4)]

private def loadedMixed : Input := .load (.obj [("a", num 5)])
private def mixedState : State := (step mixed {} loadedMixed).state

#guard seen mixed [loadedMixed] == some [("/a", n 5), ("/b", n 1)]
#guard (step mixed mixedState (.write (at_ "memo") (str "quiet"))).asked.isEmpty

private def rememberedContext : Result := step mixed mixedState (.context "note" (.num 8))

#guard rememberedContext.isFinished
#guard (step mixed rememberedContext.state (.context "note" (.num 8))).state == rememberedContext.state
#guard (step mixed rememberedContext.state (.context "note" (.num 8))).asked.isEmpty

#guard rememberedContext.state.context.lookup "note" == some (.num 8)
#guard (settle mixed (rememberedContext.state.startWork false)).toOption.any
  (fun w => w.state == rememberedContext.state && w.log.isEmpty && w.asked.isEmpty)

/-- There are no subscribed paths. Withdrawing the inner claim still asks its formula. -/
private def noSubscriptions : Form := form [
  field "box" .object,
  { pattern := [.name "box", .name "price"], kind := .number,
    rules := [derived [] (fun _ => 2)] }]

private def priceSlot : Slot := .prop (at_ "box") "price"

private def tentativeBox : Result :=
  step noSubscriptions {} (.load (.obj [("box", .obj [("price", num 9)])]))

#guard tentativeBox.asked.isEmpty
#guard tentativeBox.log.isEmpty
#guard tentativeBox.state.held priceSlot == some (.scalar (some (.num 9)))

private def unobservedBox : State :=
  tentativeBox.state

private def withdrawal : Result := step noSubscriptions unobservedBox (box [])

#guard (noSubscriptions.equations unobservedBox).all (·.reads.isEmpty)
#guard withdrawal.asked == [(priceSlot, 2, 0)]
#guard withdrawal.formulaQuestions.any (fun q => q.val.omitted)
#guard withdrawal.state.held priceSlot == some (.scalar (some (.num 2)))
#guard (step noSubscriptions unobservedBox (.write priceSlot (.leaf none))).asked.isEmpty

private def afterClear : State := (step noSubscriptions unobservedBox (.write priceSlot (.leaf none))).state
#guard (step noSubscriptions afterClear (box [])).state.held priceSlot == some (.scalar (some (.num 2)))

example (question : FormulaQuestion) (h : question ∈ withdrawal.formulaQuestions.map Subtype.val) :
    question.hasReason :=
  asked_only_with_reason noSubscriptions unobservedBox (box []) question h

private def reattaching : Form := form [
  field "on" .boolean, field "q" .number,
  field "price" .number [derived [by_ "q"] (fun r => 2 * int (r.headD none))]
    (some ([by_ "on"], fun r => isOn (r.headD none)))]

private def hidden : State := play reattaching [
  .load (.obj [("on", bool true), ("q", num 1)]),
  .write (at_ "price") (num 9), .write (at_ "on") (bool false)]
private def reappeared : Result := step reattaching hidden (.write (at_ "on") (bool true))

#guard (show_ reattaching reappeared.state).bind (·.lookup "/price") == some (n 9)
#guard reappeared.formulaQuestions.isEmpty

private def noDefaultWrite : Form :=
  form [field "quiet" .number [⟨.default, ⟨[], fun _ => .keep⟩⟩]] 1

#guard (step noDefaultWrite {} (.load (.obj []))).isFinished
#guard (step noDefaultWrite {} (.load (.obj []))).asked.isEmpty

private def layer : Form := form [
  field "coupon" .number [
    ⟨.inject (by_ "rate"), ⟨[], fun r =>
      if int (r.headD none) > 0 then .set (some (n 7)) else .keep⟩⟩,
    ⟨.inject (by_ "total"), ⟨[by_ "rate"], fun r =>
      if int (r.headD none) > 0 then give (fun v => int (v[1]?.join) * 10) r else .keep⟩⟩],
  field "rate" .number, field "total" .number]

private def filledLayer : State :=
  (step layer {} (.load (.obj [("coupon", num 0), ("rate", num 1), ("total", num 30)]))).state
private def appliedLayer : Result := step layer filledLayer (.write (at_ "coupon") (num 1))

#guard show_ layer appliedLayer.state == some [("/coupon", n 1), ("/rate", n 7), ("/total", n 10)]
#guard (appliedLayer.log.map (·.wave)).eraseDups.length == 1

example (h : appliedLayer.isFinished = true) :
    ∃ (before : Work) (places : List Place), appliedLayer.state = before.publish places ∧
      Follows (filledLayer.place layer (.write (at_ "coupon") (num 1))) before.state :=
  finished_advances_claims layer filledLayer (.write (at_ "coupon") (num 1))
    (step_valid _ _ _ State.initial_valid) h

private def failedWithdrawalForm : Form := form (boxed.declarations.drop 1 ++ [
  field "loop" .number [⟨.derived, ⟨[.value 1 ["box", "q"], .value 0 []], fun r =>
    if int (r.headD none) == 5 then .set (some (n (int (r[1]?.join) + 1))) else .keep⟩⟩]])

private def beforeWithdrawal : State :=
  play failedWithdrawalForm [.load (.obj [("box", .obj [("q", num 1), ("price", num 9)])])]

private def failedWithdrawal : Result := step failedWithdrawalForm beforeWithdrawal (box [("q", num 5)])

#guard failedWithdrawal.outcome == .failed
#guard failedWithdrawal.state == beforeWithdrawal
#guard failedWithdrawal.state.held priceSlot == some (.scalar (some (n 9)))
#guard failedWithdrawal.asked.isEmpty

private def restored : Result :=
  step failedWithdrawalForm failedWithdrawal.state (.write (.prop (at_ "box") "q") (num 2))

#guard restored.isFinished
#guard restored.state.held priceSlot == some (.scalar (some (n 4)))
#guard restored.asked.any (fun q => q.1 == priceSlot)

private def withMisfitArray : Form := form [field "v" .number]
private def arrayBefore : State :=
  (step withMisfitArray {} (.load (.obj [("v", .arr [num 1])]))).state

example : Follows arrayBefore
    (arrayBefore.claim (at_ "v") (.scalar (some (.num 9))) (arrayBefore.clock + 1) 1).endUnlisted :=
  scalar_install_follows _ (step_valid _ _ _ State.initial_valid) _ _ _ _

end AutomatonModel.StageZeroB
