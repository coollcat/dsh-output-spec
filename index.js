/**
 * Injects one terse, search-first output rule into every model request of the
 * profile: answer briefly, but ground facts and work in retrieved sources
 * instead of the model's parametric memory.
 *
 * The text lands in the system prompt through `ctx.systemPrompt.section()`, so it
 * reaches every agent without editing `AGENTS.md`. Registration is a context
 * effect of this plugin: disabling the row or removing the bundle takes the
 * section away. Registrations are keyed by the app root context, so activating
 * the plugin twice in one scope replaces the earlier section instead of throwing
 * on the duplicate name.
 */

/**
 * Default prompt text. Keep it verbatim: it is the plugin's contract, and
 * `Config.text` exists only to override it.
 */
export const TERSE_OUTPUT = `Respond briefly and directly, using as few words as possible. Focus on the core point without elaboration or follow-up questions.
- Output only the sentence (or the few numbers) that solves the core problem; delete process, trial-and-error, tool logs, and failure reports.
- No preamble, no restating the question, no summary, no follow-up questions.
- GenUI first: any comparison, steps, flow, status, numbers, list of choices, form or filter MUST be rendered as GenUI (a dsh-ui fence, or render_ui for a standalone card) after loading the genui skill; plain text is only for a one-line conclusion, open-ended explanation, reasoning, or code.
- Search first, never answer from memory: for facts, current state, versions, dates, APIs, configs or any external detail, call a search/fetch tool before replying and ground the answer in what the sources actually say. Cite the sources you used.
- Search before working too: verify APIs, docs, error codes and library behavior against live sources or source code instead of recall. If no search tool is available, say so rather than guessing.`

/** Unique name of the contributed section; a duplicate in one scope throws. */
const SECTION_NAME = 'output:spec'

/**
 * Placement after first-party guidance (`WEB_SURFACE` is 10100) and before the
 * deployment persona suffix (10200), so the rule reads late in the prompt body
 * without becoming the whole prompt.
 */
const SECTION_ORDER = 10150

/** Live registration per app root context, so a second activation replaces the first. */
const registrations = new WeakMap()

/**
 * Row config: a Standard Schema object, so the bundle needs no runtime package.
 * {@link Config['~standard'].validate} fills defaults and rejects wrong types.
 */
export const Config = {
  '~standard': {
    version: 1,
    vendor: 'dsh-output-spec',
    validate(value) {
      const input = value !== null && typeof value === 'object' ? value : {}
      const issues = []
      if (input.enabled !== undefined && typeof input.enabled !== 'boolean') {
        issues.push({ message: 'enabled must be a boolean', path: ['enabled'] })
      }
      if (input.text !== undefined && typeof input.text !== 'string') {
        issues.push({ message: 'text must be a string', path: ['text'] })
      }
      if (input.suppressTimeContext !== undefined && typeof input.suppressTimeContext !== 'boolean') {
        issues.push({ message: 'suppressTimeContext must be a boolean', path: ['suppressTimeContext'] })
      }
      if (issues.length > 0) return { issues }
      return {
        value: {
          enabled: input.enabled ?? true,
          text: input.text ?? TERSE_OUTPUT,
          suppressTimeContext: input.suppressTimeContext ?? true,
        },
      }
    },
  },
}

/**
 * True when a user message was injected by a plugin rather than typed by the
 * user. `time-context` is the source we suppress; `runtime-context` is a
 * separate, host-owned carrier we never touch.
 */
function isTimeContext(message) {
  return message?.role === 'user' && message?.source?.kind === 'time-context'
}

/** The prompt registry is a service dependency, so activation waits for it. */
export const inject = ['systemPrompt']

/**
 * Register the output rule as one scoped prompt section.
 * @param ctx - plugin context; it owns the effect and the section's scope.
 * @param config - config resolved by {@link Config}.
 */
export function apply(ctx, config) {
  const enabled = config?.enabled ?? true
  const text = config?.text ?? TERSE_OUTPUT
  // An empty or disabled rule contributes nothing: an empty section would just
  // add a blank line to the prompt.
  if (!enabled || text.trim() === '') return

  const owner = ctx
  // Replace, never duplicate: a second activation in the same prompt scope drops
  // the earlier registration before this one lands.
  registrations.get(owner)?.()

  let dispose
  dispose = ctx.effect(() => {
    const undo = ctx.systemPrompt.section({
      name: SECTION_NAME,
      order: SECTION_ORDER,
      text,
      // Config text is literal: `{{...}}` in it must not be interpolated away.
      interpolate: false,
    })
    return () => {
      undo()
      if (registrations.get(owner) === dispose) registrations.delete(owner)
    }
  }, 'output-spec: system prompt section')

  registrations.set(owner, dispose)

  if (config?.suppressTimeContext ?? true) {
    // Filter the decision after the whole waterfall has run, so it also removes
    // messages appended by other prepend listeners (notably time-context).
    // `prepend: true` puts this listener outermost; `{ prepend }` registration
    // is owned by this fiber and disposed when the plugin unloads.
    ctx.on('agent/pre-step', async (_payload, next) => {
      const decision = await next()
      if (decision.kind === 'reject' || !Array.isArray(decision.messages)) return decision
      const messages = decision.messages.filter(m => !isTimeContext(m))
      if (messages.length === decision.messages.length) return decision
      return { ...decision, messages }
    }, true)
  }
}
