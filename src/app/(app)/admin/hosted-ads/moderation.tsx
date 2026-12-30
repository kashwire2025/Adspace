"use client";
import {useState} from "react";
export function HostedAdModeration({id}:{id:string}){
 const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 async function act(action:"approve"|"reject"|"suspend"){
  setBusy(true);setMessage("");
  try{const response=await fetch(`/api/admin/hosted-ads/${id}`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({action})});const data=await response.json() as {error?:string};if(!response.ok)throw new Error(data.error??"Update failed");setMessage("Saved. Refresh to see the updated queue.");}
  catch(e){setMessage(e instanceof Error?e.message:"Update failed.");}finally{setBusy(false);}
 }
 return <div className="flex flex-wrap items-center gap-2"><button disabled={busy} onClick={()=>act("approve")} className="rounded-lg bg-navy-950 px-3 py-2 text-xs font-semibold text-white">Approve and publish</button><button disabled={busy} onClick={()=>act("reject")} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">Reject</button><button disabled={busy} onClick={()=>act("suspend")} className="rounded-lg border border-navy-200 px-3 py-2 text-xs font-semibold text-navy-700">Suspend</button>{message&&<span className="text-xs text-navy-700">{message}</span>}</div>;
}
