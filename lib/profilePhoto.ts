/** A member-uploaded DP, not an imported Google or placeholder avatar. */
export function isUploadedDp(url?:string|null,id?:string|null):boolean{
 if(!url||!id)return false;
 try{
  const u=new URL(url);
  const host=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL||'https://negjfiphkawgzoyyrqog.supabase.co');
  return u.origin===host.origin&&u.pathname.startsWith('/storage/v1/object/public/media/allow_profile_photos/'+id+'/')&&/^[a-f0-9]{64}\.webp$/.test(u.pathname.split('/').at(-1)||'')&&u.pathname.split('/').length===9;
 }catch{return false;}
}
