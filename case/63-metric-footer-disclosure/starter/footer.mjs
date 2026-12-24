export function installFooters(root){
 let open=false;const toggle=document.createElement('button');toggle.textContent='展开统计';root.prepend(toggle);
 toggle.onclick=()=>{open=!open;for(const node of root.querySelectorAll('.stats'))node.classList.toggle('expanded',open);};
 return {refresh(){},dispose(){toggle.remove();}};
}
