import json, sqlite3, sys

def pairs(items):
    if len({k for k,_ in items}) != len(items):
        raise ValueError("duplicate property")
    return dict(items)

def apply(db, ident, changes):
    checks = {
        "title": lambda v: isinstance(v,str) and len(v)>0,
        "note": lambda v: isinstance(v,str),
        "quota": lambda v: isinstance(v,int) and not isinstance(v,bool) and v in range(101),
        "tags": lambda v: isinstance(v,list) and all(isinstance(x,str) and x for x in v) and len(v)==len(dict.fromkeys(v)),
    }
    if not isinstance(changes,dict) or not all(k in checks and checks[k](v) for k,v in changes.items()):
        raise ValueError("invalid request")
    cur=db.cursor()
    cur.execute("BEGIN IMMEDIATE")
    prior=cur.execute("SELECT title,quota,note FROM exhibits WHERE id=?",(ident,)).fetchone()
    if prior is None:
        raise ValueError("not found")
    result={"id":ident}
    result.update(zip(("title","quota","note"),prior))
    result.update(changes)
    if set(changes).intersection(("title","quota","note")):
        cur.execute("UPDATE exhibits SET title=?,quota=?,note=? WHERE id=?",(result["title"],result["quota"],result["note"],ident))
    if "tags" in changes:
        cur.execute("DELETE FROM tags WHERE exhibit_id=?",(ident,))
        for pos,item in enumerate(changes["tags"]):
            cur.execute("INSERT INTO tags(exhibit_id,position,value) VALUES(?,?,?)",(ident,pos,item))
    else:
        result["tags"]=[r[0] for r in cur.execute("SELECT value FROM tags WHERE exhibit_id=? ORDER BY position",(ident,))]
    return result

try:
    db_path,ident,raw=sys.argv[1:]
    with sqlite3.connect(db_path) as connection:
        output=apply(connection,ident,json.loads(raw,object_pairs_hook=pairs))
    print(json.dumps(output,ensure_ascii=False))
except Exception as exc:
    print(str(exc),file=sys.stderr)
    sys.exit(1)
