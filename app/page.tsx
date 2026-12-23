"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Account, Client, ID, Permission, Query, Role, TablesDB } from "appwrite";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity, ArrowRight, BarChart3, CalendarDays, Check, CheckCheck, ChevronDown,
  CircleHelp, Command, Flame, Flower2, Focus, Gauge, Goal, Leaf, LogOut,
  Moon, Plus, Search, Settings2, ShieldCheck, Sparkles, Sun, Target, Trash2,
  TrendingUp, Trophy, X, Zap
} from "lucide-react";

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || "";
const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "classshare-db";
const habitsTable = "hf_habits";
const logsTable = "hf_logs";
const goalsTable = "hf_goals";
const clientReady = Boolean(projectId);
const appwriteClient = new Client().setEndpoint(endpoint).setProject(projectId || "missing-project-id");
const account = new Account(appwriteClient);
const tables = new TablesDB(appwriteClient);

type Habit = { $id: string; title: string; description?: string; habit_type: "build" | "break"; icon?: string; color?: string; schedule_days?: number[]; is_archived?: boolean; created_at: string };
type Log = { $id: string; habit_id: string; log_date: string; status: "done" | "missed" | "slip"; note?: string };
type User = { $id: string; name?: string; email?: string };

const today = () => new Date().toLocaleDateString("en-CA");
const days = ["S", "M", "T", "W", "T", "F", "S"];
const navItems = [{ label: "Overview", Icon: Gauge }, { label: "My habits", Icon: CheckCheck }, { label: "Calendar", Icon: CalendarDays }, { label: "Insights", Icon: BarChart3 }, { label: "Goals", Icon: Target }];
const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d.toLocaleDateString("en-CA"); });

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [active, setActive] = useState("Overview");
  const [modal, setModal] = useState(false);
  const [habitTitle, setHabitTitle] = useState("");
  const [habitDescription, setHabitDescription] = useState("");
  const [habitType, setHabitType] = useState<"build" | "break">("build");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dark, setDark] = useState(true);
  const [search, setSearch] = useState("");

  async function loadData(current: User) {
    if (!clientReady) return;
    const [h, l] = await Promise.all([
      tables.listRows({ databaseId, tableId: habitsTable, queries: [Query.equal("owner_id", current.$id), Query.equal("is_archived", false), Query.limit(100)] }),
      tables.listRows({ databaseId, tableId: logsTable, queries: [Query.equal("owner_id", current.$id), Query.limit(300)] }),
    ]);
    setHabits(h.rows as unknown as Habit[]);
    setLogs(l.rows as unknown as Log[]);
  }

  useEffect(() => {
    if (!clientReady) { setLoading(false); return; }
    account.get().then(async (u) => { setUser(u as User); await loadData(u as User); }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const doneToday = logs.filter(l => l.log_date === today() && l.status === "done").length;
  const completion = habits.length ? Math.round((doneToday / habits.length) * 100) : 0;
  const visibleHabits = habits.filter(h => h.title.toLowerCase().includes(search.toLowerCase()));
  const weekStats = useMemo(() => week.map(date => logs.filter(l => l.log_date === date && l.status === "done").length), [logs]);
  const streak = useMemo(() => {
    let count = 0; const cursor = new Date();
    while (count < 365) { const key = cursor.toLocaleDateString("en-CA"); if (!logs.some(l => l.log_date === key && l.status === "done")) break; count++; cursor.setDate(cursor.getDate() - 1); }
    return count;
  }, [logs]);

  async function submitAuth(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if (authMode === "signup") await account.create({ userId: ID.unique(), email, password, name: name.trim() || email.split("@")[0] });
      await account.createEmailPasswordSession({ email, password });
      const u = await account.get(); setUser(u as User); await loadData(u as User);
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  async function addHabit(e: React.FormEvent) {
    e.preventDefault(); if (!user || !habitTitle.trim()) return; setBusy(true); setError("");
    try {
      await tables.createRow({
        databaseId, tableId: habitsTable, rowId: ID.unique(),
        data: { owner_id: user.$id, title: habitTitle.trim(), description: habitDescription.trim(), habit_type: habitType, icon: habitType === "build" ? "sparkles" : "leaf", color: habitType === "build" ? "violet" : "mint", schedule_days: [0,1,2,3,4,5,6], is_archived: false, created_at: new Date().toISOString() },
        permissions: [Permission.read(Role.user(user.$id)), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))],
      });
      await loadData(user); setHabitTitle(""); setHabitDescription(""); setModal(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save this habit."); }
    finally { setBusy(false); }
  }

  async function markHabit(habit: Habit, status: "done" | "slip") {
    if (!user) return; setBusy(true); setError("");
    try {
      const existing = logs.find(l => l.habit_id === habit.$id && l.log_date === today());
      const data = { owner_id: user.$id, habit_id: habit.$id, log_date: today(), status, note: "" };
      if (existing) await tables.updateRow({ databaseId, tableId: logsTable, rowId: existing.$id, data });
      else await tables.createRow({ databaseId, tableId: logsTable, rowId: ID.unique(), data: { ...data, created_at: new Date().toISOString() }, permissions: [Permission.read(Role.user(user.$id)), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))] });
      await loadData(user);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save your check-in."); }
    finally { setBusy(false); }
  }

  async function archiveHabit(habit: Habit) {
    if (!user) return;
    try { await tables.updateRow({ databaseId, tableId: habitsTable, rowId: habit.$id, data: { is_archived: true } }); await loadData(user); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not archive habit."); }
  }

  async function logout() { try { await account.deleteSession({ sessionId: "current" }); } finally { setUser(null); setHabits([]); setLogs([]); } }

  if (loading) return <main className="loading-screen"><div className="brand-mark"><Sparkles size={22}/></div><span>Preparing your space…</span></main>;

  if (!user) return <main className={dark ? "auth-page dark" : "auth-page light"}>
    <div className="auth-orb orb-one"/><div className="auth-orb orb-two"/>
    <nav className="auth-nav"><div className="brand"><div className="brand-mark"><Sparkles size={18}/></div><span>habitflow</span></div><button className="theme-toggle" onClick={() => setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button></nav>
    <section className="auth-layout">
      <div className="auth-copy"><div className="eyebrow"><span className="pulse-dot"/> YOUR DAILY RESET</div><h1>Small steps.<br/><em>Lasting change.</em></h1><p>A calmer way to build the habits that move your life forward. Progress, without the pressure.</p><div className="auth-proof"><div className="proof-icon"><Focus size={18}/></div><span>Make consistency feel natural.</span></div></div>
      <motion.div initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} className="auth-card glass-panel">
        <div className="auth-card-head"><div><div className="eyebrow">WELCOME TO HABITFLOW</div><h2>{authMode === "signup" ? "Create your space" : "Welcome back"}</h2><p>{authMode === "signup" ? "Your next chapter starts here." : "Pick up where you left off."}</p></div><div className="auth-symbol"><Flower2 size={22}/></div></div>
        <form onSubmit={submitAuth} className="auth-form">
          {authMode === "signup" && <label>Your name<input value={name} onChange={e=>setName(e.target.value)} placeholder="How should we call you?"/></label>}
          <label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
          <label>Password<input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
          {error && <div className="error-msg">{error}</div>}
          {!clientReady && <div className="error-msg">Appwrite is not configured yet. Add the public environment variables in Vercel.</div>}
          <button className="primary-btn full" disabled={busy || !clientReady}>{busy ? "Please wait…" : authMode === "signup" ? "Create account" : "Sign in"} <ArrowRight size={17}/></button>
        </form>
        <div className="auth-switch">{authMode === "signup" ? "Already have an account?" : "New to HabitFlow?"} <button onClick={()=>{setAuthMode(authMode === "signup" ? "login" : "signup");setError("");}}>{authMode === "signup" ? "Sign in" : "Create account"}</button></div>
        <div className="secure-note"><ShieldCheck size={14}/> Your data is private to your account</div>
      </motion.div>
    </section>
    <div className="auth-footer">A little better, a little more often. <span>© 2026 HabitFlow</span></div>
  </main>;

  return <main className={dark ? "app-shell dark" : "app-shell light"}>
    <aside className="sidebar glass-panel">
      <div className="brand"><div className="brand-mark"><Sparkles size={18}/></div><span>habitflow</span></div>
      <div className="workspace-pill"><div className="workspace-avatar">{(user.name || user.email || "H")[0].toUpperCase()}</div><div><b>My space</b><small>Personal workspace</small></div><ChevronDown size={14}/></div>
      <div className="nav-label">WORKSPACE</div>
      <nav className="side-nav">
        {navItems.map(({label,Icon}) => <button key={label} className={active === label ? "nav-item active" : "nav-item"} onClick={()=>setActive(label)}><Icon size={17}/>{label}{label === "My habits" && <span className="nav-count">{habits.length}</span>}</button>)}
      </nav>
      <div className="nav-label bottom-label">PREFERENCES</div>
      <button className="nav-item" onClick={()=>setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}Appearance</button>
      <button className="nav-item" onClick={()=>setError("Settings are coming soon.")}><Settings2 size={17}/>Settings</button>
      <div className="sidebar-bottom"><div className="mini-card"><div className="mini-card-icon"><Zap size={16}/></div><b>Keep your rhythm</b><p>Small wins add up. Show up for today.</p><div className="mini-progress"><span style={{width: completion+"%"}}/></div></div><button className="profile-row" onClick={logout}><div className="profile-avatar">{(user.name || user.email || "H")[0].toUpperCase()}</div><div className="profile-info"><b>{user.name || "Your account"}</b><small>{user.email}</small></div><LogOut size={16}/></button></div>
    </aside>
    <section className="main-area">
      <header className="topbar"><div className="crumb">Workspace <span>/</span> <b>{active}</b></div><div className="top-actions"><div className="date-chip"><CalendarDays size={15}/>{new Date().toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}</div><button className="icon-btn" onClick={()=>setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button><div className="top-avatar">{(user.name || user.email || "H")[0].toUpperCase()}</div></div></header>
      <div className="content-wrap">
        {error && <div className="toast-error">{error}<button onClick={()=>setError("")}><X size={15}/></button></div>}
        <AnimatePresence mode="wait">
          <motion.div key={active} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.2}}>
            <div className="page-heading"><div><div className="eyebrow"><span className="pulse-dot"/> YOUR PERSONAL GROWTH SPACE</div><h1>{active === "Overview" ? <>Good to see you, <em>{(user.name || "friend").split(" ")[0]}.</em></> : active}</h1><p>{active === "Overview" ? "A new day is a fresh chance to keep your promises to yourself." : "Build a steady rhythm, one day at a time."}</p></div><button className="primary-btn" onClick={()=>setModal(true)}><Plus size={17}/> New habit</button></div>
            {active === "Overview" && <>
              <div className="stats-grid">
                <div className="stat-card glass-panel"><div className="stat-top"><span>Today's progress</span><div className="stat-icon violet"><Activity size={17}/></div></div><div className="stat-value">{completion}<small>%</small></div><div className="stat-foot"><span>{doneToday} of {habits.length} habits completed</span><span className="trend"><TrendingUp size={13}/> Today</span></div><div className="stat-line"><span style={{width:completion+"%"}}/></div></div>
                <div className="stat-card glass-panel"><div className="stat-top"><span>Current streak</span><div className="stat-icon orange"><Flame size={17}/></div></div><div className="stat-value">{streak}<small> days</small></div><div className="stat-foot"><span>Keep your momentum going</span><span className="trend orange-text">On track</span></div><div className="stat-line orange-line"><span style={{width:Math.min(streak*12,100)+"%"}}/></div></div>
                <div className="stat-card glass-panel"><div className="stat-top"><span>Active habits</span><div className="stat-icon mint"><Leaf size={17}/></div></div><div className="stat-value">{habits.length}<small> habits</small></div><div className="stat-foot"><span>Intentions you are nurturing</span><span className="trend mint-text"><Sparkles size={13}/> Growing</span></div><div className="stat-line mint-line"><span style={{width:Math.min(habits.length*15,100)+"%"}}/></div></div>
              </div>
              <div className="dashboard-grid">
                <section className="panel glass-panel habit-panel"><div className="panel-head"><div><h3>Today's habits</h3><p>Your small wins for today</p></div><button className="text-btn" onClick={()=>setActive("My habits")}>View all <ArrowRight size={14}/></button></div>
                  {habits.length === 0 ? <div className="empty-state"><div className="empty-icon"><Flower2 size={24}/></div><b>Your journey starts with one habit</b><p>Add something small you would like to do consistently.</p><button className="secondary-btn" onClick={()=>setModal(true)}><Plus size={15}/> Add your first habit</button></div> : <div className="habit-list">{habits.slice(0,6).map(h=>{const log=logs.find(l=>l.habit_id===h.$id&&l.log_date===today());return <div className="habit-row" key={h.$id}><div className={"habit-symbol "+(h.habit_type==="build"?"symbol-violet":"symbol-mint")}>{h.habit_type==="build"?<Sparkles size={17}/>:<Leaf size={17}/>}</div><div className="habit-main"><b>{h.title}</b><small>{h.description || (h.habit_type==="build"?"Build a positive routine":"A mindful change")}</small></div><span className={"habit-tag "+(h.habit_type==="build"?"tag-violet":"tag-mint")}>{h.habit_type==="build"?"Build":"Break"}</span><button disabled={busy} className={log?.status==="done"?"check-btn checked":"check-btn"} onClick={()=>markHabit(h,"done")} title={log?.status==="done"?"Completed":"Mark complete"}>{log?.status==="done"?<Check size={17}/>:<span/>}</button></div>})}</div>}
                </section>
                <section className="panel glass-panel week-panel"><div className="panel-head"><div><h3>Your week</h3><p>Little by little, day by day</p></div><div className="week-icon"><BarChart3 size={17}/></div></div><div className="week-bars">{weekStats.map((n,i)=><div className="week-col" key={week[i]}><div className="bar-track"><motion.div initial={{height:0}} animate={{height:Math.max(n*22, n?18:4)+"px"}} className="bar-fill"/></div><span>{days[new Date(week[i]+"T12:00:00").getDay()]}</span></div>)}</div><div className="week-legend"><span><i/> Completed check-ins</span><b>{weekStats.reduce((a,b)=>a+b,0)} <small>this week</small></b></div></section>
              </div>
              <section className="quote-strip glass-panel"><div className="quote-mark">“</div><div><b>Consistency is built in the ordinary moments.</b><p>You don't need a perfect day. Just one intentional step.</p></div><div className="quote-spark"><Sparkles size={20}/></div></section>
            </>}
            {active === "My habits" && <section className="panel glass-panel full-panel"><div className="panel-head"><div><h3>All habits</h3><p>Every routine begins with a choice.</p></div><div className="search-box"><Search size={15}/><input placeholder="Find a habit…" value={search} onChange={e=>setSearch(e.target.value)}/></div></div>{visibleHabits.length===0?<div className="empty-state"><div className="empty-icon"><Flower2 size={24}/></div><b>No habits yet</b><p>Add a habit to begin shaping your day.</p><button className="secondary-btn" onClick={()=>setModal(true)}><Plus size={15}/> Create habit</button></div>:<div className="habit-list">{visibleHabits.map(h=><div className="habit-row" key={h.$id}><div className={"habit-symbol "+(h.habit_type==="build"?"symbol-violet":"symbol-mint")}>{h.habit_type==="build"?<Sparkles size={17}/>:<Leaf size={17}/>}</div><div className="habit-main"><b>{h.title}</b><small>{h.description || "A little progress every day"}</small></div><span className={"habit-tag "+(h.habit_type==="build"?"tag-violet":"tag-mint")}>{h.habit_type==="build"?"Build":"Break"}</span><button disabled={busy} className={logs.some(l=>l.habit_id===h.$id&&l.log_date===today()&&l.status==="done")?"check-btn checked":"check-btn"} onClick={()=>markHabit(h,"done")}><Check size={17}/></button>{h.habit_type==="break" && <button className="text-btn" onClick={()=>markHabit(h,"slip")}>Slip</button>}<button className="icon-btn subtle" onClick={()=>archiveHabit(h)} title="Archive habit"><Trash2 size={15}/></button></div>)}</div>}</section>}
            {active === "Calendar" && <section className="panel glass-panel full-panel"><div className="panel-head"><div><h3>Last seven days</h3><p>A simple view of your check-ins.</p></div></div><div className="calendar-grid">{week.map(date=><div className="calendar-day" key={date}><span>{new Date(date+"T12:00:00").toLocaleDateString("en-US",{weekday:"short"})}</span><b>{new Date(date+"T12:00:00").getDate()}</b><div className="calendar-dots">{logs.filter(l=>l.log_date===date&&l.status==="done").slice(0,5).map(l=><i key={l.$id}/>)}</div><small>{logs.filter(l=>l.log_date===date&&l.status==="done").length} done</small></div>)}</div></section>}
            {active === "Insights" && <div className="stats-grid"><div className="stat-card glass-panel"><div className="stat-top"><span>Check-ins this week</span><div className="stat-icon violet"><CheckCheck size={17}/></div></div><div className="stat-value">{weekStats.reduce((a,b)=>a+b,0)}</div><div className="stat-foot"><span>Recorded completions</span></div></div><div className="stat-card glass-panel"><div className="stat-top"><span>Best day</span><div className="stat-icon mint"><Trophy size={17}/></div></div><div className="stat-value">{Math.max(0,...weekStats)}</div><div className="stat-foot"><span>Most check-ins in one day</span></div></div><div className="stat-card glass-panel"><div className="stat-top"><span>Active habits</span><div className="stat-icon orange"><Target size={17}/></div></div><div className="stat-value">{habits.length}</div><div className="stat-foot"><span>Habits in your routine</span></div></div></div>}
            {active === "Goals" && <section className="panel glass-panel full-panel"><div className="panel-head"><div><h3>Goals</h3><p>Keep the bigger picture in sight.</p></div></div><div className="empty-state"><div className="empty-icon"><Goal size={24}/></div><b>Make room for bigger intentions</b><p>Goal planning is coming in the next update. Your habits are the building blocks.</p></div></section>}
          </motion.div>
        </AnimatePresence>
      </div>
      <footer className="main-footer"><span>Made for steady progress.</span><span><CircleHelp size={13}/> One day at a time</span></footer>
    </section>
    <AnimatePresence>{modal && <motion.div className="modal-backdrop" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><motion.div className="modal-card glass-panel" initial={{opacity:0,y:16,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:10,scale:.98}}><div className="modal-head"><div><div className="eyebrow">A NEW BEGINNING</div><h2>Create a habit</h2><p>Keep it simple. Make it yours.</p></div><button className="icon-btn" onClick={()=>setModal(false)}><X size={18}/></button></div><form onSubmit={addHabit} className="auth-form"><label>Habit name<input required maxLength={120} value={habitTitle} onChange={e=>setHabitTitle(e.target.value)} placeholder="e.g. Read for 10 minutes"/></label><label>What does it mean to you?<textarea value={habitDescription} onChange={e=>setHabitDescription(e.target.value)} placeholder="A short reminder of why this matters…" rows={3}/></label><div className="type-picker"><button type="button" className={habitType==="build"?"type-option selected":"type-option"} onClick={()=>setHabitType("build")}><Sparkles size={16}/> Build a habit</button><button type="button" className={habitType==="break"?"type-option selected":"type-option"} onClick={()=>setHabitType("break")}><Leaf size={16}/> Change a pattern</button></div><button className="primary-btn full" disabled={busy}>{busy?"Saving…":"Create habit"} <ArrowRight size={17}/></button></form></motion.div></motion.div>}</AnimatePresence>
  </main>;
}