# Minimal output style

One prompt section, injected into every model request of the profile: terse
output plus a search-first policy that forbids answering or working from model
memory alone.

```text
Respond briefly and directly, using as few words as possible. Focus on the core point without elaboration or follow-up questions.
- Output only the sentence (or the few numbers) that solves the core problem; delete process, trial-and-error, tool logs, and failure reports.
- No preamble, no restating the question, no summary, no follow-up questions.
- GenUI first: any comparison, steps, flow, status, numbers, list of choices, form or filter MUST be rendered as GenUI (a dsh-ui fence, or render_ui for a standalone card) after loading the genui skill; plain text is only for a one-line conclusion, open-ended explanation, reasoning, or code.
- Search first, never answer from memory: for facts, current state, versions, dates, APIs, configs or any external detail, call a search/fetch tool before replying and ground the answer in what the sources actually say. Cite the sources you used.
- Search before working too: verify APIs, docs, error codes and library behavior against live sources or source code instead of recall. If no search tool is available, say so rather than guessing.
```

It repeats on every request, so it costs the same tokens each turn; it replaces a per-workspace `AGENTS.md` rule with a profile-wide one.

## Configure

The row in `cordis.patch.yml` carries the config:

```yaml
- insert:
    - id: dsh-output-spec
      name: '@local/dsh-output-spec'
      config:
        enabled: true
        suppressTimeContext: true
```

| Field | Default | Effect |
| --- | --- | --- |
| `enabled` | `true` | `false` registers no section and no pre-step filter |
| `text` | the text above | Replaces the injected text. An empty or blank value registers nothing. |
| `suppressTimeContext` | `true` | Drops the `time-context` plugin's per-step clock notice from the model's messages; real user turns, runtime context, and the session log are untouched. `false` keeps the host's time insertion. |

A patch replaces the row's whole `config`, so restate every field you keep.

## Behavior and limits

- Host-only: no Client module, no tools, no network, no runtime package.
- The section is a context effect of the plugin. Disabling the plugin row or removing the bundle removes it; the next request carries the deployment prompt again.
- Registering twice in one prompt scope replaces the earlier section instead of failing on a duplicate name.
- The section sits at order 10150: after first-party tool guidance and before the deployment persona suffix. Tools and runtime context are unaffected.
- Config `text` is inserted literally; `{{...}}` groups are not interpolated.
- The rule shapes the model's default response style and its tool-vs-memory bias; it does not enforce a schema, grant tools, or truncate a response. It is guidance, not a hard gate: a model with no search tool cannot comply with the search lines and should say so.
- `suppressTimeContext` uses the outermost `agent/pre-step` listener, so it also removes notices appended by the `time-context` plugin's own prepend listener. It filters only messages whose `source.kind === 'time-context'`.
