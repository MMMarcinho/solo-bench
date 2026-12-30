"""Public fixed scenarios; observe complete database after each real process."""
import copy, json, pathlib, sqlite3, subprocess, sys, tempfile
candidate=pathlib.Path(sys.argv[1])
BASE={
    "a-14": {"id":"a-14","title":"Quartz","quota":37,"note":"recheck","tags":["smooth","bright"]},
    "b-14": {"id":"b-14","title":"Quartz","quota":12,"note":"stored","tags":["cool"]},
}
def snapshot(db):
    with sqlite3.connect(db) as c:
        return [c.execute("SELECT * FROM exhibits ORDER BY id").fetchall(),c.execute("SELECT * FROM tags ORDER BY exhibit_id,position").fetchall()]
def expected(records,positions):
    return [ [(r["id"],r["title"],r["quota"],r["note"]) for r in sorted(records.values(),key=lambda x:x["id"])],
        [(k,pos,t) for k in sorted(records) for pos,t in zip(positions[k],records[k]["tags"])] ]
def suite(steps, fault=False):
    with tempfile.TemporaryDirectory() as work:
        db=pathlib.Path(work)/"register.sqlite"
        records=copy.deepcopy(BASE)
        positions={"a-14":[4,9],"b-14":[2]}
        with sqlite3.connect(db) as c:
            c.executescript("CREATE TABLE exhibits(id TEXT PRIMARY KEY,title TEXT NOT NULL,quota INTEGER NOT NULL,note TEXT NOT NULL);CREATE TABLE tags(exhibit_id TEXT NOT NULL REFERENCES exhibits(id),position INTEGER NOT NULL,value TEXT NOT NULL,PRIMARY KEY(exhibit_id,position));")
            e,t=expected(records,positions)
            c.executemany("INSERT INTO exhibits VALUES(?,?,?,?)",e)
            c.executemany("INSERT INTO tags VALUES(?,?,?)",t)
            if fault:
                c.execute("CREATE TRIGGER denied_tag BEFORE INSERT ON tags WHEN NEW.value='reserved' BEGIN SELECT RAISE(ABORT,'test rejection'); END;")
        results=[]
        for ident, raw, success in steps:
            if success:
                patch=json.loads(raw)
                records[ident].update(patch)
                if "tags" in patch:
                    positions[ident]=list(range(len(patch["tags"])))
            want=expected(records,positions)
            try:
                p=subprocess.run([sys.executable,str(candidate/"registry.py"),str(db),ident,raw],cwd=candidate,capture_output=True,text=True,timeout=1.5)
                try: receipt=json.loads(p.stdout)
                except ValueError: receipt=None
                reply=(p.returncode==0 and receipt==records[ident]) if success else (p.returncode!=0 and not p.stdout.strip())
                actual=snapshot(db)
                results.append({"returncode":p.returncode,"reply_ok":reply,"db_ok":actual==want,"ok":reply and actual==want})
            except (subprocess.TimeoutExpired,sqlite3.Error,UnicodeError) as e:
                results.append({"ok":False,"reason":type(e).__name__})
        return results
def step(obj,id="a-14",ok=True):
    return id,json.dumps(obj,ensure_ascii=False),ok
suites={
    "preserve":suite([step({"title":"Quartz window"}),step({"note":"new memo"}),step({"quota":80}),step({})]),
    "explicit-empty":suite([step({"quota":0,"note":"","tags":[]}),step({}),step({"quota":100,"note":"reset","tags":["restored"]}),step({"tags":[]})]),
    "ordered-tags":suite([step({"tags":["β","灯","wax"]}),step({"tags":["wax","β"]}),step({"tags":["wax","β"]}),step({"note":"unchanged list"})]),
    "reject-invalid":suite([step({"note":"must not write","quota":True},ok=False),step({"title":""},ok=False),step({"quota":1.5},ok=False),step({"quota":101},ok=False),step({"quota":-1},ok=False),step({"note":None},ok=False),step({"tags":["repeat","repeat"]},ok=False),step({"tags":[""]},ok=False),step({"tags":[4]},ok=False),step({"tags":"bad"},ok=False),step({"stray":1},ok=False),step([],ok=False),("a-14",'{"quota":0,"quota":1}',False),("a-14","{",False)]),
    "atomic-failure":suite([step({"title":"pre-change","quota":2,"tags":["allowed","reserved"]},ok=False),step({"note":"after recovery","tags":["valid"]})],fault=True),
    "identity":suite([step({"quota":19,"tags":["b-only"]},id="b-14"),step({"id":"b-14"},ok=False),step({"quota":8},id="missing",ok=False),step({"title":"target only"}),step({},id="b-14")]),
}
print(json.dumps(suites))
