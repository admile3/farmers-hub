import DailyOperationsTag from "../components/DailyOperationsTag.jsx";
import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import DailyOperationsReorder from "./DailyOperationsReorder.jsx";
import { localDateKey, taskRunsToday } from "../lib/routines";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Barcode,
  CircleHelp,
  ShoppingCart,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Edit3,
  History,
  MapPin,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  X
} from "lucide-react";

import ConfirmDialog from "../components/ConfirmDialog.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import StatCard from "../components/StatCard.jsx";
import StatusPill from "../components/StatusPill.jsx";
import Toast from "../components/Toast.jsx";
import WorkspacePanel from "../components/WorkspacePanel.jsx";
import { useAuth } from "../AuthContext.jsx";
import {
  completeDailyOperationTask,
  deleteDailyOperationLog,
  deleteDailyOperationStation,
  deleteDailyOperationTask,
  getDailyOperationLogs,
  getDailyOperationStations,
  getDailyOperationTasks,
  saveDailyOperationStation,
  saveDailyOperationTask
} from "../services/dailyOperationsService.js";

const WEEKDAYS = [
  { value: 0, label: "Sun" }, { value: 1, label: "Mon" }, { value: 2, label: "Tue" }, { value: 3, label: "Wed" },
  { value: 4, label: "Thu" }, { value: 5, label: "Fri" }, { value: 6, label: "Sat" }
];
const CATEGORIES = ["General", "Grow Room", "Harvest", "Production", "Packaging", "Market Prep", "Cleaning", "Equipment", "Livestock", "Kitchen", "Other"];
const blankTask = { tagFormat: "qr", id: "", name: "", description: "", stationId: "", stationName: "", category: "General", scheduleType: "daily", daysOfWeek: [], availableTime: "", dueTime: "", completionType: "simple", responseType: "none", unit: "", allowMultipleCompletions: false, barcode: "", active: true, sortOrder: 0 };
const blankStation = { id: "", name: "", description: "", category: "General", barcode: "", active: true, sortOrder: 0 };

function formatLongDate(date = new Date()) { return date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }); }
function toDate(value) { if (!value) return null; if (value.toDate) return value.toDate(); const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? null : parsed; }
function formatTime(value) { const date = toDate(value); return date ? date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : ""; }
function formatHistoryDate(dateKey) { if (!dateKey) return ""; const [year, month, day] = dateKey.split("-").map(Number); return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
function timeToMinutes(value) { if (!value) return null; const [hours, minutes] = value.split(":").map(Number); return hours * 60 + minutes; }
function getTaskState(task, logs, now = new Date()) { const taskLogs = logs.filter((log) => log.taskId === task.id); if (taskLogs.length) return { state: "complete", log: taskLogs[taskLogs.length - 1] }; const currentMinutes = now.getHours() * 60 + now.getMinutes(); const dueMinutes = timeToMinutes(task.dueTime); const availableMinutes = timeToMinutes(task.availableTime); if (dueMinutes !== null && currentMinutes > dueMinutes) return { state: "overdue", log: null }; if (availableMinutes !== null && currentMinutes < availableMinutes) return { state: "upcoming", log: null }; return { state: "due", log: null }; }
function taskStatusPill(state) { if (state === "complete") return <StatusPill label="Complete" variant="success" size="small" />; if (state === "overdue") return <StatusPill label="Overdue" variant="danger" size="small" />; if (state === "upcoming") return <StatusPill label="Upcoming" variant="neutral" size="small" />; return <StatusPill label="Ready" variant="info" size="small" />; }
export default function DailyOperations() {
  const { user } = useAuth();
  const [guide, setGuide] = useState(false);
  const scanRef = useRef(null);
  const [guideStep, setGuideStep] = useState(null);
  const [view,setView]=useState("today"); const [tasks,setTasks]=useState([]); const [stations,setStations]=useState([]); const [todayLogs,setTodayLogs]=useState([]); const [historyLogs,setHistoryLogs]=useState([]); const [loading,setLoading]=useState(true); const [taskEditor,setTaskEditor]=useState(null); const [stationEditor,setStationEditor]=useState(null); const [stationSort,setStationSort]=useState("alphabetical"); const [completionTask,setCompletionTask]=useState(null); const [completionValue,setCompletionValue]=useState(""); const [completionNotes,setCompletionNotes]=useState(""); const [scanValue,setScanValue]=useState(""); const [printItem,setPrintItem]=useState(null); const [confirmDelete,setConfirmDelete]=useState(null); const [toast,setToast]=useState({open:false,variant:"success",title:"",message:""});
  const todayKey=localDateKey(); const todayTasks=useMemo(()=>tasks.filter((task)=>taskRunsToday(task)),[tasks]); const completedTaskIds=useMemo(()=>new Set(todayLogs.map((log)=>log.taskId)),[todayLogs]); const completedCount=todayTasks.filter((task)=>completedTaskIds.has(task.id)).length; const overdueCount=todayTasks.filter((task)=>getTaskState(task,todayLogs).state==="overdue").length; const remainingCount=Math.max(todayTasks.length-completedCount,0); const completionPercent=todayTasks.length?Math.round((completedCount/todayTasks.length)*100):0;
  const groupedTodayTasks=useMemo(()=>todayTasks.reduce((groups,task)=>{const key=task.stationName||task.category||"General";if(!groups[key])groups[key]=[];groups[key].push(task);return groups;},Object.create(null)),[todayTasks]);
  const sortedStations=useMemo(()=>[...stations].sort((a,b)=>{if(stationSort==="category"){const c=String(a.category||"General").localeCompare(String(b.category||"General"),undefined,{sensitivity:"base"});if(c!==0)return c;}return String(a.name||"").localeCompare(String(b.name||""),undefined,{sensitivity:"base",numeric:true});}),[stations,stationSort]);
  async function loadData(){if(!user?.uid)return;setLoading(true);try{const[taskData,stationData,logData]=await Promise.all([getDailyOperationTasks(user.uid),getDailyOperationStations(user.uid),getDailyOperationLogs(user.uid,todayKey)]);setTasks(taskData);setStations(stationData);setTodayLogs(logData);}catch(error){console.error(error);showToast("error","Could not load Daily Operations",error.message);}finally{setLoading(false);}}
  useEffect(()=>{loadData();},[user?.uid]); useEffect(()=>{if(view==="scan"&&!completionTask&&!guide)scanRef.current?.focus();},[view,completionTask,guide]); function showToast(variant,title,message=""){setToast({open:true,variant,title,message});}
  async function loadHistory(){if(!user?.uid)return;try{setHistoryLogs(await getDailyOperationLogs(user.uid));setView("history");}catch(error){showToast("error","Could not load history",error.message);}}
  function beginCompletion(task,method="manual"){const existing=todayLogs.filter((log)=>log.taskId===task.id);if(existing.length&&!task.allowMultipleCompletions){showToast("info","Already completed today",`${task.name} was completed at ${formatTime(existing[existing.length-1].completedAt)}.`);return;}if(task.completionType==="reading"){setCompletionTask({...task,completionMethod:method});setCompletionValue("");setCompletionNotes("");return;}finishCompletion(task,method);}
  async function finishCompletion(task,method="manual",value="",notes=""){try{await completeDailyOperationTask(user.uid,task,{dateKey:todayKey,value,notes,completionMethod:method});setTodayLogs(await getDailyOperationLogs(user.uid,todayKey));setCompletionTask(null);showToast("success",`${task.name} completed`,`Logged at ${new Date().toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}.`);}catch(error){showToast("error","Could not complete task",error.message);}}
  async function handleScan(event){event.preventDefault();const code=scanValue.trim().toUpperCase();if(!code)return;const task=tasks.find((item)=>String(item.barcode||"").toUpperCase()===code);if(task){setScanValue("");beginCompletion(task,"barcode");if(task.completionType!=="reading")scanRef.current?.focus();return;}const station=stations.find((item)=>String(item.barcode||"").toUpperCase()===code);if(station){setScanValue("");setView("today");showToast("info",station.name,"Station found. Its tasks are shown in Today's Operations.");return;}showToast("warning","Barcode not recognized",code);setScanValue("");window.setTimeout(()=>scanRef.current?.focus(),50);}
  async function saveTask(event){event.preventDefault();const station=stations.find((item)=>item.id===taskEditor.stationId);try{await saveDailyOperationTask(user.uid,{...taskEditor,stationName:station?.name||""});setTaskEditor(null);await loadData();showToast("success","Routine saved","The task is ready for its scheduled days.");}catch(error){showToast("error","Could not save routine",error.message);}}
  async function saveStation(event){event.preventDefault();try{await saveDailyOperationStation(user.uid,stationEditor);setStationEditor(null);await loadData();showToast("success","Station saved");}catch(error){showToast("error","Could not save station",error.message);}}
  async function performDelete(){try{if(confirmDelete.type==="task")await deleteDailyOperationTask(user.uid,confirmDelete.item.id);if(confirmDelete.type==="station")await deleteDailyOperationStation(user.uid,confirmDelete.item.id);if(confirmDelete.type==="log")await deleteDailyOperationLog(user.uid,confirmDelete.item.id);setConfirmDelete(null);await loadData();if(view==="history")await loadHistory();showToast("success","Removed");}catch(error){showToast("error","Could not remove item",error.message);}}
  function printTag(item,type){setPrintItem({...item,type});}

  function newRoutine() {
    setTaskEditor({...blankTask, sortOrder: tasks.length});
    setView("routines");
  }

  return <>
    <ModuleHero eyebrow="Daily workflow" title="Daily Operations"
      description="Check off tasks, record readings and track supplies to reorder."
      icon={ClipboardCheck} accent="dailyOperations" actions={[
        {label:"Guide", icon:CircleHelp, variant:"secondary", onClick:()=>setGuide(true)},
        {label:"New Routine", icon:Plus, onClick:newRoutine}
      ]}/>
    <ModuleWalkthrough
        onStep={setGuideStep}
        result={toast?.variant === "success" ? toast.title : ""}
        reveal={setView}
        isOpen={guide} moduleKey="dailyOperations" title="How to Use Daily Operations" icon={ClipboardCheck} onClose={()=>setGuide(false)}>
      <h3>Today</h3>
      <p>Select the circle beside a task to complete it. Enter a reading when prompted. Open History to review readings or remove an incorrect entry.</p>
      <h3>Scan Task</h3>
      <p>Scan a task tag or enter its code and press Enter. Simple tasks are logged immediately. A station tag opens today’s checklist.</p>
      <h3>Routines</h3>
      <p>Choose New Routine to set a schedule and due time. Choose Barcode (Code 128) for a compatible 1D scanner or QR code for a 2D scanner. You can edit this choice and reprint a tag at any time. Use Stations &amp; Tags under Routines to group tasks by location and print tags.</p>
      <h3>Reorder</h3>
      <p>Set up supplies under Manage Tags. Scan an item when stock runs low and mark it ordered once purchased.</p>
    </ModuleWalkthrough>
    <ModuleShortcuts label="Daily Operations views" items={[
      ["today","Today",ClipboardCheck], ["scan","Scan Task",Barcode],
      ["routines","Routines",Settings2], ["reorder","Reorder",ShoppingCart]
    ].map(([key,label,icon])=>({label,icon,pressed:view===key,onClick:()=>setView(key)}))}/>
    <div className="dailyOpsWorkspaceContent">
    {view==="reorder" && <div className="dailyOpsReorderPage"><DailyOperationsReorder /></div>}
    <div className="dailyOperationsPage">
    {view==="today"?<>
      <section className="hubStatGrid catalogStats" aria-label="Today's progress">
        <StatCard icon={ClipboardCheck} label="Scheduled" value={todayTasks.length} sub="tasks today" accent="dailyOperations"/>
        <StatCard icon={CheckCircle2} label="Complete" value={completedCount} sub={completionPercent+"% done"} accent="green"/>
        <StatCard icon={Clock3} label="Remaining" value={remainingCount} sub="still open" accent="market"/>
        <StatCard icon={AlertTriangle} label="Overdue" value={overdueCount} sub={overdueCount?"past due":"none past due"} accent={overdueCount?"sourdough":"customers"}/>
      </section>
      <WorkspacePanel eyebrow="Today's operations" title={formatLongDate()} actions={[{label:"History",variant:"secondary",icon:History,onClick:loadHistory}]} description="Select a circle to complete a task or use Scan Task.">{loading?<p className="dailyOpsEmpty">Loading today's routine...</p>:null}{!loading&&!todayTasks.length?<div className="dailyOpsEmpty"><ClipboardCheck size={30}/><h3>No routines are scheduled today.</h3><p>Choose New Routine to schedule a task for today or another day.</p><button className="primaryButton compactPrimary" type="button" onClick={()=>{newRoutine();}}><Plus size={15}/>Create Routine</button></div>:null}<div className="dailyOpsGroups">{Object.entries(groupedTodayTasks).map(([group,groupTasks])=><section className="dailyOpsGroup" key={group}><div className="dailyOpsGroupHeader"><MapPin size={16}/><h4>{group}</h4><span>{groupTasks.filter((task)=>completedTaskIds.has(task.id)).length}/{groupTasks.length}</span></div><div className="dailyOpsTaskList">{groupTasks.map((task)=>{const status=getTaskState(task,todayLogs);return <div className={`dailyOpsTaskRow ${status.state}`} key={task.id}><button className="dailyOpsCompleteButton" type="button" onClick={()=>beginCompletion(task)} aria-label={`Complete ${task.name}`}>{status.state==="complete"?<CheckCircle2 size={24}/>:<span className="dailyOpsOpenCircle"/>}</button><div className="dailyOpsTaskMain"><div className="dailyOpsTaskTitleRow"><strong>{task.name}</strong>{taskStatusPill(status.state)}</div><div className="dailyOpsTaskMeta">{task.dueTime?<span><Clock3 size={13}/>Due {new Date(`2000-01-01T${task.dueTime}`).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}</span>:null}{status.log?<span>Completed {formatTime(status.log.completedAt)}{status.log.value!==""?` · ${status.log.value}${status.log.unit?` ${status.log.unit}`:""}`:""}</span>:null}{task.completionType==="reading"&&!status.log?<span>Reading required{task.unit?` · ${task.unit}`:""}</span>:null}</div></div><button className="dailyOpsIconButton" type="button" title="Print task tag" onClick={()=>printTag(task,"task")}><Printer size={16}/></button></div>;})}</div></section>)}</div></WorkspacePanel></>:null}
    {view==="routines"?<WorkspacePanel eyebrow="Routine builder" title="Recurring Tasks" description="Use New Routine to schedule tasks and set reading requirements." actions={[{label:"Stations & Tags",variant:"secondary",icon:MapPin,onClick:()=>setView("stations")}]}><div className="dailyOpsManageList">{tasks.map((task)=><div className="dailyOpsManageRow" key={task.id}><div><strong>{task.name}</strong><span>{task.stationName||task.category} · {task.scheduleType==="daily"?"Every day":task.scheduleType==="weekdays"?"Weekdays":(task.daysOfWeek||[]).map((day)=>WEEKDAYS.find((item)=>item.value===day)?.label).filter(Boolean).join(", ")} · {task.tagFormat==="code128"?"Barcode":"QR code"}</span></div><StatusPill label={task.active===false?"Inactive":"Active"} variant={task.active===false?"neutral":"success"} size="small"/><div className="dailyOpsRowActions"><button type="button" onClick={()=>setTaskEditor({...blankTask,...task})}><Edit3 size={15}/>Edit</button><button type="button" onClick={()=>printTag(task,"task")}><Printer size={15}/>Tag</button><button className="danger" type="button" onClick={()=>setConfirmDelete({type:"task",item:task})}><Trash2 size={15}/></button></div></div>)}{!tasks.length?<p className="dailyOpsEmpty">No routines yet. Choose New Routine to schedule your first task.</p>:null}</div></WorkspacePanel>:null}
    {view==="scan"?<WorkspacePanel eyebrow="Scanner mode" title="Scan a Task or Station" description="Keep this screen open. USB, Bluetooth, and 2.4 GHz scanners that type like a keyboard can submit tags here."><form className="dailyOpsScanPanel" onSubmit={handleScan}><div className="dailyOpsScanIcon"><Barcode size={44}/></div><label htmlFor="dailyOpsScanInput">Ready to scan</label><input id="dailyOpsScanInput" ref={scanRef} value={scanValue} onChange={(event)=>setScanValue(event.target.value)} autoComplete="off" placeholder="Scan barcode or type code"/><button className="primaryButton" type="submit">Process Scan</button><p>The scanner should be configured to send Enter after each scan. A successful task scan logs the completion immediately unless the routine requires a reading.</p></form></WorkspacePanel>:null}
    {view==="history"?<WorkspacePanel eyebrow="Audit trail" title="Completion History" description="Review completed tasks, readings and verification methods."><div className="dailyOpsHistoryList">{historyLogs.map((log)=><div className="dailyOpsHistoryRow" key={log.id}><div className="dailyOpsHistoryDate"><strong>{formatHistoryDate(log.dateKey)}</strong><span>{formatTime(log.completedAt)}</span></div><div><strong>{log.taskName}</strong><span>{log.stationName||"General"}{log.value!==""?` · ${log.value}${log.unit?` ${log.unit}`:""}`:""}</span></div><StatusPill label={log.completionMethod==="barcode"?"Scanned":"Manual"} variant={log.completionMethod==="barcode"?"info":"neutral"} size="small"/><button className="dailyOpsIconButton danger" type="button" title="Remove completion" onClick={()=>setConfirmDelete({type:"log",item:log})}><RotateCcw size={15}/></button></div>)}{!historyLogs.length?<p className="dailyOpsEmpty">No completion history yet.</p>:null}</div></WorkspacePanel>:null}
    {view==="stations"?<WorkspacePanel eyebrow="Physical workflow" title="Stations & Tags" description="Group routines by point of work and print station tags for your grow room, harvest area, production space, equipment, or market storage." actions={[{label:"New Station",icon:Plus,onClick:()=>setStationEditor({...blankStation,sortOrder:stations.length})}]}><div className="dailyOpsSortBar"><span>Sort by</span><select value={stationSort} onChange={(event)=>setStationSort(event.target.value)} aria-label="Sort stations"><option value="alphabetical">Alphabetical A–Z</option><option value="category">Category</option></select></div><div className="dailyOpsStationGrid">{sortedStations.map((station)=>{const linkedCount=tasks.filter((task)=>task.stationId===station.id).length;return <article className="dailyOpsStationCard" key={station.id}><div className="dailyOpsStationIcon"><MapPin size={20}/></div><div className="dailyOpsStationText"><strong>{station.name}</strong><span>{station.category||"General"} · {station.description||`${linkedCount} linked routines`}</span><code>{station.barcode}</code></div><div className="dailyOpsRowActions"><button type="button" aria-label="Close" onClick={()=>setStationEditor({...blankStation,...station})}><Edit3 size={15}/>Edit</button><button type="button" onClick={()=>printTag(station,"station")}><Printer size={15}/>Tag</button><button className="danger" type="button" onClick={()=>setConfirmDelete({type:"station",item:station})}><Trash2 size={15}/></button></div></article>;})}{!stations.length?<p className="dailyOpsEmpty">No stations yet. Stations are optional, but they make physical barcode workflows much easier to organize.</p>:null}</div></WorkspacePanel>:null}
    {taskEditor?<div className="dailyOpsModalOverlay" role="dialog" aria-modal="true"><form className="dailyOpsModal" onSubmit={saveTask}><div className="dailyOpsModalHeader"><div><p className="eyebrow">Routine</p><h3>{taskEditor.id?"Edit Routine":"New Routine"}</h3></div><button type="button" aria-label="Close" onClick={()=>setTaskEditor(null)}><X size={18}/></button></div><div className="dailyOpsFormGrid">
      {guideStep === "new" && !taskEditor.id && (
        <div className="wide routineGuideTip" role="status">
          <strong>{taskEditor.name.trim() ? "✓ Task named" : "✓ Routine form opened"}</strong>
          <p>Choose a task you actually do. Set “Schedule” to match how often you do it. Choose “Completion + reading” to record a measurement each time.</p>
        </div>
      )}
      <label className="wide">Task name<input required value={taskEditor.name} onChange={(e)=>setTaskEditor({...taskEditor,name:e.target.value})} placeholder="Morning watering"/></label><label>Category<select value={taskEditor.category} onChange={(e)=>setTaskEditor({...taskEditor,category:e.target.value})}>{CATEGORIES.map((category)=><option key={category}>{category}</option>)}</select></label><label>Station<select value={taskEditor.stationId} onChange={(e)=>setTaskEditor({...taskEditor,stationId:e.target.value})}><option value="">No station</option>{stations.filter((station)=>station.active!==false).map((station)=><option key={station.id} value={station.id}>{station.name}</option>)}</select></label><label>Schedule<select value={taskEditor.scheduleType} onChange={(e)=>setTaskEditor({...taskEditor,scheduleType:e.target.value})}><option value="daily">Every day</option><option value="weekdays">Weekdays</option><option value="custom">Specific days</option></select></label><label>Available after<input type="time" value={taskEditor.availableTime} onChange={(e)=>setTaskEditor({...taskEditor,availableTime:e.target.value})}/></label><label>Due by<input type="time" value={taskEditor.dueTime} onChange={(e)=>setTaskEditor({...taskEditor,dueTime:e.target.value})}/></label><label>Completion<select value={taskEditor.completionType} onChange={(e)=>setTaskEditor({...taskEditor,completionType:e.target.value,responseType:e.target.value==="reading"?"number":"none"})}><option value="simple">Simple completion</option><option value="reading">Completion + reading</option></select></label>{taskEditor.completionType==="reading"?<label>Reading unit<input value={taskEditor.unit} onChange={(e)=>setTaskEditor({...taskEditor,unit:e.target.value})} placeholder="pH, %, °F, EC..."/></label>:null}
      <label>Tag format
        <select value={taskEditor.tagFormat || "qr"} onChange={e=>setTaskEditor({...taskEditor,tagFormat:e.target.value})}>
          <option value="qr">QR code</option>
          <option value="code128">Barcode (Code 128)</option>
        </select>
        {guideStep === "new" && !taskEditor.id && <small>
          Use “Barcode (Code 128)” for a linear scanner or “QR code” for a QR reader. Select “Save Routine” when ready.
        </small>}
      </label>
      {taskEditor.scheduleType==="custom"?<div className="wide dailyOpsDayPicker"><span>Scheduled days</span>{WEEKDAYS.map((day)=><button key={day.value} type="button" className={(taskEditor.daysOfWeek||[]).includes(day.value)?"selected":""} onClick={()=>setTaskEditor({...taskEditor,daysOfWeek:(taskEditor.daysOfWeek||[]).includes(day.value)?taskEditor.daysOfWeek.filter((value)=>value!==day.value):[...(taskEditor.daysOfWeek||[]),day.value]})}>{day.label}</button>)}</div>:null}<label className="wide">Description<textarea rows="2" value={taskEditor.description} onChange={(e)=>setTaskEditor({...taskEditor,description:e.target.value})} placeholder="Optional instructions or reminder"/></label><label className="wide dailyOpsCheck"><input type="checkbox" checked={taskEditor.allowMultipleCompletions} onChange={(e)=>setTaskEditor({...taskEditor,allowMultipleCompletions:e.target.checked})}/>Allow this task to be completed multiple times per day</label><label className="dailyOpsCheck"><input type="checkbox" checked={taskEditor.active!==false} onChange={(e)=>setTaskEditor({...taskEditor,active:e.target.checked})}/>Active routine</label></div><div className="dailyOpsModalActions"><button className="secondaryButton" type="button" onClick={()=>setTaskEditor(null)}>Cancel</button><button className="primaryButton" type="submit"><Save size={15}/>Save Routine</button></div></form></div>:null}
    {stationEditor?<div className="dailyOpsModalOverlay" role="dialog" aria-modal="true"><form className="dailyOpsModal dailyOpsSmallModal" onSubmit={saveStation}><div className="dailyOpsModalHeader"><div><p className="eyebrow">Station</p><h3>{stationEditor.id?"Edit Station":"New Station"}</h3></div><button type="button" aria-label="Close" onClick={()=>setStationEditor(null)}><X size={18}/></button></div><div className="dailyOpsFormGrid"><label className="wide">Station name<input required value={stationEditor.name} onChange={(e)=>setStationEditor({...stationEditor,name:e.target.value})} placeholder="Harvest Station"/></label><label>Category<select value={stationEditor.category||"General"} onChange={(e)=>setStationEditor({...stationEditor,category:e.target.value})}>{CATEGORIES.map((category)=><option key={category}>{category}</option>)}</select></label><label className="wide">Description<textarea rows="2" value={stationEditor.description} onChange={(e)=>setStationEditor({...stationEditor,description:e.target.value})}/></label><label className="wide dailyOpsCheck"><input type="checkbox" checked={stationEditor.active!==false} onChange={(e)=>setStationEditor({...stationEditor,active:e.target.checked})}/>Active station</label></div><div className="dailyOpsModalActions"><button className="secondaryButton" type="button" onClick={()=>setStationEditor(null)}>Cancel</button><button className="primaryButton" type="submit"><Save size={15}/>Save Station</button></div></form></div>:null}
    {completionTask?<div className="dailyOpsModalOverlay" role="dialog" aria-modal="true"><form className="dailyOpsModal dailyOpsSmallModal" onSubmit={(event)=>{event.preventDefault();finishCompletion(completionTask,completionTask.completionMethod,completionValue,completionNotes);}}><div className="dailyOpsModalHeader"><div><p className="eyebrow">Reading required</p><h3>{completionTask.name}</h3></div><button type="button" aria-label="Close" onClick={()=>setCompletionTask(null)}><X size={18}/></button></div><div className="dailyOpsReadingInput"><label>Record reading<div><input autoFocus required type="number" step="any" value={completionValue} onChange={(e)=>setCompletionValue(e.target.value)}/><span>{completionTask.unit}</span></div></label><label>Notes<textarea rows="2" value={completionNotes} onChange={(e)=>setCompletionNotes(e.target.value)} placeholder="Optional"/></label></div><div className="dailyOpsModalActions"><button className="secondaryButton" type="button" onClick={()=>setCompletionTask(null)}>Cancel</button><button className="primaryButton" type="submit"><CheckCircle2 size={15}/>Complete Task</button></div></form></div>:null}
    {printItem && <DailyOperationsTag item={printItem} onClear={setPrintItem} />}
    <ConfirmDialog open={Boolean(confirmDelete)} title="Remove this item?" message={confirmDelete?.type==="log"?"This removes the completion record from history.":"This cannot be undone."} confirmLabel="Remove" onConfirm={performDelete} onCancel={()=>setConfirmDelete(null)} danger/><Toast {...toast} onClose={()=>setToast((current)=>({...current,open:false}))}/>
    </div>
    </div>
  </>;
}
