// Calls our API. Throws an Error with `status` and `fields` when it fails.
export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (res.ok) return data;
  const problem = data?.error ?? {};
  throw Object.assign(
    new Error(problem.message ?? 'Something went wrong. Please try again.'),
    { status: res.status, fields: problem.fields ?? {} },
  );
}

let session;
// The logged-in user, or null. Asked for once per page.
export function getUser() {
  session ??= api('GET', '/auth/session').then((data) => data.user);
  return session;
}
