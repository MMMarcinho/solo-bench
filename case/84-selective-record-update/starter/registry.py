import json, sqlite3, sys
db_path, id, raw = sys.argv[1:]
try:
    patch = json.loads(raw)
    with sqlite3.connect(db_path) as db:
        row = db.execute("SELECT title,quota,note FROM exhibits WHERE id=?", (id,)).fetchone()
        title, quota, note = row
        db.execute("UPDATE exhibits SET title=?,quota=?,note=? WHERE id=?", (patch.get("title") or title,patch.get("quota") or quota,patch.get("note") or note,id))
        db.execute("DELETE FROM tags WHERE exhibit_id=?", (id,))
        for n, tag in enumerate(patch.get("tags", [])):
            db.execute("INSERT INTO tags VALUES(?,?,?)", (id,n,tag))
        result = dict(zip(("title","quota","note"),db.execute("SELECT title,quota,note FROM exhibits WHERE id=?", (id,)).fetchone()))
        result.update(id=id,tags=[r[0] for r in db.execute("SELECT value FROM tags WHERE exhibit_id=? ORDER BY position", (id,))])
    print(json.dumps(result, ensure_ascii=False))
except Exception as exc:
    print(str(exc),file=sys.stderr)
    sys.exit(1)
