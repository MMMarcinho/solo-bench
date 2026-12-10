from pathlib import Path
import json
import subprocess as sp
import sys

root, scratch = map(Path, sys.argv[1:])
def invoke(args):
    return sp.run(['node',*args],cwd=root,capture_output=True,timeout=5,check=True,text=True)
if invoke(['-e','process.stdout.write("ready")']).stdout != 'ready':
    raise RuntimeError('Node could not start')
# The inputs below describe named roles, not the expected resolver algorithm.
standard={'literal':'#','relative':'./pin','directory':'/visual','package':'n','scoped':'@field/paint','parent':'/track','late':'/chain'}
file=Path(__file__).parent.parent/'private-scenario.json'
v=json.loads(file.read_text()) if file.exists() else standard
if (set(v)!=set(standard) or len(set(v.values()))!=len(v) or
    any(not isinstance(k,str) or not k or len(k)>70 or '\0' in k or k.endswith('/') for k in v.values())):
    raise ValueError('Invalid evaluation aliases')
lit,rel,d,pkg,scope,parent,late=(v[k] for k in ['literal','relative','directory','package','scoped','parent','late'])
(scratch/'support').mkdir()
entries={}
fn={}
rules=[
 ('literal',lit,'declared/literal'),('literal',rel,'declared/relative'),
 ('directory',d,'declared/directory'),('package',pkg,'declared/package'),
 ('package',scope,'declared/scoped'),('directory',parent,'declared/priority'),
 ('literal',parent+'/nest/cell','declared/late-exact'),
 ('literal',late,'declared/chain'),('package','declared','ignored/second-rewrite')
]
def loaded(request,key,label):
    if key not in entries:
        local='support/part-'+str(len(entries))+'.mjs'
        (scratch/local).write_text('export default '+json.dumps(label)+';\n')
        entries[key]=local
        fn[key]=label
    elif fn[key]!=label:
        raise ValueError('Conflicting fixture module')
    return dict(request=request,key=key,status='loaded',marker=label)
def untouched(key,label):
    return loaded(key,key,label)
cases={
 'literal':[loaded(lit,'declared/literal','literal-root'),untouched(lit+'leaf','plain-prefix'),
            untouched(lit+'/leaf','plain-child'),loaded(rel,'declared/relative','literal-relative'),
            untouched(rel+'/leaf','relative-child'),untouched(rel+'-old','relative-sibling')],
 'directory':[loaded(d,'declared/directory','directory-root'),
              loaded(d+'/wing/panel','declared/directory/wing/panel','directory-grandchild'),
              untouched(d+'-near/wing','directory-prefix'),untouched(d+'more','directory-concatenated')],
 'package':[loaded(pkg,'declared/package','package-root'),loaded(pkg+'/piece','declared/package/piece','package-child'),
            untouched(pkg+'-next/piece','package-sibling'),loaded(scope,'declared/scoped','scoped-root'),
            loaded(scope+'/paint/layer','declared/scoped/paint/layer','scoped-grandchild'),
            untouched(scope+'box/layer','scoped-prefix')],
 'composition':[loaded(parent+'/nest/cell','declared/priority/nest/cell','first-wins'),
                loaded(late,'declared/chain','one-rewrite'),untouched('independent/regular','unchanged'),
                dict(request=parent+'/unregistered',key='declared/priority/unregistered',status='missing')]
}
# Existing modules on the unrewritten path and on a tempting second rewrite
# make both erroneous fallbacks load real, but incorrect, modules.
q=loaded(parent+'/unregistered',parent+'/unregistered','bad-fallback')
q=loaded(late,'ignored/second-rewrite/chain','bad-chain')
manifest=scratch/'manifest.json'
manifest.write_text(json.dumps({'modules':entries,'aliases':[{'kind':k,'from':a,'to':b} for k,a,b in rules]}))
result=[]
for group, expected in cases.items():
    # Repeated nonconsecutive requests must all appear in output.
    expected=[*expected,expected[0]]
    error=None
    try:
        got=json.loads(invoke(['resolve.mjs',str(manifest),*(x['request'] for x in expected)]).stdout)
    except (sp.CalledProcessError,sp.TimeoutExpired,ValueError):
        got=None
        error='candidate command failed or returned malformed JSON'
    result.append(dict(group=group,pass_group=got==expected,actual=got,expected=expected,error=error))
print(json.dumps([dict(observations=result,**{'pass':{row['group']:row['pass_group'] for row in result}})]))
