import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { loadPermitFile } from "../services/permitGrantService";

export default function PermitDocumentViewer({ uid, item, onClose }) {
  const dialog = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let url;
    const timer = setTimeout(() => {
      active = false;
      controller.abort();
      setError("Opening the document took too long. Check your connection and try again.");
    }, 35000);
    loadPermitFile(uid, item, controller.signal).then(blob => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setFile({ url, pdf: blob.type === "application/pdf" });
    }).catch(err => {
      if (!active) return;
      const code = err.code || "viewer";
      const message = code === "session" || /-401$/.test(code) ? "Sign in again to open this file."
        : /-403$/.test(code) ? "Access to this file was denied."
        : /^(metadata|media|direct)-404$/.test(code) ? "Firebase could not find the saved file."
        : /-429$/.test(code) ? "Storage is limiting requests. Try again later."
        : code === "file-format" ? "The returned file does not match its saved format."
        : code === "record-reference" ? "The saved attachment reference is invalid."
        : code === "app-format" ? "The preview service returned a page instead of the document."
        : /network$/.test(code) ? "The browser could not reach the document service."
        : "The document service could not finish reading this file.";
      setError(message + " (" + [err.direct, code].filter(Boolean).join(", ") + ")");
    }).finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [uid, item, attempt]);

  return (
    <dialog className="permitViewer" ref={dialog} aria-labelledby="permitTitle" onCancel={onClose}>
      <div className="permitViewerBar">
        <strong id="permitTitle">{item.documentName || "Document"}</strong>
        <button type="button" aria-label="Close viewer" onClick={onClose}><X size={18}/></button>
      </div>
      <div className="permitViewerBody">
        {error ? <div role="alert">{error}
          <button type="button" onClick={() => { setError(""); setAttempt(n => n + 1); }}>Retry</button>
        </div> : !file ? <span role="status">Opening document…</span>
          : !file.pdf ? <img src={file.url} alt={item.documentName}/>
          : navigator.pdfViewerEnabled === false ? <span>This browser has PDF previews disabled. Download a copy to view it.</span>
          : <iframe title="PDF preview" src={file.url}/>}
      </div>
      {file && <div className="permitViewerBar">
        <a href={file.url} target="_blank" rel="noopener noreferrer">Open in new tab</a>
        <a href={file.url} download={item.documentName || item.documentKey}>Download</a>
      </div>}
    </dialog>
  );
}
