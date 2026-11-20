function prepareJavaScript(code, entry) {
  const candidate = new Function('"use strict";\n' + code + '\n; return typeof ' + entry + ' === "function" ? ' + entry + ' : null;')()
  if (!candidate) throw new Error('Define the exercise function ' + entry + ' before running tests.')
  return candidate
}

function equal(actual, expected) {
  if (actual === expected) return true
  if (actual === null || expected === null || typeof actual !== 'object' || typeof expected !== 'object') return false
  if (Array.isArray(actual) !== Array.isArray(expected)) return false
  if (Array.isArray(expected) && actual.length !== expected.length) return false
  const keys = Object.keys(expected)
  return Object.keys(actual).length === keys.length
    && keys.every((key) => Object.hasOwn(actual, key) && equal(actual[key], expected[key]))
}

function preview(value) {
  if (value === undefined) return '[no value returned]'
  const json = JSON.stringify(value)
  if (json === undefined) return '[unsupported output]'
  return json.length <= 1800 ? JSON.parse(json) : json.slice(0, 1800) + '…'
}

self.onmessage = async ({ data, ports: [port] }) => {
  const reply = port.postMessage.bind(port)
  const now = performance.now.bind(performance)
  let ready = false
  try {
    const prepare = data.pythonBase ? await loadPython(data.pythonBase) : prepareJavaScript
    ready = true
    reply({ type: 'ready' })
    const candidate = prepare(data.code, data.entry)
    const cases = []
    for (const test of data.tests) {
      const start = now()
      try {
        const actual = candidate(...structuredClone(test.args))
        const runtime = now() - start
        const passed = equal(actual, test.expected)
        cases.push(test.hidden
          ? { passed, runtime, hidden: true, input: passed ? undefined : test.args }
          : { passed, runtime, input: test.args, expected: test.expected, actual: preview(actual) })
      } catch (error) {
        cases.push(test.hidden
          ? { passed: false, runtime: now() - start, hidden: true, input: test.args, error: 'Runtime error in a hidden case.' }
          : { passed: false, runtime: now() - start, input: test.args, expected: test.expected, error: String(error).slice(0, 800) })
      }
    }
    reply({ type: 'result', result: { cases } })
  } catch (error) {
    reply({ type: 'result', result: { cases: [], error: String(error).slice(0, 800), runtimeUnavailable: !ready } })
  }
}
