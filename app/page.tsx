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
const days = ["ی", "د", "س", "چ", "پ", "ج", "ش"];
const navItems = [{ label: "نمای کلی", Icon: Gauge }, { label: "عادت‌های من", Icon: CheckCheck }, { label: "تقویم", Icon: CalendarDays }, { label: "گزارش‌ها", Icon: BarChart3 }, { label: "هدف‌ها", Icon: Target }];
const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d.toLocaleDateString("en-CA"); });

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [active, setActive] = useState("نمای کلی");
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
      if (authMode === "signup") {
        await account.create({ userId: ID.unique(), email: email.trim().toLowerCase(), password, name: name.trim() || email.split("@")[0] });
      }
      await account.createEmailPasswordSession({ email: email.trim().toLowerCase(), password });
      const u = await account.get();
      setUser(u as User);
      try { await loadData(u as User); }
      catch { setError("حساب ساخته شد و وارد شدید، اما بارگذاری اطلاعات با مشکل روبه‌رو شد. لطفاً تنظیمات دیتابیس Appwrite را بررسی کنید."); }
    } catch (err) {
      const e = err as { code?: number; type?: string; message?: string };
      const msg = e?.message || "";
      if (e?.code === 409 || e?.type?.includes("user_already_exists")) setError("این ایمیل قبلاً ثبت شده است. از گزینهٔ «ورود به حساب» استفاده کنید.");
      else if (e?.type?.includes("user_invalid_credentials") || e?.code === 401) setError("ایمیل یا رمز عبور اشتباه است.");
      else if (e?.type?.includes("password")) setError("رمز عبور باید حداقل ۸ کاراکتر باشد.");
      else if (msg.toLowerCase().includes("network") || msg.toLowerCase().includes("fetch")) setError("ارتباط با سرور برقرار نشد. اتصال اینترنت و دامنهٔ مجاز Appwrite را بررسی کنید.");
      else setError(msg || "عملیات انجام نشد. دوباره تلاش کنید.");
    } finally { setBusy(false); }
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
    } catch (err) { setError(err instanceof Error ? err.message : "ذخیرهٔ عادت انجام نشد."); }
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
    } catch (err) { setError(err instanceof Error ? err.message : "ثبت وضعیت عادت انجام نشد."); }
    finally { setBusy(false); }
  }

  async function archiveHabit(habit: Habit) {
    if (!user) return;
    try { await tables.updateRow({ databaseId, tableId: habitsTable, rowId: habit.$id, data: { is_archived: true } }); await loadData(user); }
    catch (err) { setError(err instanceof Error ? err.message : "بایگانی عادت انجام نشد."); }
  }

  async function logout() { try { await account.deleteSession({ sessionId: "current" }); } finally { setUser(null); setHabits([]); setLogs([]); } }

  if (loading) return <main className="loading-screen"><div className="brand-mark"><Sparkles size={22}/></div><span>فضای شما در حال آماده‌سازی است…</span></main>;

  if (!user) return <main className={dark ? "auth-page dark" : "auth-page light"}>
    <div className="auth-orb orb-one"/><div className="auth-orb orb-two"/>
    <nav className="auth-nav"><div className="brand"><div className="brand-mark"><Sparkles size={18}/></div><span>habitflow</span></div><span className="creator-credit">ساخته شده توسط <a href="https://parsapourakbari.ir" target="_blank" rel="noopener noreferrer">پارسا پوراکبری</a></span><button className="theme-toggle" onClick={() => setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button></nav>
    <section className="auth-layout">
      <div className="auth-copy"><div className="eyebrow"><span className="pulse-dot"/> شروعی تازه، هر روز</div><h1>قدم‌های کوچک.<br/><em>تغییرهای ماندگار.</em></h1><p>راهی آرام‌تر برای ساخت عادت‌هایی که زندگی‌ات را پیش می‌برند؛ بدون فشار برای بی‌نقص بودن.</p><div className="auth-proof"><div className="proof-icon"><Focus size={18}/></div><span>پیوستگی را به بخشی طبیعی از زندگی تبدیل کن.</span></div></div>
      <motion.div initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} className="auth-card glass-panel">
        <div className="auth-card-head"><div><div className="eyebrow">به هبیت‌فلو خوش آمدید</div><h2>{authMode === "signup" ? "حساب خود را بسازید" : "خوش برگشتید"}</h2><p>{authMode === "signup" ? "مسیر تازهٔ شما از اینجا آغاز می‌شود." : "از همان‌جایی که متوقف شدید ادامه دهید."}</p></div><div className="auth-symbol"><Flower2 size={22}/></div></div>
        <form onSubmit={submitAuth} className="auth-form">
          {authMode === "signup" && <label>نام شما<input value={name} onChange={e=>setName(e.target.value)} placeholder="نامتان را وارد کنید"/></label>}
          <label>نشانی ایمیل<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
          <label>رمز عبور<input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="حداقل ۸ نویسه"/></label>
          {error && <div className="error-msg">{error}</div>}
          {!clientReady && <div className="error-msg">تنظیمات اتصال به Appwrite کامل نیست. متغیرهای محیطی عمومی را در Vercel تنظیم کنید.</div>}
          <button className="primary-btn full" disabled={busy || !clientReady}>{busy ? "لطفاً صبر کنید…" : authMode === "signup" ? "ساخت حساب" : "ورود"} <ArrowRight size={17}/></button>
        </form>
        <div className="auth-switch">{authMode === "signup" ? "قبلاً حساب ساخته‌اید؟" : "هنوز در هبیت‌فلو حساب ندارید؟"} <button onClick={()=>{setAuthMode(authMode === "signup" ? "login" : "signup");setError("");}}>{authMode === "signup" ? "ورود" : "ساخت حساب"}</button></div>
        <div className="secure-note"><ShieldCheck size={14}/> اطلاعات شما فقط در حساب خودتان ذخیره می‌شود</div>
      </motion.div>
    </section>
    <div className="auth-footer">هر روز کمی بهتر، با تداوم. <span>© ۲۰۲۶ هبیت‌فلو</span></div>
  </main>;

  return <main className={dark ? "app-shell dark" : "app-shell light"}>
    <aside className="sidebar glass-panel">
      <div className="brand"><div className="brand-mark"><Sparkles size={18}/></div><span>habitflow</span></div>
      <div className="workspace-pill"><div className="workspace-avatar">{(user.name || user.email || "H")[0].toUpperCase()}</div><div><b>فضای من</b><small>فضای شخصی</small></div><ChevronDown size={14}/></div>
      <div className="nav-label">محیط کار</div>
      <nav className="side-nav">
        {navItems.map(({label,Icon}) => <button key={label} className={active === label ? "nav-item active" : "nav-item"} onClick={()=>setActive(label)}><Icon size={17}/>{label}{label === "عادت‌های من" && <span className="nav-count">{habits.length}</span>}</button>)}
      </nav>
      <div className="nav-label bottom-label">تنظیمات</div>
      <button className="nav-item" onClick={()=>setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}ظاهر</button>
      <button className="nav-item" onClick={()=>setError("بخش تنظیمات به‌زودی اضافه می‌شود.")}><Settings2 size={17}/>تنظیمات</button>
      <div className="sidebar-bottom"><div className="mini-card"><div className="mini-card-icon"><Zap size={16}/></div><b>ریتم خودت را حفظ کن</b><p>قدم‌های کوچک روی هم جمع می‌شوند. امروز حاضر باش.</p><div className="mini-progress"><span style={{width: completion+"%"}}/></div></div><button className="profile-row" onClick={logout}><div className="profile-avatar">{(user.name || user.email || "H")[0].toUpperCase()}</div><div className="profile-info"><b>{user.name || "حساب کاربری"}</b><small>{user.email}</small></div><LogOut size={16}/></button></div>
    </aside>
    <section className="main-area">
      <header className="topbar"><div className="crumb">محیط کار <span>/</span> <b>{active}</b></div><div className="top-actions"><span className="creator-credit">ساخته شده توسط <a href="https://parsapourakbari.ir" target="_blank" rel="noopener noreferrer">پارسا پوراکبری</a></span><div className="date-chip"><CalendarDays size={15}/>{new Date().toLocaleDateString("fa-IR",{weekday:"short",month:"short",day:"numeric"})}</div><button className="icon-btn" onClick={()=>setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button><div className="top-avatar">{(user.name || user.email || "H")[0].toUpperCase()}</div></div></header>
      <div className="content-wrap">
        {error && <div className="toast-error">{error}<button onClick={()=>setError("")}><X size={15}/></button></div>}
        <AnimatePresence mode="wait">
          <motion.div key={active} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.2}}>
            <div className="page-heading"><div><div className="eyebrow"><span className="pulse-dot"/> فضای رشد شخصی شما</div><h1>{active === "نمای کلی" ? <>خوش آمدی، <em>{(user.name || "دوست من").split(" ")[0]}.</em></> : active}</h1><p>{active === "نمای کلی" ? "هر روز فرصتی تازه برای پایبندی به قول‌هایی است که به خودت داده‌ای." : "هر روز، قدمی برای ساختن یک روند پایدار."}</p></div><button className="primary-btn" onClick={()=>setModal(true)}><Plus size={17}/> عادت جدید</button></div>
            {active === "نمای کلی" && <>
              <div className="stats-grid">
                <div className="stat-card glass-panel"><div className="stat-top"><span>پیشرفت امروز</span><div className="stat-icon violet"><Activity size={17}/></div></div><div className="stat-value">{completion}<small>%</small></div><div className="stat-foot"><span>{doneToday} از {habits.length} عادت انجام‌شده</span><span className="trend"><TrendingUp size={13}/> امروز</span></div><div className="stat-line"><span style={{width:completion+"%"}}/></div></div>
                <div className="stat-card glass-panel"><div className="stat-top"><span>تداوم فعلی</span><div className="stat-icon orange"><Flame size={17}/></div></div><div className="stat-value">{streak}<small> روز</small></div><div className="stat-foot"><span>به مسیرت ادامه بده</span><span className="trend orange-text">در مسیر</span></div><div className="stat-line orange-line"><span style={{width:Math.min(streak*12,100)+"%"}}/></div></div>
                <div className="stat-card glass-panel"><div className="stat-top"><span>عادت‌های فعال</span><div className="stat-icon mint"><Leaf size={17}/></div></div><div className="stat-value">{habits.length}<small> عادت</small></div><div className="stat-foot"><span>عادت‌هایی که پرورش می‌دهی</span><span className="trend mint-text"><Sparkles size={13}/> در حال رشد</span></div><div className="stat-line mint-line"><span style={{width:Math.min(habits.length*15,100)+"%"}}/></div></div>
              </div>
              <div className="dashboard-grid">
                <section className="panel glass-panel habit-panel"><div className="panel-head"><div><h3>عادت‌های امروز</h3><p>موفقیت‌های کوچک امروزت</p></div><button className="text-btn" onClick={()=>setActive("عادت‌های من")}>مشاهدهٔ همه <ArrowRight size={14}/></button></div>
                  {habits.length === 0 ? <div className="empty-state"><div className="empty-icon"><Flower2 size={24}/></div><b>مسیر تو با یک عادت آغاز می‌شود</b><p>یک کار کوچک انتخاب کن که می‌خواهی به‌طور پیوسته انجامش دهی.</p><button className="secondary-btn" onClick={()=>setModal(true)}><Plus size={15}/> اولین عادتت را اضافه کن</button></div> : <div className="habit-list">{habits.slice(0,6).map(h=>{const log=logs.find(l=>l.habit_id===h.$id&&l.log_date===today());return <div className="habit-row" key={h.$id}><div className={"habit-symbol "+(h.habit_type==="build"?"symbol-violet":"symbol-mint")}>{h.habit_type==="build"?<Sparkles size={17}/>:<Leaf size={17}/>}</div><div className="habit-main"><b>{h.title}</b><small>{h.description || (h.habit_type==="build"?"ساخت یک عادت مثبت":"تغییری آگاهانه")}</small></div><span className={"habit-tag "+(h.habit_type==="build"?"tag-violet":"tag-mint")}>{h.habit_type==="build"?"ساخت":"ترک"}</span><button disabled={busy} className={log?.status==="done"?"check-btn checked":"check-btn"} onClick={()=>markHabit(h,"done")} title={log?.status==="done"?"انجام‌شده":"ثبت انجام عادت"}>{log?.status==="done"?<Check size={17}/>:<span/>}</button></div>})}</div>}
                </section>
                <section className="panel glass-panel week-panel"><div className="panel-head"><div><h3>هفتهٔ تو</h3><p>کم‌کم، روزبه‌روز</p></div><div className="week-icon"><BarChart3 size={17}/></div></div><div className="week-bars">{weekStats.map((n,i)=><div className="week-col" key={week[i]}><div className="bar-track"><motion.div initial={{height:0}} animate={{height:Math.max(n*22, n?18:4)+"px"}} className="bar-fill"/></div><span>{days[new Date(week[i]+"T12:00:00").getDay()]}</span></div>)}</div><div className="week-legend"><span><i/> ثبت‌های انجام‌شده</span><b>{weekStats.reduce((a,b)=>a+b,0)} <small>این هفته</small></b></div></section>
              </div>
              <section className="quote-strip glass-panel"><div className="quote-mark">“</div><div><b>پیوستگی در لحظه‌های معمولی ساخته می‌شود.</b><p>لازم نیست روزی بی‌نقص داشته باشی؛ فقط یک قدم آگاهانه بردار.</p></div><div className="quote-spark"><Sparkles size={20}/></div></section>
            </>}
            {active === "عادت‌های من" && <section className="panel glass-panel full-panel"><div className="panel-head"><div><h3>همهٔ عادت‌ها</h3><p>هر روال با یک انتخاب آغاز می‌شود.</p></div><div className="search-box"><Search size={15}/><input placeholder="جست‌وجوی عادت…" value={search} onChange={e=>setSearch(e.target.value)}/></div></div>{visibleHabits.length===0?<div className="empty-state"><div className="empty-icon"><Flower2 size={24}/></div><b>هنوز عادتی ثبت نشده</b><p>برای ساختن روزت، یک عادت اضافه کن.</p><button className="secondary-btn" onClick={()=>setModal(true)}><Plus size={15}/> ساخت عادت</button></div>:<div className="habit-list">{visibleHabits.map(h=><div className="habit-row" key={h.$id}><div className={"habit-symbol "+(h.habit_type==="build"?"symbol-violet":"symbol-mint")}>{h.habit_type==="build"?<Sparkles size={17}/>:<Leaf size={17}/>}</div><div className="habit-main"><b>{h.title}</b><small>{h.description || "هر روز، قدمی کوچک به‌سوی پیشرفت."}</small></div><span className={"habit-tag "+(h.habit_type==="build"?"tag-violet":"tag-mint")}>{h.habit_type==="build"?"ساخت":"ترک"}</span><button disabled={busy} className={logs.some(l=>l.habit_id===h.$id&&l.log_date===today()&&l.status==="done")?"check-btn checked":"check-btn"} onClick={()=>markHabit(h,"done")}><Check size={17}/></button>{h.habit_type==="break" && <button className="text-btn" onClick={()=>markHabit(h,"slip")}>لغزش</button>}<button className="icon-btn subtle" onClick={()=>archiveHabit(h)} title="بایگانی عادت"><Trash2 size={15}/></button></div>)}</div>}</section>}
            {active === "تقویم" && <section className="panel glass-panel full-panel"><div className="panel-head"><div><h3>هفت روز گذشته</h3><p>نمایی ساده از ثبت‌های روزانهٔ تو.</p></div></div><div className="calendar-grid">{week.map(date=><div className="calendar-day" key={date}><span>{new Date(date+"T12:00:00").toLocaleDateString("fa-IR",{weekday:"short"})}</span><b>{new Date(date+"T12:00:00").getDate()}</b><div className="calendar-dots">{logs.filter(l=>l.log_date===date&&l.status==="done").slice(0,5).map(l=><i key={l.$id}/>)}</div><small>{logs.filter(l=>l.log_date===date&&l.status==="done").length} انجام‌شده</small></div>)}</div></section>}
            {active === "گزارش‌ها" && <div className="stats-grid"><div className="stat-card glass-panel"><div className="stat-top"><span>ثبت‌های این هفته</span><div className="stat-icon violet"><CheckCheck size={17}/></div></div><div className="stat-value">{weekStats.reduce((a,b)=>a+b,0)}</div><div className="stat-foot"><span>موارد انجام‌شده</span></div></div><div className="stat-card glass-panel"><div className="stat-top"><span>بهترین روز</span><div className="stat-icon mint"><Trophy size={17}/></div></div><div className="stat-value">{Math.max(0,...weekStats)}</div><div className="stat-foot"><span>بیشترین ثبت در یک روز</span></div></div><div className="stat-card glass-panel"><div className="stat-top"><span>عادت‌های فعال</span><div className="stat-icon orange"><Target size={17}/></div></div><div className="stat-value">{habits.length}</div><div className="stat-foot"><span>عادت‌های برنامه‌ات</span></div></div></div>}
            {active === "هدف‌ها" && <section className="panel glass-panel full-panel"><div className="panel-head"><div><h3>هدف‌ها</h3><p>نگاهت را به تصویر بزرگ‌تر حفظ کن.</p></div></div><div className="empty-state"><div className="empty-icon"><Goal size={24}/></div><b>برای هدف‌های بزرگ‌تر جا باز کن</b><p>برنامه‌ریزی هدف‌ها در به‌روزرسانی بعدی اضافه می‌شود. عادت‌ها، پایه‌های ساخت آن هستند.</p></div></section>}
          </motion.div>
        </AnimatePresence>
      </div>
      <footer className="main-footer"><span>ساخته‌شده برای پیشرفت پیوسته.</span><span><CircleHelp size={13}/> هر روز، یک قدم</span></footer>
    </section>
    <AnimatePresence>{modal && <motion.div className="modal-backdrop" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><motion.div className="modal-card glass-panel" initial={{opacity:0,y:16,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:10,scale:.98}}><div className="modal-head"><div><div className="eyebrow">یک شروع تازه</div><h2>ساخت عادت</h2><p>ساده شروع کن و آن را به سبک خودت بساز.</p></div><button className="icon-btn" onClick={()=>setModal(false)}><X size={18}/></button></div><form onSubmit={addHabit} className="auth-form"><label>نام عادت<input required maxLength={120} value={habitTitle} onChange={e=>setHabitTitle(e.target.value)} placeholder="مثلاً ۱۰ دقیقه مطالعه"/></label><label>این عادت چه معنایی برایت دارد؟<textarea value={habitDescription} onChange={e=>setHabitDescription(e.target.value)} placeholder="یادآوری کوتاهی از دلیل اهمیت این عادت…" rows={3}/></label><div className="type-picker"><button type="button" className={habitType==="build"?"type-option selected":"type-option"} onClick={()=>setHabitType("build")}><Sparkles size={16}/> ساخت عادت مثبت</button><button type="button" className={habitType==="break"?"type-option selected":"type-option"} onClick={()=>setHabitType("break")}><Leaf size={16}/> ترک یک الگو</button></div><button className="primary-btn full" disabled={busy}>{busy?"در حال ذخیره…":"ساخت عادت"} <ArrowRight size={17}/></button></form></motion.div></motion.div>}</AnimatePresence>
  </main>;
}