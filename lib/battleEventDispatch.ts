'use client';
import { supabase } from '@/lib/supabase';
export const BATTLE_EVENT_PUSH_CLIENT_ENABLED=process.env.NEXT_PUBLIC_PHOTOGRAM_BATTLE_EVENT_PUSH==='true';
// Called only after the existing authoritative mutation returns success. Browser
// provides a match ID, never recipient, text, push key, or server dispatch secret.
export async function dispatchBattleEvent(battleId:unknown){
 if(!BATTLE_EVENT_PUSH_CLIENT_ENABLED||typeof battleId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(battleId))return;
 try{
  const {data}=await supabase.auth.getSession();if(!data.session)return;
  await fetch('/api/photogram-alerts',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action:'dispatch-my-battle-event',battleId}),keepalive:true,cache:'no-store'});
 }catch{/* Optional alerts never change the already-confirmed action's result. */}
}
