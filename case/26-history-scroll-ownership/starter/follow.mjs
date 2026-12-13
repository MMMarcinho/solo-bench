export function connectScroll(area){
  // The old app chases the newest edge regardless of the user's intent.
  const jump=()=>{area.scrollTop=area.scrollHeight;};
  return {sent:jump,growth:jump};
}
