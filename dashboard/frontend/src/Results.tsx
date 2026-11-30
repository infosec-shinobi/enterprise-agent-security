import {useEffect,useState} from 'react';
import type {Control} from './api';
type Assertion={scenario:string;controls:string[];outcome:'pass'|'fail'|'error'|'not_run';expected:number;actual:number|null;reason:string};
type View={run_id:string;outcome:string;exit_code:number;cleanup:string;reason:string;duration_ms:number;started_at:string;finished_at:string;manifest_matches:boolean;scenarios:Assertion[];controls:Control[];control_effectiveness:string};
export default function Results({runId}:{runId:string}){
 const [view,setView]=useState<View|null>(null);
 const [error,setError]=useState(false);
 const [attempt,setAttempt]=useState(0);
 const [expanded,setExpanded]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  setView(null);setError(false);
  const timer=window.setTimeout(()=>controller.abort(),5000);
  fetch('/api/v1/runs/'+encodeURIComponent(runId)+'/evidence',{signal:controller.signal,cache:'no-store'})
   .then(r=>{if(!r.ok)throw Error();return r.json()})
   .then((v:View)=>{if(v.run_id!==runId||!Array.isArray(v.scenarios)||!Array.isArray(v.controls)||v.control_effectiveness!=='not_assessed')throw Error();if(active)setView(v)})
   .catch(()=>{if(active)setError(true)}).finally(()=>window.clearTimeout(timer));
  return ()=>{active=false;controller.abort();window.clearTimeout(timer)};
 },[runId,attempt]);
 return <details className="lab-card evidence-panel" open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}>
  <summary><strong>Validated evidence</strong> {view&&<span className={"evidence-status "+view.outcome}>{view.outcome.toUpperCase()} · {view.scenarios.filter(s=>s.outcome==="pass").length}/{view.scenarios.length} passed</span>}<small className="evidence-id">Run {runId} {view&&" · "+new Date(view.finished_at).toLocaleString()}</small></summary>
  <button onClick={()=>setAttempt(a=>a+1)}>Refresh evidence</button>
  {error?<p role="alert">Evidence unavailable or invalid. Inspect the local report.</p>:!view?<p role="status">Loading evidence…</p>:<>
   <h3 className={"evidence-status "+view.outcome}>{view.outcome.toUpperCase()} — {view.reason}</h3>
   <p>Evidence exit code: {view.exit_code} · Cleanup: {view.cleanup} · Duration: {(view.duration_ms/1000).toFixed(1)}s</p>
   <p>{view.manifest_matches?'Current manifest matches evidence.':'Manifest differs or was unavailable at execution; current coverage not established.'}</p>
   <div className="lab-stats">{(['pass','fail','error','not_run'] as const).map(k=><span key={k} className={"evidence-status "+k}><strong>{view.scenarios.filter(s=>s.outcome===k).length}</strong> {k.replace('_',' ')}</span>)}</div>
   {view.scenarios.length===0&&<p>No scenario results recorded.</p>}
   <div className="evidence-table-wrap"><table className="evidence-table"><thead><tr><th>Assertion</th><th>Result</th><th>Expected</th><th>Actual</th><th>Controls</th></tr></thead><tbody>{view.scenarios.map(s=><tr key={s.scenario}><td>{s.scenario}<small className="evidence-id">{s.reason}</small></td><td><span className={"evidence-status "+s.outcome}>{s.outcome.toUpperCase().replace("_"," ")}</span></td><td>{s.expected}</td><td>{s.actual??"—"}</td><td>{s.controls.join(", ")}</td></tr>)}</tbody></table></div>
   <details><summary>Canonical control context ({view.controls.length} mapped)</summary>{view.controls.map(c=><div className="control-detail" key={c.id}><strong>{c.id} — {c.name}</strong><p>{c.objective}</p><small>Enforcement: {c.enforcement_point}</small></div>)}</details>
   <p>Mappings include planned and unexecuted assertions. Current catalog labels are contextual. Control effectiveness not assessed; no compliance claim.</p>
  </>}
 </details>
}
