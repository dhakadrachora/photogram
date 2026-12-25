import { ImageResponse } from 'next/og';
import { getPublicResult } from '@/lib/publicShareServer';
export const dynamic='force-dynamic';
export const revalidate=0;
export const alt='Consent-shared Photogram Battle final score';
export const size={width:1200,height:630};
export const contentType='image/png';
export default async function OpenGraphImage({params}:{params:Promise<{slug:string}>}){
 const result=await getPublicResult((await params).slug);
 if(!result)return new Response('Result unavailable',{status:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
 return new ImageResponse(<div style={{display:'flex',width:'100%',height:'100%',background:'#111827',color:'white',flexDirection:'column',justifyContent:'space-between',padding:72,fontFamily:'sans-serif'}}><div style={{fontSize:30,display:'flex'}}>PHOTOGRAM • FINAL BATTLE RESULT</div><div style={{display:'flex',alignItems:'center',justifyContent:'center',fontSize:104,fontWeight:800,gap:40}}><div style={{display:'flex',flexDirection:'column',alignItems:'center'}}><span style={{fontSize:30}}>PLAYER A</span>{result.left}</div><span>–</span><div style={{display:'flex',flexDirection:'column',alignItems:'center'}}><span style={{fontSize:30}}>PLAYER B</span>{result.right}</div></div><div style={{display:'flex',fontSize:31}}>Shared by both players • no names or photos</div></div>,{...size,headers:{'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff'}});
}
