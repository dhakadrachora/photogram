/** Bound UI waiting when a client SDK does not expose cancellation.
 * A timeout means the result is unknown, not that a write was rolled back.
 * Callers must use immutable/idempotent operations and confirm their result.
 */
export async function withDeadline<T>(operation:PromiseLike<T>,ms:number,message:string):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    return await Promise.race([Promise.resolve(operation),new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(new Error(message)),ms);
    })]);
  }finally{if(timer!==undefined)clearTimeout(timer);}
}
