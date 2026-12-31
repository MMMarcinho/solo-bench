export function wire({service,view}){
 let review;
 function clear(){review?.abort();review=null;view.clear();}
 return {
  updated:clear,
  stop:clear,
  review(draft){
   review?.abort();
   const scope=new AbortController();
   review=scope;
   service.request(draft).then(approved=>{
    if(approved&&!scope.signal.aborted)view.show(draft);
   });
  }
 };
}
