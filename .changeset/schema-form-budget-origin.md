---
"@canard/schema-form": patch
---

Report a settlement budget error when a rule repeatedly branches or demands recursive fields without end. One declaration can repeat up to 64 times along a causal chain and up to 512 times across the branches spawned by its first firing. Supplied data keeps its own limits.
