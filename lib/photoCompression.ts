export const FEED_MAX_PHOTO_DIMENSION=1080;
export const FEED_TARGET_PHOTO_BYTES=110*1024;
const MAX_DECODED_PIXELS=40_000_000;
export function fitPhotoDimensions(width:number,height:number,maxDimension=FEED_MAX_PHOTO_DIMENSION){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>MAX_DECODED_PIXELS||
    !Number.isSafeInteger(maxDimension)||maxDimension<1||maxDimension>FEED_MAX_PHOTO_DIMENSION)throw Error('Choose a supported photo with readable dimensions.');
 const scale=Math.min(1,maxDimension/Math.max(width,height));
 return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
/** Prepare an actual WebP locally; the original stays unchanged. No fictitious server fallback. */
export async function compressImageToWebP(file:File,maxDimension=FEED_MAX_PHOTO_DIMENSION,targetMaxBytes=FEED_TARGET_PHOTO_BYTES):Promise<{blob:Blob;width:number;height:number}>{
 if(typeof window==='undefined')throw Error('Photo compression requires a browser.');
 if(!Number.isSafeInteger(targetMaxBytes)||targetMaxBytes<1024||targetMaxBytes>200*1024)throw Error('Invalid photo size limit.');
 const objectUrl=URL.createObjectURL(file),img=new window.Image();
 try{
  await new Promise<void>((resolve,reject)=>{
   img.onload=()=>resolve();img.onerror=()=>reject(Error('This photo could not be decoded. Choose a supported image.'));img.src=objectUrl;
  });
  let {width,height}=fitPhotoDimensions(img.naturalWidth,img.naturalHeight,maxDimension);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('This browser cannot prepare the photo.');
  // Preserve aspect ratio and try quality first; reduce pixels only if needed.
  for(let pass=0;pass<12;pass++){
   canvas.width=width;canvas.height=height;
   ctx.drawImage(img,0,0,width,height);
   for(const quality of [0.86,0.74,0.62,0.5,0.42]){
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>{
      if(!value||value.type!=='image/webp'||!value.size)reject(Error('This browser could not encode the photo as WebP.'));else resolve(value);
    },'image/webp',quality));
    if(blob.size<=targetMaxBytes)return {blob,width,height};
   }
   if(Math.max(width,height)<=160)break;
   width=Math.max(1,Math.floor(width*.8));height=Math.max(1,Math.floor(height*.8));
  }
  throw Error('Unable to optimize this image. Try another photo.');
 }finally{URL.revokeObjectURL(objectUrl);}
}
