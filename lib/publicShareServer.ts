import 'server-only';
import { cache } from 'react';
// Only the existing public publishable key is used, never a service role.
const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL||'https://negjfiphkawgzoyyrqog.supabase.co';
const publishable=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'sb_publishable_UOnTfOG99X2B57uO8PhjIw_cF3GjVF1';
export const publicSlug=/^[0-9a-f]{32}$/;
type Creator={alias:string;note:string};
type Result={left:number;right:number;outcome:'left'|'right'|'draw'};
export type PublicIndexItem={kind:'creator'|'result';slug:string};
async function rpc(name:'photogram_public_creator_get'|'photogram_public_result_get'|'photogram_public_share_index',body:Record<string,string>):Promise<unknown>{
  try{
    const r=await fetch(endpoint+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:publishable,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok)return null;
    return await r.json();
  }catch{return null;}
}
export const getPublicCreator=cache(async(slug:string):Promise<Creator|null>=>{
 if(!publicSlug.test(slug))return null;
 const v=await rpc('photogram_public_creator_get',{p_slug:slug}) as Creator|null;
 return v&&typeof v.alias==='string'&&v.alias.length<=32&&typeof v.note==='string'&&v.note.length>=80&&v.note.length<=300?{alias:v.alias,note:v.note}:null;
});
export const getPublicResult=cache(async(slug:string):Promise<Result|null>=>{
 if(!publicSlug.test(slug))return null;
 const v=await rpc('photogram_public_result_get',{p_slug:slug}) as Result|null;
 if(!v||!Number.isSafeInteger(v.left)||v.left<0||!Number.isSafeInteger(v.right)||v.right<0||v.left+v.right<1)return null;
 const outcome=v.left===v.right?'draw':v.left>v.right?'left':'right';
 return v.outcome===outcome?{left:v.left,right:v.right,outcome}:null;
});
export async function publicShareIndex():Promise<PublicIndexItem[]>{
 const v=await rpc('photogram_public_share_index',{});
 return Array.isArray(v)?v.slice(0,1000).filter(x=>x&&(x.kind==='creator'||x.kind==='result')&&typeof x.slug==='string'&&publicSlug.test(x.slug)).map(x=>({kind:x.kind,slug:x.slug})):[];
}
