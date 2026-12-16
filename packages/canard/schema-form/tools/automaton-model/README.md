# Automaton model

**This model is frozen and will be removed.** The mathematical model is made in [wave-recurrence-model](../../../../../../wave-recurrence-model/README-ko_kr.md), which starts over and imports nothing from here. Until its removal this one serves only to look for counterexamples.

The definition of the settlement engine, written so that it can be computed and proved. Every rule is to follow from the axioms or be a named policy that does not break them. Until it covers the whole engine, the engine keeps citing [MODEL.md](../../src/core/engine/assets/MODEL.md).

- [AXIOMS-ko_kr.md](AXIOMS-ko_kr.md) holds the hypotheses, the policies chosen beside them and what has been built on them.
- [ROADMAP-ko_kr.md](ROADMAP-ko_kr.md) holds the order in which the specification is built, who does what and when a stage is done.
- [QUESTIONS-ko_kr.md](QUESTIONS-ko_kr.md) holds only the choices Vincent has not confirmed yet.
- [ANSWERS-ko_kr.md](ANSWERS-ko_kr.md) holds what Vincent decided. It outranks MODEL.md and the recorded decisions.
- [DIFFERENCES-ko_kr.md](DIFFERENCES-ko_kr.md) holds the scenes in which this model and the present engine give different results.

Run from this folder. `lake build` checks every proof and fixed example; `lake exe exhaust` compares every short history with answer sheets that share no code with the engine.

`sorry`, `axiom`, `partial`, `unsafe` and `native_decide` are not used. Where no axiom or decision gives an answer, the choice is written down with its reason instead of being made silently.
