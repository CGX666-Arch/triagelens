# Sprint risk report template

Use this shape when presenting a `summarize-sprint-risks` briefing. Keep it
short enough to read aloud in stand-up.

```text
Sprint risk briefing for <PROJECT>: <N> open issue(s) — <C> Critical, <H> High, <M> Medium, <L> Low.

Top risks:
1. <KEY> (<score>/100, <Band>) — <summary>. Why: <reason>; <reason>.
2. ...
3. ...

Focus next: <KEY> — <one-line action, e.g. unblock or reassign first>.
<N> higher-risk issue(s) have no owner — suggested owners: <name> (<evidence>).
```

Rules: only list issues the tools returned. Never add an issue, owner or
reason that did not come from a tool call. If there are no Critical issues,
the "Focus next" line names the single highest-risk issue instead.
