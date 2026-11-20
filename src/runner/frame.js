window.addEventListener('message', ({ data, source, ports: [port] }) => {
  if (source !== window.parent || !port) return
  const workerUrl = URL.createObjectURL(new Blob([data.runtime], { type: 'text/javascript' }))
  const worker = new Worker(workerUrl)
  URL.revokeObjectURL(workerUrl)
  const channel = new MessageChannel()
  let timer = setTimeout(() => finish({ cases: [], error: 'The runtime did not start. Try again.', runtimeUnavailable: true }), 25_000)

  function finish(result) {
    clearTimeout(timer)
    worker.terminate()
    channel.port1.close()
    port.postMessage(result)
    port.close()
  }

  channel.port1.onmessage = ({ data: message }) => {
    if (message.type === 'ready') {
      clearTimeout(timer)
      timer = setTimeout(() => finish({ cases: [], error: 'Execution stopped after 3 seconds. Check for a loop or recursion that never ends.' }), 3_000)
    }
    if (message.type === 'result') finish(message.result)
  }
  worker.onerror = () => finish({ cases: [], error: 'The execution worker stopped unexpectedly.', runtimeUnavailable: true })
  worker.postMessage(data.work, [channel.port2])
}, { once: true })
