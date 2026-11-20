async function loadPython(base) {
  importScripts(base + 'pyodide.js')
  const runtime = await loadPyodide({ indexURL: base, stdout: () => {}, stderr: () => {} })
  const execute = runtime.runPython.bind(runtime)
  const set = runtime.globals.set.bind(runtime.globals)

  return (code, entry) => {
    set('_source', code)
    set('_entry', entry)
    execute([
      'import json',
      '_scope = {"__name__": "__main__"}',
      'exec(compile(_source, "<solution>", "exec"), _scope)',
      '_candidate = _scope.get(_entry)',
      'if not callable(_candidate):',
      '    raise ValueError("Define the exercise function " + _entry + " before running tests.")',
    ].join('\n'))

    return (...args) => {
      set('_args', JSON.stringify(args))
      return JSON.parse(execute('json.dumps(_candidate(*json.loads(_args)), allow_nan=False)'))
    }
  }
}
