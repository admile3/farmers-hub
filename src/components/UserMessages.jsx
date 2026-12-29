import {statusLabel} from "../lib/supportStatus.js";
import {useEffect,useRef,useState} from "react";
import {X} from "lucide-react";

async function request(user,path,body) {
  const response=await fetch(path,{
    method:body?"POST":"GET",cache:"no-store",
    headers:{Authorization:"Bearer "+await user.getIdToken(),"Content-Type":"application/json"},
    body:body?JSON.stringify(body):undefined
  });
  if(response.status===409) throw Error("The account or thread changed. Reopen it before sending.");
  if(response.status===429) throw Error("Wait a few seconds before sending again.");
  if(!response.ok) throw Error(body?"Message could not be sent.":"Could not load messages.");
  return response.json();
}

const when=ms=>new Date(ms).toLocaleString("en-US",{dateStyle:"medium",timeStyle:"short"});

export default function UserMessages({user,recipient,preview,refresh,close}) {
  const dialog=useRef(null);
  const history=useRef(null);
  const [threads,setThreads]=useState([]);
  const [thread,setThread]=useState(null);
  const [busy,setBusy]=useState(true);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [text,setText]=useState("");
  const [subject,setSubject]=useState("");
  const path="/api/support?recipient="+encodeURIComponent(recipient.uid);
  useEffect(()=>{
    dialog.current.showModal();
    let live=true;
    request(user,path).then(data=>{if(live)setThreads(data.threads)})
      .catch(()=>{if(live)setError("History unavailable. You can still start a new message.")})
      .finally(()=>{if(live)setBusy(false)});
    return ()=>{live=false};
  },[user,path]);
  useEffect(()=>{
    if(history.current) history.current.scrollTop=history.current.scrollHeight;
  },[thread]);

  async function load(id) {
    const data=await request(user,"/api/support?id="+encodeURIComponent(id));
    setThread(data);
    request(user,"/api/support",{action:"read",items:[{id,version:data.version}]}).catch(()=>setError("Could not update read status."));
  }

  async function choose(id) {
    if((text || subject) && !window.confirm("Discard your draft and switch conversations?")) return;
    setNotice("");setError("");setBusy(true);
    try {
      if(id) await load(id);
      else setThread(null);
      setText("");setSubject("");
    } catch {setError("Could not open that conversation. Try again.")}
    finally {setBusy(false)}
  }

  async function send(event) {
    event.preventDefault();
    if(busy || !text.trim() || (!thread && !subject.trim())) return;
    setBusy(true);setError("");setNotice("");
    try {
      const result=thread
        ? await request(user,"/api/support",{action:"reply",id:thread.id,version:thread.version,
            description:text,status:"Awaiting reply"})
        : await request(user,"/api/business",{action:"message",uid:recipient.uid,email:recipient.email,
            subject,description:text});
      if(!result.ok) throw Error("Delivery unconfirmed. Check the support inbox.");
      const id=thread?.id || result.id;
      setNotice("Message sent.");setText("");setSubject("");refresh();
      setThreads(rows=>[{id,subject:thread?.subject || subject,status:"Awaiting reply",time:Date.now()},...rows.filter(row=>row.id!==id)]);
      setThread(null);
      try {await load(id)} catch {setError("Reopen the conversation to see the latest message.")}
    } catch(e){setError(e.message)}
    finally {setBusy(false)}
  }

  return <dialog className="userCompose" ref={dialog} aria-labelledby="messageTitle"
    onCancel={e=>{if(busy)e.preventDefault()}} onClose={close}>
    <div className="bizRow">
      <strong id="messageTitle">{recipient.name || "Message user"}</strong>
      <button className="userMail" aria-label="Close messages" onClick={()=>dialog.current.close()} disabled={busy}><X size={19}/></button>
    </div>
    <small>{recipient.email} · {preview?"Preview inbox only":"In-app support inbox"}</small>
    {threads.length>0 && <label>Conversation
      <select value={thread?.id || ""} disabled={busy} onChange={e=>choose(e.target.value)}>
        <option value="">New message</option>
        {threads.map(t=><option key={t.id} value={t.id}>{t.subject} · {statusLabel(t.status)} · {when(t.time)}</option>)}
      </select>
    </label>}
    {thread && <strong>{statusLabel(thread.status)}</strong>}
    {thread && <div className="userHistory" ref={history} tabIndex={0} aria-label="Conversation history">
      {[{text:thread.description,time:thread.time,support:thread.fromSupport},...thread.messages].map((m,i)=>
        <div key={i} className={m.support?"staff":""}>
          <small>{m.support?"Support":recipient.name || recipient.email} · {when(m.time)}</small>
          <p>{m.text || statusLabel(m.status)}</p>
        </div>)}
    </div>}
    <form onSubmit={send}>
      {!thread && <label>Subject<input value={subject} onChange={e=>setSubject(e.target.value)} required maxLength={120} disabled={busy}/></label>}
      <label>{thread?"Reply":"Message"}<textarea rows={4} value={text} onChange={e=>setText(e.target.value)} required maxLength={4000} disabled={busy}/></label>
      {notice && <small role="status">{notice}</small>}
      {error && <p role="alert">{error}</p>}
      <button className="primaryButton" disabled={busy || !text.trim() || (!thread && !subject.trim())}>
        {busy?"Please wait…":thread?"Send reply":preview?"Send preview message":"Send message"}
      </button>
    </form>
  </dialog>;
}
