"use client";
import {useState,useEffect} from "react";
import {api,type Context,localTime} from "@/lib/studio";
type State={policy:{megabytes:number,formats:string[]},max:number,available:string[],storage:string,database:string,logs:{id:string,actor:string,action:string,provider:string,created:string}[]};
export function Operations({ctx}:{ctx:Context}){
 const {t}=ctx;
 const [state,set]=useState<State>();
 const [error,fail]=useState(false);
 useEffect(()=>{api<State>("operations").then(set).catch(()=>fail(true))},[]);
 if(!state)return <p>{error?t("error"):"…"}</p>;
 return <>
 <section className="card stack">
 <h2>{t("system")}</h2>
 <p>API · {state.database} · {state.storage}</p>
 <form className="stack" onSubmit={event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  ctx.run(()=>api("operations",{megabytes:Number(data.get("size")),formats:data.getAll("format")},"PUT"))
 }}>
 <label>{t("size")} · MB<input required type="number" min={1} max={state.max} defaultValue={state.policy.megabytes} name="size"/></label>
 <div className="row">{state.available.map(ext=><label key={ext}><input type="checkbox" name="format" value={ext} defaultChecked={state.policy.formats.includes(ext)}/> {ext.toUpperCase()}</label>)}</div>
 <button className="primary" disabled={ctx.busy}>{t("save")}</button>
 </form>
 </section>
 <section className="card stack"><h2>AI · {t("audit")}</h2>{state.logs.map(l=><p key={l.id}>{localTime(l.created)} · {ctx.users.find(u=>u.id===l.actor)?.full_name} · {l.provider} · {l.action}</p>)}{!state.logs.length&&t("empty")}</section>
 </>
}
