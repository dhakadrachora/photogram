import type { FriendBattle } from './friendBattles';
import type { Post } from './types';
import { battleResult } from './friendBattles';
import { isDiscoverableProfile, QA_IDS } from './discovery';

const recent=(date:string|null,now:number)=>{const age=now-Date.parse(date??'');return age>=0&&age<=7*86400000;};
const qa=new Set(QA_IDS.slice(1,-1).split(','));
export function weeklyBattles(matches:FriendBattle[],now=Date.now()){
  return [...new Map(matches.map(m=>[m.id,m])).values()].flatMap(match=>{
    if(match.visibility!=='public'||match.results_visible!==true||!recent(match.ends_at,now)||qa.has(match.challenger.id)||qa.has(match.opponent.id))return [];
    const result=battleResult(match); if(!result)return [];
    const votes=result.winnerVotes+result.otherVotes;
    return Number.isSafeInteger(votes)&&votes>0?[{match,votes}]:[];
  }).sort((a,b)=>b.votes-a.votes||Date.parse(b.match.ends_at!)-Date.parse(a.match.ends_at!)||a.match.id.localeCompare(b.match.id)).slice(0,5);
}
export function weeklyCreators(posts:Post[],now=Date.now()){
  const creators=new Map<string,{id:string;username:string;likes:number;posts:number}>();
  for(const p of new Map(posts.map(p=>[p.id,p])).values()){
    if(!recent(p.created_at,now)||!p.user_id||qa.has(p.user_id)||p.user_id!==p.user?.id||!isDiscoverableProfile(p.user)||!p.media?.some(m=>m.media_type==='image')||!Number.isSafeInteger(p.likes_count)||p.likes_count<=0)continue;
    const item=creators.get(p.user_id)??{id:p.user_id,username:p.user.username,likes:0,posts:0};
    if(!Number.isSafeInteger(item.likes+p.likes_count))continue;
    item.likes+=p.likes_count; item.posts++; creators.set(item.id,item);
  }
  return [...creators.values()].sort((a,b)=>b.likes-a.likes||a.username.localeCompare(b.username)||a.id.localeCompare(b.id)).slice(0,5);
}
export function mentionMatches(posts:Post[],text:string){
  const token=text.match(/(?:^|\s)@([a-z0-9._]{0,30})$/i);
  if(!token)return [];
  const prefix=token[1].toLowerCase(),seen=new Set<string>();
  return posts.flatMap(p=>{
    const u=p.user;if(!u||qa.has(u.id)||u.id!==p.user_id||!isDiscoverableProfile(u)||!u.username.toLowerCase().startsWith(prefix)||seen.has(u.username.toLowerCase()))return [];
    seen.add(u.username.toLowerCase());return [u.username];
  }).sort((a,b)=>a.localeCompare(b)).slice(0,5);
}
export function insertMention(text:string,username:string){
  if(!/^[a-z0-9._]{3,30}$/i.test(username))return text;
  return text.replace(/(^|\s)@[a-z0-9._]{0,30}$/i,(_,space)=>space+'@'+username+' ');
}
