---
"@canard/schema-form": patch
---

Calling a subscribe cleanup more than once no longer removes listeners registered after the original subscription ended. Later fields and consumers continue receiving their node events.

Subscribing the same function to one node twice now makes two registrations. The function is called once for each, and each cleanup ends only its own. Before, the second `subscribe` call registered nothing and the first cleanup ended both. Keep the cleanup of an earlier subscription and call it before you subscribe again if the function must run once per event.
