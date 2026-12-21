import { useState, useRef, useEffect } from "react";
import { Mail, Bug, Lightbulb, Inbox, X } from "lucide-react";
const topics = [
  ["Contact Us", Mail, "What can we help you with?"],
  [
    "Report a Bug",
    Bug,
    "Which tool were you using? What happened, and what did you expect?",
  ],
  [
    "Suggest a Feature",
    Lightbulb,
    "What would you like to do, and how would it help?",
  ],
];

export default function AccountSupport({ user, admin }) {
  const dialog = useRef(null);
  const [topic, select] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [receipt, confirm] = useState("");
  const [messages, setMessages] = useState([]);
  const [more, setMore] = useState(false);
  const inbox = topic === "Inbox";
  useEffect(() => {
    if (topic && !dialog.current.open) dialog.current.showModal();
  }, [topic]);
  function open(value) {
    warn("");
    confirm("");
    select(value);
    if (value === "Inbox") {
      setMessages([]);
      setMore(false);
      request();
    }
  }
  async function request(body, cursor) {
    if (busy) return;
    setBusy(true);
    warn("");
    try {
      const response = await fetch(
        "/api/support" + (cursor ? "?before=" + cursor : ""),
        {
          method: body ? "POST" : "GET",
          headers: {
            Authorization: "Bearer " + (await user.getIdToken()),
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );
      if (response.status === 429)
        return warn("Please wait 15 seconds before sending another request.");
      if (!response.ok) throw Error();
      const data = await response.json();
      if (body) {
        if (!data.id) throw Error();
        confirm(data.id);
      } else {
        setMessages((old) =>
          cursor ? [...old, ...data.requests] : data.requests,
        );
        setMore(data.more);
      }
    } catch {
      warn(
        body
          ? "We couldn’t confirm your submission. Your draft is still here. Please try again or contact marketvendortoolkit@gmail.com."
          : "Couldn’t load requests. Please reopen the inbox.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="workspacePanel acPanel">
      <div className="acRow">
        <div>
          <h3>
            <Mail /> Support &amp; feedback
          </h3>
          <p>
            Send a message here. We’ll use your account email for any follow-up.
          </p>
        </div>
        {admin && (
          <button className="secondaryButton" onClick={() => open("Inbox")}>
            <Inbox size={16} />
            Support inbox
          </button>
        )}
      </div>
      <div className="acSupport">
        {topics.map(([label, Icon]) => (
          <button
            type="button"
            key={label}
            className="secondaryButton"
            onClick={() => open(label)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>
      <dialog
        className="acContact"
        ref={dialog}
        aria-labelledby="supportTitle"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => select("")}
      >
        {topic && (
          <>
            <div className="acRow">
              <h3 id="supportTitle">
                {inbox
                  ? "Support inbox"
                  : receipt
                    ? "Request received"
                    : "Support & feedback"}
              </h3>
              <button
                className="secondaryButton"
                disabled={busy}
                aria-label="Close"
                onClick={() => dialog.current.close()}
              >
                <X size={16} />
              </button>
            </div>
            {inbox ? (
              <div className="acMessages">
                {messages.map((m) => (
                  <details key={m.id}>
                    <summary>
                      {m.topic} · {m.subject}
                    </summary>
                    <p>
                      {m.email} · {new Date(m.time).toLocaleString()}
                    </p>
                    <p>{m.description}</p>
                  </details>
                ))}
                {busy ? (
                  <p>Loading…</p>
                ) : more ? (
                  <button
                    className="secondaryButton"
                    onClick={() => request(undefined, messages.at(-1).id)}
                  >
                    Load older requests
                  </button>
                ) : (
                  !messages.length && !error && <p>No submissions yet.</p>
                )}
              </div>
            ) : receipt ? (
              <div role="status">
                <p>
                  Thanks for getting in touch. Your reference is{" "}
                  <strong>{receipt}</strong>.
                </p>
                <button
                  className="primaryButton"
                  onClick={() => dialog.current.close()}
                >
                  Done
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  if (!data.subject.trim() || !data.description.trim())
                    return warn("Enter a subject and description.");
                  request({ ...data, topic });
                }}
              >
                <label>
                  Topic
                  <select
                    disabled={busy}
                    value={topic}
                    onChange={(e) => select(e.target.value)}
                  >
                    {topics.map(([name]) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Subject
                  <input
                    name="subject"
                    maxLength={120}
                    disabled={busy}
                    required
                  />
                </label>
                <label>
                  Description
                  <textarea
                    name="description"
                    required
                    disabled={busy}
                    rows={6}
                    maxLength={4000}
                    placeholder={topics.find(([name]) => name === topic)?.[2]}
                  />
                </label>
                <small>
                  Reply address: {user.email}. Please leave out passwords and
                  payment details.
                </small>
                <div className="acActions">
                  <button
                    type="button"
                    className="secondaryButton"
                    disabled={busy}
                    onClick={() => dialog.current.close()}
                  >
                    Cancel
                  </button>
                  <button className="primaryButton" disabled={busy}>
                    {busy ? "Submitting…" : "Submit request"}
                  </button>
                </div>
              </form>
            )}
            {error && <p role="alert">{error}</p>}
          </>
        )}
      </dialog>
    </section>
  );
}
