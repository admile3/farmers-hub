import { TrialBanner, useTrialReminder } from "./TrialReminder";
import { createContext, useContext, useState, useRef, useEffect } from "react";
import {
  Mail,
  Bug,
  Lightbulb,
  Inbox,
  X,
  Bell,
  Megaphone,
  MessageCircle,
} from "lucide-react";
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

import "./support.css";
const Center = createContext(null);
import {states,statusLabel,statusTone,inboxOrder} from "../lib/supportStatus.js";

function Status({item}) {
  return item.status && <span className="supportStatus" data-tone={statusTone(item.status,item.mine)}>
    {statusLabel(item.status,item.mine)}
  </span>;
}
const brand = "Market Vendor Toolkit Support";
const date = (t) => new Date(t).toLocaleString();
const contact = "marketvendortoolkit@gmail.com";

export function NotificationBell({ wide = false }) {
  const c = useContext(Center);
  if (!c) return null;
  return (
    <button
      type="button"
      className={"mvtBell" + (wide ? " wide" : "")}
      aria-label={"Notifications, " + c.count + " unread"}
      onClick={() => c.open("Notifications")}
    >
      <Bell size={17} />
      {wide && "Notifications"}
      {c.count > 0 && <b>{c.count > 99 ? "99+" : c.count}</b>}
    </button>
  );
}
// Keep dismissals across route changes only for this page session.
const dismissedUpdates = new Map();
function SupportReminder({ uid, updates, onView, busy }) {
  const [dismissed, setDismissed] = useState(() => dismissedUpdates.get(uid));
  if (!updates.some((i) => i.version > (dismissed?.get(i.id) || 0)))
    return null;
  function dismiss() {
    const versions = new Map(updates.map((i) => [i.id, i.version]));
    dismissedUpdates.set(uid, versions);
    setDismissed(versions);
  }
  return (
    <aside className="mvtReminder" aria-label="Support updates">
      <MessageCircle size={21} aria-hidden="true" />
      <div>
        <strong role="status">
          {updates.length === 1
            ? "Support updated your request"
            : updates.length + " unread support updates"}
        </strong>
        <button className="textButton" disabled={busy} onClick={onView}>
          {updates.length === 1 ? "View update" : "View requests"}
        </button>
      </div>
      <button
        className="mvtDismiss"
        aria-label="Dismiss support reminder"
        onClick={dismiss}
      >
        <X size={18} />
      </button>
    </aside>
  );
}

export default function AccountSupport({ admin }) {
  const { open, items, supportCount } = useContext(Center);
  const incoming = items.filter(
    (i) => i.unread && !i.mine && !i.announcement,
  ).length;
  return (
    <section className="workspacePanel acPanel">
      <div className="acRow">
        <div>
          <h3>
            <Mail />
            Support &amp; feedback
          </h3>
          <p>
            Read replies in My Support Requests. You can also reach us at{" "}
            {contact}.
          </p>
        </div>
        <div className="acActions">
          <button
            className="secondaryButton"
            onClick={() => open("My Support Requests")}
          >
            <MessageCircle size={16} />
            My Support Requests
            {supportCount > 0 && (
              <span className="mvtSupportCount">{supportCount} unread</span>
            )}
          </button>
          {admin && (
            <>
              <button
                className="secondaryButton"
                onClick={() => open("Support inbox")}
              >
                <Inbox size={16} />
                Support inbox{incoming > 0 ? " · " + incoming : ""}
              </button>
              <button
                className="secondaryButton"
                onClick={() => open("Publish announcement")}
              >
                <Megaphone size={16} />
                Publish announcement
              </button>
            </>
          )}
        </div>
      </div>
      <div className="acSupport">
        {topics.map(([name, Icon]) => (
          <button
            key={name}
            className="secondaryButton"
            onClick={() => open(name)}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}

export function DashboardReminder({Link}) {
  const center = useContext(Center);
  return <TrialBanner notice={center?.notice} Link={Link}/>;
}

export function SupportCenter({ user, children, previewDays, Link }) {
  const notice = useTrialReminder(user,previewDays);
  const [items, setItems] = useState([]),
    [page, show] = useState(""),
    [topic, choose] = useState(""),
    [filter, filterBy] = useState(""),
    [state, setState] = useState(""),
    [detail, setDetail] = useState(null),
    [error, warn] = useState(""),
    [offline, fail] = useState(false),
    [busy, wait] = useState(false),
    [receipt, setReceipt] = useState("");
  const [replyRevision,setReplyRevision]=useState(0);
  const [audience, setAudience] = useState("");
  const [review, setReview] = useState(false);
  const dialog = useRef(null),
    seq = useRef(0);
  const count = items.filter((i) => i.unread).length + (notice?.unread ? 1 : 0);
  const updates = items.filter((i) => i.mine && !i.announcement && i.unread);
  const compact = page === "Notifications",
    feed = compact || page === "All notifications",
    inbox = page === "Support inbox",
    publish = page === "Publish announcement",
    compose = publish || topics.some(([name]) => page === name);
  const listing = items.filter((i) =>
    feed
      ? i.notify
      : !i.announcement &&
        (inbox ? !i.mine : i.mine) &&
        (!filter || i.topic === filter) &&
        (!state || i.status === state),
  );
  if (inbox || page === "My Support Requests") listing.sort(inboxOrder);
  async function api(body, path = "") {
    const response = await fetch("/api/support" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + (await user.getIdToken()),
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (
      response.redirected ||
      response.headers.get("content-type")?.includes("text/html")
    )
      throw Error(
        "Reopen the preview and sign in to Vercel before trying again.",
      );
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      const reasons = {
        400: "Check the topic, subject and description.",
        401: "Your sign-in could not be verified. Sign in again.",
        403: "Only a verified administrator can make this change.",
        404: "This request is no longer available.",
        409: "This conversation changed. Reopen it to read the latest reply.",
        429: "Please wait 15 seconds before sending another message.",
        "firebase-setup":
          "Firebase Admin is not configured for this deployment.",
        "firebase-credential":
          "Firebase could not verify this deployment’s service account.",
        "firebase-permission":
          "The support service lacks permission to access Firebase.",
        "firebase-quota": "Firebase has reached a usage limit.",
      };
      throw Error(
        reasons[data?.code] ||
          reasons[response.status] ||
          "Support service unavailable (HTTP " + response.status + ").",
      );
    }
    return data;
  }
  async function refresh() {
    if (previewDays) return;
    const n = ++seq.current;
    try {
      const data = await api();
      if (n === seq.current) {
        setItems(data.items);
        setAudience(
          data.admin
            ? data.preview
              ? "preview users only"
              : "all production users"
            : "",
        );
        fail(false);
      }
    } catch (e) {
      if (n === seq.current) fail(e.message);
    }
  }
  useEffect(() => {
    if (!user) return;
    refresh();
    const check = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(check, 120000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user]);
  useEffect(() => {
    if (page && !dialog.current.open) dialog.current.showModal();
  }, [page]);
  if (!user) return children;
  function open(name) {
    warn("");
    setReview(false);
    setReceipt("");
    setDetail(null);
    filterBy("");
    setState("");
    choose(name === "Publish announcement" ? "Announcement" : name);
    show(name);
    refresh();
  }
  async function run(fn) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  async function mark(rows) {
    const versions = rows.map(({ id, version }) => ({ id, version }));
    while (versions.length)
      await api({ action: "read", items: versions.splice(0, 300) });
  }
  async function view(item) {
    const data = await api(
      null,
      "?id=" + item.id + (item.announcement ? "&news=1" : ""),
    );
    setDetail({ ...data, mine: item.mine, announcement: item.announcement });
    await mark([data]);
  }
  const close = () => dialog.current.close();
  return (
    <Center.Provider
      value={{ items, count, notice, open, replyRevision, supportCount: updates.length }}
    >
      {children}
      {!page && (
        <SupportReminder
          key={user.uid}
          uid={user.uid}
          updates={updates}
          busy={busy}
          onView={() => {
            open("My Support Requests");
            if (updates.length === 1) run(() => view(updates[0]));
          }}
        />
      )}
      <dialog
        ref={dialog}
        className={
          "acContact mvtCenter" + (compact && !detail ? " mvtDropdown" : "")
        }
        aria-labelledby="mvtTitle"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => show("")}
      >
        {page && (
          <>
            <div className="mvtHead">
              <h2 id="mvtTitle">
                {detail ? detail.subject : receipt ? "Request received" : page}
              </h2>
              <button
                className="secondaryButton"
                disabled={busy}
                aria-label="Close"
                onClick={close}
              >
                <X size={16} />
              </button>
            </div>
            {detail ? (
              <>
                <button
                  className="textButton"
                  disabled={busy}
                  onClick={() => {
                    setDetail(null);
                    warn("");
                  }}
                >
                  ← Back to {page}
                </button>
                <p>
                  {detail.topic} <Status item={detail}/>
                </p>
                <div className="mvtThread">
                  {[
                    {
                      text: detail.description,
                      time: detail.time,
                      support: detail.announcement || detail.fromSupport,
                    },
                    ...detail.messages,
                  ].map((m, i) => (
                    <article key={i} className={m.support ? "staff" : ""}>
                      <strong>
                        {m.support ? brand : detail.mine ? "You" : detail.email}
                      </strong>
                      <small>
                        {date(m.time)} {m.status && " · " + statusLabel(m.status,detail.mine)}
                      </small>
                      <p>{m.text || "Status updated"}</p>
                    </article>
                  ))}
                </div>
                {!detail.announcement && (
                  <form
                    key={detail.version}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const data = Object.fromEntries(
                        new FormData(e.currentTarget),
                      );
                      run(async () => {
                        await api({
                          action: "reply",
                          id: detail.id,
                          version: detail.version,
                          ...data,
                        });
                        if(!detail.mine) setReplyRevision(n=>n+1);
                        await view(detail);
                      });
                    }}
                  >
                    {!detail.mine && (
                      <label>
                        Status
                        <select
                          name="status"
                          defaultValue={
                            detail.status === "Submitted"
                              ? "Awaiting reply"
                              : detail.status
                          }
                        >
                          {states.map((s) => (
                            <option key={s} value={s}>{statusLabel(s,detail.mine)}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label>
                      {detail.mine ? "Your reply" : "Reply as " + brand}
                      <textarea
                        name="description"
                        rows={3}
                        required={detail.mine}
                        maxLength={4000}
                        placeholder={
                          detail.mine
                            ? "Add a message"
                            : "Write a reply or change the status"
                        }
                      />
                    </label>
                    <button disabled={busy} className="primaryButton">
                      {detail.mine ? "Send reply" : "Send update"}
                    </button>
                  </form>
                )}
              </>
            ) : receipt ? (
              <div role="status">
                <p>
                  Your request was saved. Find replies in My Support Requests.
                </p>
                <small>Reference · {receipt}</small>
                <button className="primaryButton" onClick={close}>
                  Done
                </button>
              </div>
            ) : compose ? (
              <form
                onChange={() => setReview(false)}
                onSubmit={(e) => {
                  e.preventDefault();
                  const payload = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  if (!payload.description.trim() || !payload.subject.trim())
                    return warn("Enter a subject and description.");
                  if (publish && (!audience || offline)) return;
                  if (publish && !review) {
                    warn("");
                    setReview(true);
                    return;
                  }
                  run(async () => {
                    const result = await api({
                      ...payload,
                      topic,
                      action: publish ? "publish" : "create",
                    });
                    if (publish) open("All notifications");
                    else setReceipt(result.id);
                  });
                }}
              >
                <label>
                  Topic
                  <select
                    value={topic}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {(publish
                      ? ["Announcement", "New feature"]
                      : topics.map((t) => t[0])
                    ).map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Subject
                  <input name="subject" maxLength={120} required />
                </label>
                <label>
                  Description
                  <textarea
                    name="description"
                    rows={5}
                    required
                    maxLength={4000}
                    placeholder={topics.find((t) => t[0] === topic)?.[2]}
                  />
                </label>
                <small>
                  {publish ? (
                    offline ? (
                      <span role="alert">
                        {offline}{" "}
                        <button
                          type="button"
                          className="textButton"
                          onClick={() => {
                            warn("");
                            refresh();
                          }}
                        >
                          Retry
                        </button>
                      </span>
                    ) : audience ? (
                      "Audience · " + audience
                    ) : (
                      "Checking publishing access…"
                    )
                  ) : (
                    "Replies appear in My Support Requests. Please leave out passwords and payment details."
                  )}
                  <br />
                  {brand} · {contact}
                </small>
                {publish && review && !offline && (
                  <strong role="status">
                    Publish this message to {audience}? It will appear in their
                    notification bell.
                  </strong>
                )}
                <div className="mvtHead">
                  <button
                    type="button"
                    className="secondaryButton"
                    disabled={busy}
                    onClick={close}
                  >
                    Cancel
                  </button>
                  <button
                    className="primaryButton"
                    disabled={busy || (publish && (!audience || !!offline))}
                  >
                    {publish
                      ? busy
                        ? "Publishing…"
                        : review
                          ? "Confirm publish"
                          : "Review announcement"
                      : "Submit request"}
                  </button>
                </div>
              </form>
            ) : (
              <>
                {feed ? (
                  <div className="mvtHead">
                    <strong>{count} unread</strong>
                    <button
                      className="textButton"
                      disabled={busy || !count}
                      onClick={() =>
                        run(async () => { await mark(items.filter((i) => i.unread)); notice?.read(); })
                      }
                    >
                      Mark all as read
                    </button>
                  </div>
                ) : (
                  <div className="mvtHead">
                    <select
                      aria-label="Filter topic"
                      value={filter}
                      onChange={(e) => filterBy(e.target.value)}
                    >
                      <option value="">All topics</option>
                      <option>Direct message</option>
                      {topics.map(([name]) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter status"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                    >
                      <option value="">All statuses</option>
                      {states.map((s) => (
                        <option key={s} value={s}>{statusLabel(s,!inbox)}</option>
                      ))}
                    </select>
                  </div>
                )}
                {offline ? (
                  <p role="alert">
                    {offline}{" "}
                    <button className="textButton" onClick={refresh}>
                      Try again
                    </button>
                  </p>
                ) : (
                  !listing.length && !(feed && notice) && (
                    <p>
                      {feed ? "No notifications yet." : "No matching requests."}
                    </p>
                  )
                )}
                {feed && notice && <Link className="mvtNotice" to={notice.to} onClick={()=>{notice.read();close();}}>
                  <small>{notice.unread && <b>Unread · </b>}Free trial</small>
                  <strong>{notice.title}</strong>
                  <small>{notice.body}</small>
                  <strong>Compare plans →</strong>
                </Link>}
                {listing.slice(0, compact ? 5 : listing.length).map((i) => (
                  <button
                    className="mvtNotice"
                    disabled={busy}
                    key={i.id}
                    onClick={() => run(() => view(i))}
                  >
                    <small>
                      {i.unread && <b>Unread · </b>}
                      {i.topic}
                      <Status item={i}/>
                    </small>
                    <strong>{i.subject}</strong>
                    <small>{date(i.time)}</small>
                  </button>
                ))}
                {compact && (
                  <button
                    className="secondaryButton"
                    disabled={busy}
                    onClick={() => open("All notifications")}
                  >
                    View all notifications
                  </button>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </>
        )}
      </dialog>
    </Center.Provider>
  );
}

export function BusinessActions({data,onReply}) {
  const {open,replyRevision}=useContext(Center);
  const last=useRef(replyRevision);
  useEffect(()=>{
    if(last.current!==replyRevision) {
      last.current=replyRevision;
      onReply?.();
    }
  },[replyRevision,onReply]);
  return <section className="bizActions">
    <div><strong>Support &amp; announcements</strong>
      {data ? <div className="supportCounts">
        <span className="supportStatus" data-tone="action">Needs your reply · {data.unanswered}</span>
        <span className="supportStatus" data-tone="waiting">Waiting on user · {data.waiting}</span>
        <span className="supportStatus" data-tone="progress">In progress · {data.inProgress}</span>
        <span className="supportStatus" data-tone="resolved">Resolved · {data.resolved}</span>
      </div> : <small>Manage customer messages</small>}
    </div>
    <button className="secondaryButton" onClick={()=>open("Support inbox")}><Inbox size={16}/>Support inbox</button>
    <button className="primaryButton" onClick={()=>open("Publish announcement")}><Megaphone size={16}/>Publish announcement</button>
  </section>;
}
