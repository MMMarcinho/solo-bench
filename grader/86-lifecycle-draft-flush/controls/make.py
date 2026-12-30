"""从参考生成单缺陷候选，仅供校准，不进入 starter。"""
import pathlib,sys,shutil
root=pathlib.Path(__file__).resolve().parents[3]
case='86-lifecycle-draft-flush'
out=pathlib.Path(sys.argv[1])
mode=sys.argv[2]
assert mode in {'late-submit','no-hide','no-visibility','no-owner-flush','early-save','read-only-remount'}
shutil.copytree(root/'case'/case/'starter',out)
src=(root/'reference'/case/'app.mjs').read_text()
changes={
'late-submit':(' flush();dispatchEvent',' dispatchEvent'),
'no-hide':("window.addEventListener('pagehide',flush);",''),
'no-visibility':("document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});",''),
'no-owner-flush':('function mount(){\n flush();','function mount(){\n clearTimeout(active?.timer);'),
'read-only-remount':("addEventListener('click',mount);","addEventListener('click',()=>{mount();note.readOnly=true;});"),
'early-save':('owner.timer=setTimeout(()=>write(owner),500);','owner.timer=setTimeout(()=>write(owner),0);'),
}
a,b=changes[mode]
assert src.count(a)==1
(out/'app.mjs').write_text(src.replace(a,b))
