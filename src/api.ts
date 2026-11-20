export async function apiRequest(problemId: string, route: string, body?: object, signal?: AbortSignal) {
  const response = await fetch('/api/problems/' + encodeURIComponent(problemId) + '/' + route, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(typeof data?.message === 'string' ? data.message : 'The local API could not complete this request. Check that the server is running.')
  }
  return response
}

export function errorMessage(error: unknown) {
  return error instanceof Error && !(error instanceof TypeError)
    ? error.message
    : 'The local API could not be reached. Check that the server is running.'
}
