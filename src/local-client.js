// Stands in for the parts of the Supabase client the CMS uses, in local mode only.
const KEY = 'cms-local-token';
const listeners = new Set();
const current = () => {
  const token = localStorage.getItem(KEY);
  return token ? { access_token: token, user: { id: 'local-admin' } } : null;
};
const notify = () => listeners.forEach(fn => fn('CHANGED', current()));

export const localClient = {
  auth: {
    getSession: async () => ({ data: { session: current() } }),
    onAuthStateChange(fn) {
      listeners.add(fn);
      return { data: { subscription: { unsubscribe: () => listeners.delete(fn) } } };
    },
    async signInWithPassword(credentials) {
      const response = await fetch('/__local/login', { method: 'POST', body: JSON.stringify(credentials) });
      const data = await response.json();
      if (!response.ok) return { error: new Error(data.error) };
      localStorage.setItem(KEY, data.token);
      notify();
      return { error: null };
    },
    async signOut() { localStorage.removeItem(KEY); notify(); }
  }
};
export async function uploadLocal(file) {
  const response = await fetch('/__local/upload', {
    method: 'POST',
    headers: { 'Content-Type': file.type, Authorization: `Bearer ${current()?.access_token}` },
    body: file
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}
