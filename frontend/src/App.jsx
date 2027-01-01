import { useEffect, useState } from "react";
import Viewer, { DownloadButton } from "./Viewer.jsx";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const PRIVATE_CATEGORY = "Private";

// Cloudinary serves page 1 of a PDF as a JPG when you change the extension
const thumb = (r) =>
  r.resource_type === "image"
    ? r.url.replace("/upload/", "/upload/c_fill,g_north,w_480,h_320,pg_1/").replace(/\.\w+$/, ".jpg")
    : null;

export default function App() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [viewing, setViewing] = useState(null);
  const [privateUnlocked, setPrivateUnlocked] = useState(false);

  useEffect(() => {
    fetch(`${API}/api/resources`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => { setItems(data); setStatus("ready"); })
      .catch(() => setStatus("error"));
  }, []);

  async function unlockPrivate() {
    const password = window.prompt("Enter the admin password to open the private category:");
    if (!password) return;
    try {
      const res = await fetch(`${API}/api/private-resources`, {
        headers: { "X-Private-Password": password },
      });
      if (!res.ok) throw new Error();
      const privateItems = await res.json();
      setItems((current) => [
        ...current.filter((r) => r.category !== PRIVATE_CATEGORY),
        ...privateItems,
      ]);
      setPrivateUnlocked(true);
      setCategory(PRIVATE_CATEGORY);
    } catch {
      window.alert("Wrong password.");
    }
  }

  const categories = [
    "All",
    ...new Set(
      [PRIVATE_CATEGORY, ...items.map((r) => r.category)]
        .sort((a, b) => a.localeCompare(b))
    ),
  ];
  const shown = items.filter(
    (r) => (category === "All" || r.category === category) &&
      r.title.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <main>
      <header>
        <h1>My resource shelf</h1>
        <input type="search" aria-label="Search by title" placeholder="Search by title" value={query} onChange={(e) => setQuery(e.target.value)} />
      </header>
      <nav aria-label="Categories">
        {categories.map((c) => (
          <button
            key={c}
            aria-pressed={c === category}
            onClick={() => c === PRIVATE_CATEGORY && !privateUnlocked ? unlockPrivate() : setCategory(c)}
          >
            {c}{c === PRIVATE_CATEGORY && !privateUnlocked ? " 🔒" : ""}
          </button>
        ))}
      </nav>
      {status === "loading" && <p>Loading resources…</p>}
      {status === "error" && <p>Couldn’t load resources. Check that the backend is running, then refresh.</p>}
      {status === "ready" && !shown.length && <p>No resources match. Try another search or category.</p>}
      <ul>
        {shown.map((r) => (
          <li key={r.id}>
            <button className="preview" onClick={() => setViewing(r)} aria-label={`View ${r.title}`}>
              {thumb(r) ? <img src={thumb(r)} alt="" loading="lazy" /> : <span>{r.format}</span>}
            </button>
            <h2>{r.title}</h2>
            <p>{r.category}, {r.format.toUpperCase()}, {(r.size / 1024 / 1024).toFixed(2)} MB</p>
            <div className="actions">
              <button onClick={() => setViewing(r)}>View</button>
              <DownloadButton resource={r} />
            </div>
          </li>
        ))}
      </ul>
      {viewing && <Viewer resource={viewing} onClose={() => setViewing(null)} />}
    </main>
  );
}
