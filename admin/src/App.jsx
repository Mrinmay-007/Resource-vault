import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(path, auth, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: { Authorization: auth, "X-Admin": "1" },
  });
  if (!res.ok) {
    const { detail } = await res.json().catch(() => ({}));
    throw new Error(typeof detail === "string" ? detail : `Request failed (${res.status})`);
  }
  return res.json();
}

const basicAuth = (user, password) =>
  "Basic " + btoa(String.fromCharCode(...new TextEncoder().encode(`${user}:${password}`)));

export default function App() {
  const [auth, setAuth] = useState(null); // kept in memory only, so a refresh logs you out
  return auth ? <Dashboard auth={auth} onLogout={() => setAuth(null)} /> : <Login onLogin={setAuth} />;
}

function Login({ onLogin }) {
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    const data = new FormData(e.target);
    const auth = basicAuth(data.get("user"), data.get("password"));
    try {
      await request("/admin/check", auth);
      onLogin(auth);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="narrow">
      <h1>Vault admin</h1>
      <form onSubmit={submit}>
        <label>Username<input name="user" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="primary">Log in</button>
      </form>
      <p role="alert">{error}</p>
    </main>
  );
}

function Dashboard({ auth, onLogout }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [editId, setEditId] = useState(null);

  const load = () =>
    request("/api/resources", auth).then(setItems).catch((e) => setMessage(e.message));

  useEffect(() => { load(); }, []);

  async function upload(e) {
    e.preventDefault();
    const form = e.target;
    setBusy(true);
    setMessage("Uploading…");
    try {
      await request("/admin/resources", auth, { method: "POST", body: new FormData(form) });
      form.reset();
      setMessage("Uploaded");
      await load();
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  async function update(e, id) {
    e.preventDefault();
    const body = new FormData(e.target);
    if (!body.get("file").size) body.delete("file"); // keep the current file
    setBusy(true);
    setMessage("Saving…");
    try {
      await request(`/admin/resources/${id}`, auth, { method: "PATCH", body });
      setEditId(null);
      setMessage("Updated");
      await load();
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  async function remove(id) {
    try {
      await request(`/admin/resources/${id}`, auth, { method: "DELETE" });
      setMessage("Deleted");
      await load();
    } catch (err) {
      setMessage(err.message);
    }
    setConfirmId(null);
  }

  const categories = [...new Set(items.map((r) => r.category))];

  return (
    <main>
      <header>
        <h1>Vault admin</h1>
        <button onClick={onLogout}>Log out</button>
      </header>
      <form onSubmit={upload}>
        <label>Title<input name="title" maxLength="200" required /></label>
        <label>Category<input name="category" maxLength="80" list="categories" placeholder="General" title="Use Private to lock a resource category" /></label>
        <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <label>File (up to 10 MB)<input name="file" type="file" required /></label>
        <button className="primary" disabled={busy}>Upload</button>
      </form>
      <p role="status">{message}</p>
      <h2>{items.length} resources</h2>
      <ul>
        {items.map((r) => (
          <li key={r.id}>
            {editId === r.id ? (
              <form className="edit" onSubmit={(e) => update(e, r.id)}>
                <label>Title<input name="title" maxLength="200" defaultValue={r.title} required autoFocus /></label>
                <label>Category<input name="category" maxLength="80" list="categories" defaultValue={r.category} title="Use Private to lock a resource category" /></label>
                <label>Replace file (optional, up to 10 MB)<input name="file" type="file" /></label>
                <div className="actions">
                  <button className="primary" disabled={busy}>Save changes</button>
                  <button type="button" disabled={busy} onClick={() => setEditId(null)}>Cancel</button>
                </div>
              </form>
            ) : (
              <>
                <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                <span>{r.category}, {r.format.toUpperCase()}</span>
                {confirmId === r.id ? (
                  <>
                    <button className="danger" onClick={() => remove(r.id)}>Confirm delete</button>
                    <button onClick={() => setConfirmId(null)}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button onClick={() => { setEditId(r.id); setConfirmId(null); }}>Edit</button>
                    <button onClick={() => { setConfirmId(r.id); setEditId(null); }}>Delete</button>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
