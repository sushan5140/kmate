"use client";

import { useCallback, useState, useSyncExternalStore, type FormEvent } from "react";
import { Radar, Plus, Star, ShieldCheck, MessageSquare, Info, Trash2, X } from "lucide-react";
import { Card, MicroLabel } from "@/components/ui/card";

const STAGES = ["Interview invitation", "Shortlist announced", "First-round result", "Final result", "Other announcement"] as const;
type Stage = typeof STAGES[number];
type Update = { id: string; institution: string; country: string; cycle: string; program: string; track: string; stage: Stage; date: string; source: string };
type Store = { watch: string[]; drafts: Update[] };
type View = "all" | "official" | "community" | "watch" | "draft";
const EMPTY = '{"watch":[],"drafts":[]}';
const EVENT = "kmate-radar-local-change";
const DEMOS: Update[] = [
  { id: "demo-1", institution: "Example University A", country: "Illustrative cohort", cycle: "2027", program: "GKS-G", track: "University", stage: "Interview invitation", date: "2027-03-08", source: "" },
  { id: "demo-2", institution: "Example University B", country: "Illustrative cohort", cycle: "2027", program: "GKS-G", track: "University", stage: "Shortlist announced", date: "2027-03-12", source: "" },
  { id: "demo-3", institution: "Example Embassy C", country: "Illustrative cohort", cycle: "2027", program: "GKS-U", track: "Embassy", stage: "First-round result", date: "2026-10-20", source: "" },
];
const inputClass = "h-10 min-w-0 rounded-lg border border-border bg-white px-3 text-[13px] text-ink";
const buttonClass = "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-4 text-[13px] font-medium text-ink shadow-xs ring-1 ring-hairline transition-colors hover:bg-canvas disabled:opacity-50";
const primaryClass = "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-white shadow-xs hover:opacity-90 disabled:opacity-50";
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const dateToday = () => new Date().toISOString().slice(0, 10);
function parseStore(raw: string): Store {
  try {
    const v = JSON.parse(raw) as Partial<Store>;
    return {
      watch: Array.isArray(v.watch) ? v.watch.filter((x): x is string => typeof x === "string").slice(0, 100) : [],
      drafts: Array.isArray(v.drafts) ? v.drafts.filter(x => x && ["id","institution","country","cycle","program","track","stage","date","source"].every(k => typeof x[k as keyof Update] === "string") && STAGES.includes(x.stage)).slice(0, 100) : [],
    };
  } catch { return { watch: [], drafts: [] }; }
}
function getServerSnapshot() { return EMPTY; }

export function DecisionRadar({ accountId }: { accountId: string | null }) {
  const key = accountId ? "kmate-radar-v1:" + accountId : null;
  const subscribe = useCallback((notify: () => void) => {
    window.addEventListener("storage", notify);
    window.addEventListener(EVENT, notify);
    return () => { window.removeEventListener("storage", notify); window.removeEventListener(EVENT, notify); };
  }, []);
  const snapshot = useCallback(() => { try { return key ? window.localStorage.getItem(key) ?? EMPTY : EMPTY; } catch { return EMPTY; } }, [key]);
  const store = parseStore(useSyncExternalStore(subscribe, snapshot, getServerSnapshot));
  const [view, setView] = useState<View>("all");
  const [demo, setDemo] = useState(false);
  const [query, setQuery] = useState("");
  const [cycle, setCycle] = useState("all");
  const [program, setProgram] = useState("all");
  const [track, setTrack] = useState("all");
  const [watchName, setWatchName] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  function write(next: Store) {
    if (!key) return false;
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(EVENT));
      return true;
    } catch { setError("Could not save locally. Check browser storage settings."); return false; }
  }
  function watchToggle(name: string) {
    const value = name.trim();
    if (!value || !key) return;
    const found = store.watch.some(x => same(x, value));
    if (!found && store.watch.length >= 100) { setError("Watchlist limit reached."); return; }
    if (write({ ...store, watch: found ? store.watch.filter(x => !same(x,value)) : [...store.watch,value] })) {
      setError(""); setMessage(found ? "Removed from watchlist." : "Added to watchlist.");
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!key) return;
    const data = new FormData(e.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    const institution = field("institution"), date = field("date"), source = field("source"), stage = field("stage") as Stage;
    if (!institution || !date || date > dateToday() || !STAGES.includes(stage)) { setError("Enter an institution and a valid date that is not in the future."); return; }
    if (source) { try { if (!["http:", "https:"].includes(new URL(source).protocol)) throw new Error(); } catch { setError("Enter a valid HTTP or HTTPS source URL."); return; } }
    if (store.drafts.length >= 100) { setError("Draft limit reached. Delete an older draft first."); return; }
    const update: Update = { id: crypto.randomUUID(), institution, country: field("country"), cycle: field("cycle"), program: field("program"), track: field("track"), stage, date, source };
    if (write({ ...store, drafts: [update, ...store.drafts] })) {
      setReportOpen(false); setError(""); setMessage("Private draft saved on this browser. Not submitted or published.");
      setView("draft"); setQuery(""); setCycle("all"); setProgram("all"); setTrack("all");
    }
  }
  const base = view === "draft" ? store.drafts : demo && (view === "all" || view === "watch") ? DEMOS : [];
  const rows = base.filter(x => (view !== "watch" || store.watch.some(s => same(s,x.institution))) &&
    (cycle === "all" || x.cycle === cycle) && (program === "all" || x.program === program) &&
    (track === "all" || x.track === track) && (!query.trim() || (x.institution + " " + x.country).toLowerCase().includes(query.trim().toLowerCase())));
  const tabs: { id: View; label: string }[] = [{id:"all",label:"All updates"},{id:"official",label:"Official"},{id:"community",label:"Community"},{id:"watch",label:"Watchlist"},{id:"draft",label:"My drafts"}];
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <MicroLabel>GKS application intelligence</MicroLabel>
          <h1 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-tight text-ink sm:text-[42px]">Stay ahead of <em className="font-serif font-normal italic tracking-normal text-primary">the decision.</em></h1>
          <p className="mt-3 max-w-xl text-[13.5px] leading-relaxed text-muted">Track interview invitations, shortlists and selection updates across scholarship cycles. Know what has been reported — and what is still unknown.</p>
        </div>
        {accountId && <button type="button" className={primaryClass} onClick={() => { setError(""); setReportOpen(true); }}><Plus size={17}/> Report an update</button>}
      </div>
      <Card className="mt-6 flex gap-3 border-primary/20 bg-primary/5 !p-4">
        <Info size={17} className="mt-0.5 shrink-0 text-primary"/>
        <p className="text-[12px] leading-relaxed text-muted"><strong className="text-ink">{accountId ? "Early preview." : "Guest preview · read-only."}</strong> No live community reports have been imported. {accountId ? "Drafts and watchlists are scoped to your account on this browser; nothing is published or sent." : "Sign in to save a private draft or watchlist."} Demo entries are fictional.</p>
      </Card>
      {error && <p role="alert" className="mt-4 text-[13px] text-danger">{error}</p>}
      {message && <p role="status" className="mt-4 text-[13px] text-muted">{message}</p>}
      <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-4">
        {[["Official updates",0,"Verified source links"],["Community reports",0,"Live feed not connected"],["Your watchlist",store.watch.length,"Saved on this browser"]].map(([label,count,detail]) => <Card key={label} className="!p-3 sm:!p-5"><MicroLabel className="!text-[9px] sm:!text-[11px]">{label}</MicroLabel><div className="mt-2 text-[24px] font-semibold tracking-tight tabular-nums sm:text-[29px]">{count}</div><p className="mt-1 text-[10px] text-muted sm:text-[11.5px]">{detail}</p></Card>)}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_272px]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold tracking-tight">{view === "draft" ? "My private drafts" : view === "watch" ? "Watched updates" : "Decision feed"}</h2>
            <button type="button" aria-pressed={demo} className="text-[12px] font-semibold text-primary" onClick={() => {setDemo(!demo); if (!demo) setView("all");}}>{demo ? "Hide demo data" : "Show demo data"}</button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <input aria-label="Search updates" className={inputClass + " flex-1 basis-36"} placeholder="Search university or country…" value={query} onChange={e=>setQuery(e.target.value)}/>
            <select aria-label="Cycle" className={inputClass} value={cycle} onChange={e=>setCycle(e.target.value)}><option value="all">All cycles</option><option>2027</option><option>2026</option></select>
            <select aria-label="Program" className={inputClass} value={program} onChange={e=>setProgram(e.target.value)}><option value="all">All programs</option><option>GKS-U</option><option>GKS-G</option></select>
            <select aria-label="Track" className={inputClass} value={track} onChange={e=>setTrack(e.target.value)}><option value="all">All tracks</option><option>Embassy</option><option>University</option></select>
          </div>
          <div className="mt-3 flex gap-4 overflow-x-auto border-b border-border" role="group" aria-label="Decision feed view">
            {tabs.filter(t=>accountId || !["draft","watch"].includes(t.id)).map(t=><button type="button" key={t.id} aria-pressed={view===t.id} onClick={()=>setView(t.id)} className={"whitespace-nowrap border-b-2 py-3 text-[12px] font-semibold " + (view===t.id?"border-primary text-primary":"border-transparent text-muted")}>{t.label}</button>)}
          </div>
          {rows.length ? rows.map(x=><article key={x.id} className="flex gap-3 border-b border-hairline py-4 last:border-0">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Radar size={18}/></div>
            <div className="min-w-0 flex-1"><h3 className="break-words text-[13px] font-semibold">{x.institution}</h3><p className="mt-1 text-[13px]">{x.stage}</p><p className="mt-1 text-[11px] text-muted">{x.country || "Country not specified"} · {x.date}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{[x.program+" "+x.cycle,x.track,view==="draft"?"Private draft":"Fictional demo"].map(t=><span key={t} className="rounded-full bg-canvas px-2 py-1 text-[10px] font-medium text-muted">{t}</span>)}</div>
              {view==="draft" && x.source && <p className="mt-2 break-all text-[11px] text-muted">Source (not verified): {x.source}</p>}
            </div>
            {accountId && (view==="draft" ? <button type="button" aria-label={"Delete draft "+x.institution} className="self-start p-1 text-muted hover:text-danger" onClick={()=>{if(write({...store,drafts:store.drafts.filter(d=>d.id!==x.id)}))setMessage("Draft deleted.");}}><Trash2 size={16}/></button> : <button type="button" aria-label={"Toggle watchlist for "+x.institution} aria-pressed={store.watch.some(s=>same(s,x.institution))} className="self-start p-1 text-primary" onClick={()=>watchToggle(x.institution)}><Star size={17} fill={store.watch.some(s=>same(s,x.institution))?"currentColor":"none"}/></button>)}
          </article>) : <div className="py-12 text-center"><div className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary"><Radar size={20}/></div><h3 className="mt-3 text-[15px] font-semibold">{view==="draft"?"No matching drafts":view==="watch"?"No matching watched updates":"No updates to show"}</h3><p className="mx-auto mt-2 max-w-xs text-[12px] leading-relaxed text-muted">{view==="draft"?"Keep a private record of an announcement or decision.":view==="watch"?"Follow institutions while we prepare the live feed.":"No verified live updates are available in this preview."}</p>{view==="draft"&&accountId?<button type="button" className={buttonClass+" mt-4"} onClick={()=>setReportOpen(true)}>Create draft</button>:<button type="button" className={buttonClass+" mt-4"} onClick={()=>{setDemo(true);setView("all");setQuery("");setCycle("all");setProgram("all");setTrack("all");}}>Explore demo</button>}</div>}
        </Card>
        <div className="space-y-4">
          <Card><MicroLabel>Your radar</MicroLabel><h2 className="mt-2 text-[17px] font-semibold tracking-tight">Follow what matters.</h2><p className="mt-2 text-[12px] leading-relaxed text-muted">Save a university or embassy to your watchlist. Live alerts are not connected yet.</p>
          {accountId && <><form className="mt-4 flex gap-2" onSubmit={e=>{e.preventDefault();if(watchName.trim()&&!store.watch.some(x=>same(x,watchName))){watchToggle(watchName);setWatchName("");}}}><input aria-label="University or embassy" required maxLength={100} value={watchName} onChange={e=>setWatchName(e.target.value)} placeholder="Institution" className={inputClass+" w-full"}/><button className={buttonClass} type="submit">Add</button></form>{store.watch.map(x=><div className="mt-3 flex items-center justify-between gap-2 text-[12px]" key={x}><span className="break-all">{x}</span><button type="button" className="shrink-0 text-primary" onClick={()=>watchToggle(x)}>Remove</button></div>)}{(store.watch.length>0||store.drafts.length>0)&&<button type="button" className="mt-4 text-[11px] text-danger" onClick={()=>{if(window.confirm("Clear this account’s local radar watchlist and drafts?")){if(write({watch:[],drafts:[]}))setMessage("Local radar data cleared.");}}}>Clear local radar data</button>}</>}
          </Card>
          <Card><MicroLabel>Evidence standard</MicroLabel><div className="mt-4 flex gap-2"><ShieldCheck size={17} className="shrink-0 text-primary"/><div><h3 className="text-[12px] font-semibold">Official update</h3><p className="mt-1 text-[11.5px] text-muted">Institution or government announcement, source linked.</p></div></div><div className="mt-4 flex gap-2"><MessageSquare size={17} className="shrink-0 text-primary"/><div><h3 className="text-[12px] font-semibold">Community report</h3><p className="mt-1 text-[11.5px] text-muted">Applicant-submitted, not official confirmation.</p></div></div><p className="mt-4 border-t border-hairline pt-3 text-[11.5px] leading-relaxed text-muted">No report does not mean rejection. Individual decisions may arrive at different times.</p></Card>
        </div>
      </div>
      {reportOpen && accountId && <Card className="mt-6"><div className="flex items-center justify-between"><h2 className="text-[19px] font-semibold">Report an update</h2><button type="button" aria-label="Close report form" onClick={()=>setReportOpen(false)} className="p-2 text-muted"><X size={18}/></button></div><p className="mt-2 text-[12px] text-muted">Private draft only. Do not enter names, applicant numbers or private decision letters.</p><form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
        <label className="grid gap-1 text-[12px] font-medium">University or embassy<input name="institution" required maxLength={100} className={inputClass}/></label>
        <label className="grid gap-1 text-[12px] font-medium">Country (optional)<input name="country" maxLength={80} className={inputClass}/></label>
        <label className="grid gap-1 text-[12px] font-medium">Cycle<select name="cycle" className={inputClass}><option>2027</option><option>2026</option></select></label>
        <label className="grid gap-1 text-[12px] font-medium">Program<select name="program" className={inputClass}><option>GKS-U</option><option>GKS-G</option></select></label>
        <label className="grid gap-1 text-[12px] font-medium">Track<select name="track" className={inputClass}><option>Embassy</option><option>University</option></select></label>
        <label className="grid gap-1 text-[12px] font-medium">Update<select name="stage" className={inputClass}>{STAGES.map(s=><option key={s}>{s}</option>)}</select></label>
        <label className="grid gap-1 text-[12px] font-medium">Date received / announced<input name="date" type="date" required max={dateToday()} className={inputClass}/></label>
        <label className="grid gap-1 text-[12px] font-medium">Public source URL (optional)<input name="source" type="url" maxLength={500} className={inputClass}/></label>
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className={buttonClass} onClick={()=>setReportOpen(false)}>Cancel</button><button type="submit" className={primaryClass}>Save private draft</button></div>
      </form></Card>}
      <p className="mt-6 text-[11px] leading-relaxed text-muted">Decision Radar is not affiliated with NIIED or any university. Live reports and historical timelines will require a reviewed, source-linked feed.</p>
    </main>
  );
}
