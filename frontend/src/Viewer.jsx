import { useEffect, useRef, useState } from "react";

const AUDIO = ["mp3", "wav", "ogg", "m4a", "aac", "flac"];
const OFFICE = ["doc", "docx", "xls", "xlsx", "ppt", "pptx"];
const TEXT = ["txt", "md", "csv", "json", "py", "js", "jsx", "ts", "java", "c", "cpp", "h", "sql", "html", "css", "xml", "yml", "yaml", "ipynb", "log"];

export function DownloadButton({ resource }) {
  const [busy, setBusy] = useState(false);

  // Fetch the file and save it, so the browser downloads it instead of opening it
  async function download() {
    setBusy(true);
    try {
      const res = await fetch(resource.url);
      if (!res.ok) throw new Error();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await res.blob());
      const ext = `.${resource.format}`;
      const name = resource.title.replace(/[\\/:*?"<>|]/g, "-");
      link.download = name.toLowerCase().endsWith(ext.toLowerCase()) ? name : name + ext;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch {
      alert("Download failed. Please try again.");
    }
    setBusy(false);
  }

  return (
    <button className="download" onClick={download} disabled={busy}>
      {busy ? "Downloading…" : "Download"}
    </button>
  );
}

export default function Viewer({ resource, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="viewer" onClose={onClose} aria-label={resource.title}>
      <header>
        <h2>{resource.title}</h2>
        <DownloadButton resource={resource} />
        <button onClick={() => dialog.current.close()}>Close</button>
      </header>
      <div className="body">
        <Content resource={resource} />
      </div>
    </dialog>
  );
}

function Content({ resource: r }) {
  const format = r.format.toLowerCase();
  if (format === "pdf") return <Pdf url={r.url} />;
  if (r.resource_type === "image") return <img src={r.url} alt={r.title} />;
  if (AUDIO.includes(format)) return <audio src={r.url} controls />;
  if (r.resource_type === "video") return <video src={r.url} controls playsInline />;
  if (OFFICE.includes(format))
    return <iframe title={r.title} src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(r.url)}`} />;
  if (TEXT.includes(format)) return <Text url={r.url} />;
  return <p>This file type can’t be previewed. Use Download to get it.</p>;
}

function Text({ url }) {
  const [text, setText] = useState("Loading…");

  useEffect(() => {
    fetch(url)
      .then((res) => (res.ok ? res.text() : Promise.reject()))
      .then(setText)
      .catch(() => setText("Couldn’t load this file."));
  }, [url]);

  return <pre>{text}</pre>;
}

// pdf.js draws the pages itself, because many phone browsers can't show a PDF in a frame
function Pdf({ url }) {
  const [doc, setDoc] = useState(null);
  const [limit, setLimit] = useState(5);
  const [error, setError] = useState(false);

  useEffect(() => {
    let task;
    let cancelled = false;
    (async () => {
      const pdfjs = await import("pdfjs-dist");
      const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      if (cancelled) return;
      task = pdfjs.getDocument(url);
      const loaded = await task.promise;
      if (!cancelled) setDoc(loaded);
    })().catch(() => !cancelled && setError(true));
    return () => { cancelled = true; task?.destroy(); };
  }, [url]);

  if (error) return <p>Couldn’t open this PDF. Try Download instead.</p>;
  if (!doc) return <p>Loading PDF…</p>;
  const count = Math.min(limit, doc.numPages);
  return (
    <>
      {Array.from({ length: count }, (_, i) => <Page key={i} doc={doc} number={i + 1} />)}
      {count < doc.numPages && (
        <button onClick={() => setLimit(limit + 5)}>Show more pages ({count} of {doc.numPages})</button>
      )}
    </>
  );
}

function Page({ doc, number }) {
  const canvas = useRef(null);

  useEffect(() => {
    let render;
    let cancelled = false;
    doc.getPage(number).then((page) => {
      if (cancelled) return;
      const viewport = page.getViewport({ scale: 1.6 });
      canvas.current.width = viewport.width;
      canvas.current.height = viewport.height;
      render = page.render({ canvasContext: canvas.current.getContext("2d"), viewport });
      render.promise.catch(() => {});
    });
    return () => { cancelled = true; render?.cancel(); };
  }, [doc, number]);

  return <canvas ref={canvas} aria-label={`Page ${number}`} />;
}
