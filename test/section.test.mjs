/**
 * Proof that `apply()` registers exactly one prompt section and that unloading
 * removes it. The mock mirrors the Cordis surface the plugin uses: `ctx.effect`
 * runs its body immediately and owns the returned disposer, and
 * `ctx.systemPrompt.section` throws on a duplicate name in one scope.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apply, Config, TERSE_OUTPUT } from '../index.js'

/** Minimal Cordis-shaped context: one scope, effect-owned disposers. */
function mockContext() {
  const sections = new Map()
  const undoStack = []
  const listeners = new Map()
  const ctx = {
    root: undefined,
    on(name, handler) {
      const list = listeners.get(name) ?? []
      list.push(handler)
      listeners.set(name, list)
      return () => {
        const at = list.indexOf(handler)
        if (at !== -1) list.splice(at, 1)
      }
    },
    systemPrompt: {
      section(section) {
        if (sections.has(section.name)) {
          throw new Error(`prompt section "${section.name}" is already registered`)
        }
        sections.set(section.name, section)
        return () => sections.delete(section.name)
      },
    },
    effect(body, label) {
      assert.equal(typeof body, 'function')
      assert.equal(typeof label, 'string')
      const undo = body()
      undoStack.push(undo)
      return () => {
        const index = undoStack.indexOf(undo)
        if (index !== -1) undoStack.splice(index, 1)
        undo()
      }
    },
  }
  ctx.root = ctx
  return {
    ctx,
    sections,
    listeners,
    /** Simulate a plugin unload: every effect disposer runs. */
    unload() {
      while (undoStack.length > 0) undoStack.pop()()
    },
  }
}

test('registers the exact terse-output section', () => {
  const { ctx, sections } = mockContext()
  apply(ctx, Config['~standard'].validate(undefined).value)

  assert.equal(sections.size, 1)
  const section = sections.get('output:spec')
  assert.ok(section, 'section name is output:spec')
  assert.equal(section.text, TERSE_OUTPUT)
  assert.equal(section.order, 10150)
  assert.equal(section.interpolate, false)
  assert.match(section.text, /^Respond briefly and directly, using as few words as possible\./)
  assert.equal(section.text.split('\n').length, 6)
  assert.match(section.text, /Search first, never answer from memory/)
  assert.match(section.text, /call a search\/fetch tool before replying/)
  assert.match(section.text, /Search before working too/)
  assert.match(section.text, /instead of recall/)
})

test('config defaults and overrides', () => {
  const { validate } = Config['~standard']

  const defaults = { enabled: true, text: TERSE_OUTPUT, suppressTimeContext: true }
  assert.deepEqual(validate(undefined).value, defaults)
  assert.deepEqual(validate({}).value, defaults)
  assert.deepEqual(validate({ enabled: false }).value, { ...defaults, enabled: false })
  assert.deepEqual(validate({ text: 'Be terse.' }).value, { ...defaults, text: 'Be terse.' })
  assert.deepEqual(validate({ suppressTimeContext: false }).value, { ...defaults, suppressTimeContext: false })

  const enabledIssues = validate({ enabled: 'no' }).issues
  assert.equal(enabledIssues.length, 1)
  assert.deepEqual(enabledIssues[0].path, ['enabled'])
  assert.equal(validate({ text: 1 }).issues.length, 1)
  assert.equal(validate({ suppressTimeContext: 'no' }).issues.length, 1)
  assert.equal(validate({ enabled: false, text: 1 }).issues.length, 1)
})

test('disabled registers nothing', () => {
  const { ctx, sections } = mockContext()
  apply(ctx, { enabled: false, text: TERSE_OUTPUT })
  assert.equal(sections.size, 0)
})

test('blank text registers nothing', () => {
  const { ctx, sections } = mockContext()
  apply(ctx, { enabled: true, text: '   \n' })
  assert.equal(sections.size, 0)
})

test('custom text replaces the default', () => {
  const { ctx, sections } = mockContext()
  apply(ctx, { enabled: true, text: 'Only the answer.' })
  assert.equal(sections.get('output:spec').text, 'Only the answer.')
})

test('a second activation replaces instead of duplicating', () => {
  const { ctx, sections } = mockContext()
  apply(ctx, { enabled: true, text: 'first' })
  apply(ctx, { enabled: true, text: 'second' })

  assert.equal(sections.size, 1, 'still one section in the scope')
  assert.equal(sections.get('output:spec').text, 'second')
})

test('unload removes the section and allows re-registration', () => {
  const { ctx, sections, unload } = mockContext()
  apply(ctx, { enabled: true, text: TERSE_OUTPUT })
  assert.equal(sections.size, 1)

  unload()
  assert.equal(sections.size, 0, 'section disposed with the plugin context')

  apply(ctx, { enabled: true, text: TERSE_OUTPUT })
  assert.equal(sections.size, 1, 'the plugin can be enabled again')
})

/** Compose the pre-step waterfall exactly as Cordis does: listeners wrapped outermost-first. */
async function runPreStep(listeners, decision) {
  let index = 0
  const next = async () => {
    const handler = listeners[index++]
    return handler ? handler({}, next) : decision
  }
  return next()
}

function userMessage(kind, text) {
  return { role: 'user', text, source: { kind } }
}

test('default config suppresses only the time-context notice', async () => {
  const { ctx, listeners } = mockContext()
  const config = Config['~standard'].validate(undefined).value
  apply(ctx, config)

  const real = userMessage('user', 'hello')
  const runtime = userMessage('runtime-context', 'context')
  const time = userMessage('time-context', 'Time sampled...')
  const base = { kind: 'proceed', messages: [real, runtime, time] }

  // time-context registered earlier than this plugin, so it sits inside the
  // filter and appends the notice before the filter's post-next runs.
  listeners.get('agent/pre-step').push(async (_p, next) => {
    const d = await next()
    return { ...d, messages: [...d.messages, time] }
  })

  const result = await runPreStep(listeners.get('agent/pre-step'), base)
  assert.deepEqual(result.messages, [real, runtime])
})

test('suppressTimeContext: false leaves the notice in place', async () => {
  const { ctx, listeners } = mockContext()
  apply(ctx, { enabled: true, suppressTimeContext: false })
  const time = userMessage('time-context', 'Time sampled...')
  const base = { kind: 'proceed', messages: [time] }
  const result = await runPreStep(listeners.get('agent/pre-step') ?? [], base)
  assert.deepEqual(result.messages, [time])
})
