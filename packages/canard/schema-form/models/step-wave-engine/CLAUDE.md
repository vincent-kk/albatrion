# Using the schema-form reference model

@AGENTS.md

Read @README.md for the executable example, core premises, Lean definitions and guarantees.

When asked what schema-form should do, start with the smallest input sequence that exposes the question. Run the reference case from this directory and compare the implementation at the first differing wave.

- **Identity** — A schema pointer selects a declaration. A data address identifies a field occurrence. Resolve relative reads at the occurrence.
- **Observation** — Compare field presence and interpreted readings. A parent can expose data that has no child field.
- **Transition** — Apply the input atomically. Read one snapshot per wave, process derived requests before injections, then inspect the next structure.
- **Result** — Publish only a checked fixed point. On failure, report which limit was reached and which settled state remains available.

Use the result to write or check a schema-form regression test. If the example host cannot represent the case, name the missing binding or capability before drawing a conclusion about the implementation.
