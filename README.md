# dsh-output-spec

A minimal DSH bundle: one prompt section that tells the model to answer briefly.

It replaces a per-workspace `AGENTS.md` rule with a profile-wide system-prompt
injection, so every session and subagent sees it.

```text
Respond briefly and directly, using as few words as possible. Focus on the core point without elaboration or follow-up questions.
- Output only the sentence (or the few numbers) that solves the core problem; delete process, trial-and-error, tool logs, and failure reports.
- No preamble, no restating the question, no summary, no follow-up questions.
- Format is unconstrained: GenUI, table, code block, or plain text, whichever fits.
```

- Host-only, no Client half, no dependencies.
- Config: `enabled` (default `true`), `text` (default the text above), `suppressTimeContext` (default `true`, drops the per-step time notice).
- Remove the row to restore the deployment's own prompt.

See [docs/DETAIL.md](docs/DETAIL.md).

---

## 工作区说明（workspace）

- **工程名（目录）**：`dsh-output-spec`（包名 `@local/dsh-output-spec`）
- **用途**：向每个模型请求的 system prompt 注入一条简洁输出规则，profile 级生效，替代逐工作区的 `AGENTS.md` 规矩。
- **引用关系（~/.dsh/profiles/web）**：**被引用**。`package.json` 依赖 `@local/dsh-output-spec: link:/home/ubuntu/dsh-work/plugins/dsh-output-spec`，且列在 `dsh.profile.bundles`；`node_modules/@local/dsh-output-spec` 软链到该路径。
- **构建 / 验证命令**：package.json scripts：`npm test`（`node --test test/`）。
- **Git**：remote 无；当前状态 = 新仓库，已 `git init -b main` 并提交 `chore: init workspace`（本 README 已纳入），工作区干净。
