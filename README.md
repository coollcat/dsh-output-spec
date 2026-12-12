# dsh-output-spec

A minimal DSH bundle: one prompt section that tells the model to answer briefly
and to search first instead of answering or working from its own memory.

It replaces a per-workspace `AGENTS.md` rule with a profile-wide system-prompt
injection, so every session and subagent sees it.

```text
Respond briefly and directly, using as few words as possible. Focus on the core point without elaboration or follow-up questions.
- Output only the sentence (or the few numbers) that solves the core problem; delete process, trial-and-error, tool logs, and failure reports.
- No preamble, no restating the question, no summary, no follow-up questions.
- GenUI first: any comparison, steps, flow, status, numbers, list of choices, form or filter MUST be rendered as GenUI (a dsh-ui fence, or render_ui for a standalone card) after loading the genui skill; plain text is only for a one-line conclusion, open-ended explanation, reasoning, or code.
- Search first, never answer from memory: for facts, current state, versions, dates, APIs, configs or any external detail, call a search/fetch tool before replying and ground the answer in what the sources actually say. Cite the sources you used.
- Search before working too: verify APIs, docs, error codes and library behavior against live sources or source code instead of recall. If no search tool is available, say so rather than guessing.
```

- Host-only, no Client half, no dependencies.
- Config: `enabled` (default `true`), `text` (default the text above), `suppressTimeContext` (default `true`, drops the per-step time notice).
- Remove the row to restore the deployment's own prompt.

See [docs/DETAIL.md](docs/DETAIL.md).

---

## 工作区说明（workspace）

- **工程名（目录）**：`dsh-output-spec`（包名 `@local/dsh-output-spec`）
- **用途**：向每个模型请求的 system prompt 注入「简洁输出 + 先搜索、不靠记忆」规则，profile 级生效，替代逐工作区的 `AGENTS.md` 规矩。事实、现状、API/配置等先检索再回答，动手前也先核对实时来源或源码。
- **引用关系（~/.dsh/profiles/web）**：**被引用**。`package.json` 依赖 `@local/dsh-output-spec: link:/home/ubuntu/dsh-work/plugins/dsh-output-spec`，且列在 `dsh.profile.bundles`；`node_modules/@local/dsh-output-spec` 软链到该路径。
- **构建 / 验证命令**：package.json scripts：`npm test`（`node --test test/`）。
- **Git**：remote 无；当前状态 = 新仓库，已 `git init -b main` 并提交 `chore: init workspace`（本 README 已纳入），工作区干净。
