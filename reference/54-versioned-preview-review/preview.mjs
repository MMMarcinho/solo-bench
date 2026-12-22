export function wire({service,view}){
 let generation=0;
 const clear=()=>{generation++;view.clear();};
 return {
  updated:clear,
  stop:clear,
  async review(draft){
   const ticket=++generation;
   if(await service.request(draft) && generation===ticket) view.show(draft);
  }
 };
}
