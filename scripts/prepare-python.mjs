import { copyFile, mkdir } from 'node:fs/promises'

const source = new URL('../node_modules/pyodide/', import.meta.url)
const destination = new URL('../public/pyodide/', import.meta.url)
const files = ['pyodide.mjs', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']

await mkdir(destination, { recursive: true })
await Promise.all(files.map((file) => copyFile(new URL(file, source), new URL(file, destination))))
