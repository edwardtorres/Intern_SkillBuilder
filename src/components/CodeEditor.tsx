import Editor, { loader } from '@monaco-editor/react'
import type { OnMount } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import 'monaco-editor/esm/vs/editor/editor.all.js'
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution.js'
import 'monaco-editor/esm/vs/basic-languages/sql/sql.contribution.js'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import type { EditorLanguage } from '../../content/types'

Object.assign(globalThis, { MonacoEnvironment: { getWorker: () => new EditorWorker() } })
loader.config({ monaco })

const mount: OnMount = (_editor, monaco) => {
  monaco.editor.defineTheme('intern-prep', {
    base: 'vs-dark', inherit: true, rules: [],
    colors: {
      'editor.background': '#081928',
      'editorGutter.background': '#081928',
      'editor.lineHighlightBackground': '#102638',
      'editorLineNumber.foreground': '#72899e',
      'editorLineNumber.activeForeground': '#e6f2fa',
      'editor.selectionBackground': '#254e6c',
    },
  })
  monaco.editor.setTheme('intern-prep')
}

export default function CodeEditor({ language, value, onChange }: { language: EditorLanguage; value: string; onChange: (value: string) => void }) {
  return <Editor
    language={language}
    value={value}
    onMount={mount}
    onChange={(text) => onChange(text ?? '')}
    loading={<p className="editor-loading" role="status">Loading editor…</p>}
    options={{
      ariaLabel: 'Code editor. Press Control+M to toggle moving focus with Tab.', automaticLayout: true, fontFamily: 'JetBrains Mono Variable, monospace',
      fontSize: 14, lineHeight: 25, minimap: { enabled: false }, scrollBeyondLastLine: false,
      tabSize: ['python', 'java', 'cpp'].includes(language) ? 4 : 2, padding: { top: 16 }, wordWrap: 'on',
      overviewRulerLanes: 0, renderLineHighlight: 'line',
    }}
  />
}
