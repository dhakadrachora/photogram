import { ImageResponse } from 'next/og';
export const alt='Photogram Friend Battles: challenge a mutual friend and vote as an eligible member';
export const size={width:1200,height:630};
export const contentType='image/png';
export default function OpenGraphImage(){
 return new ImageResponse(<div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',justifyContent:'space-between',background:'#101014',color:'#fff',padding:64,fontFamily:'sans-serif'}}>
 <div style={{fontSize:29,letterSpacing:5,display:'flex'}}>PHOTOGRAM • FRIEND BATTLES</div>
 <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:34}}>
 <div style={{display:'flex',width:280,height:230,border:'3px solid #9aa4bd',borderRadius:24,background:'#232b3f',alignItems:'center',justifyContent:'center',fontSize:72,fontWeight:800}}>1</div>
 <div style={{fontSize:74,fontWeight:900,display:'flex'}}>VS</div>
 <div style={{display:'flex',width:280,height:230,border:'3px solid #ae8cff',borderRadius:24,background:'#342642',alignItems:'center',justifyContent:'center',fontSize:72,fontWeight:800}}>2</div>
 </div><div style={{display:'flex',flexDirection:'column',gap:12}}><div style={{fontSize:44,fontWeight:800}}>Challenge a friend. Pick a photo.</div><div style={{fontSize:25,color:'#c6c8d4'}}>Sign in to see eligible Battles and vote • photogramweb.online</div></div>
 </div>,size);
}
