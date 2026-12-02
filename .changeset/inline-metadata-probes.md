---
"vultr-copilot-chat": minor
---

Add opt-in inline suggestions, models.dev capability enrichment, a billed
capability-probe script, and a fast failure for tool requests on routes that
advertise no tool support.

Also correct the reasoning-effort lists with live probes (2026-12-03): the
catalog omits the universally accepted `none`, and `raon-1-mini` advertises a
`minimal` the API rejects. Inline completions require reasoning-off, so without
this a thinking model could spend its whole inline budget and return no
completion.
