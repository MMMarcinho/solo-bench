import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.executescript("""
    CREATE TABLE exhibits(id TEXT PRIMARY KEY, title TEXT NOT NULL, quota INTEGER NOT NULL, note TEXT NOT NULL);
    CREATE TABLE tags(exhibit_id TEXT NOT NULL REFERENCES exhibits(id), position INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(exhibit_id,position));
    INSERT INTO exhibits VALUES('prism','棱镜',37,'待检查'),('shell','贝壳',4,'完好');
    INSERT INTO tags VALUES('prism',0,'玻璃'),('prism',1,'光学'),('shell',0,'自然');
    """)
