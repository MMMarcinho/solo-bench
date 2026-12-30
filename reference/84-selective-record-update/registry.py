import json, sqlite3, sys

def unique_pairs(pairs):
    obj = {}
    for k, v in pairs:
        if k in obj:
            raise ValueError("duplicate key")
        obj[k] = v
    return obj

def parse(raw):
    patch = json.loads(raw, object_pairs_hook=unique_pairs)
    if type(patch) is not dict:
        raise ValueError("object required")
    for k,v in patch.items():
        if k == "title":
            valid = type(v) is str and bool(v)
        elif k == "quota":
            valid = type(v) is int and 0 <= v <= 100
        elif k == "note":
            valid = type(v) is str
        elif k == "tags":
            valid = type(v) is list and all(type(t) is str and t for t in v) and len(set(v)) == len(v)
        else:
            valid = False
        if not valid:
            raise ValueError("invalid field")
    return patch

def edit(db, key, patch):
    db.execute("BEGIN IMMEDIATE")
    columns = ("title", "quota", "note")
    old = db.execute("SELECT title,quota,note FROM exhibits WHERE id=?", (key,)).fetchone()
    if old is None:
        raise KeyError("unknown exhibit")
    fields = dict(zip(columns,old))
    fields.update({k:v for k,v in patch.items() if k in columns})
    for k in columns:
        if k in patch:
            db.execute(f"UPDATE exhibits SET {k}=? WHERE id=?", (fields[k],key))
    if "tags" in patch:
        db.execute("DELETE FROM tags WHERE exhibit_id=?", (key,))
        db.executemany("INSERT INTO tags VALUES(?,?,?)", [(key,n,v) for n,v in enumerate(patch["tags"])])
    return dict(id=key, **fields, tags=[x[0] for x in db.execute("SELECT value FROM tags WHERE exhibit_id=? ORDER BY position",(key,))])

try:
    db_path,key,raw=sys.argv[1:]
    patch=parse(raw)
    with sqlite3.connect(db_path) as db:
        result=edit(db,key,patch)
    print(json.dumps(result,ensure_ascii=False))
except (ValueError,KeyError,sqlite3.Error) as exc:
    print(str(exc),file=sys.stderr)
    sys.exit(1)
