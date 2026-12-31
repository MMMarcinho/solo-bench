export function wire({service,view}){
 let current;
 return {
  updated(draft){current=draft;},
  async review(draft){if(await service.request(draft))view.show(current);},
  stop(){view.clear();}
 };
}
