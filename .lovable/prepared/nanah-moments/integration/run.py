"""Test d'intégration sur base PostgreSQL jetable. Aucun accès à la base réelle.

Préalables : le harnais de nanah-tests-isoles.zip décompressé dans /tmp/iso, et une copie du
projet (avec les fichiers de app/ et les types attendus après migration) dans WORK.
Usage : python3 run.py WORK chemin/vers/postgrest
"""
import json, os, shutil, subprocess, sys, time

WORK, POSTGREST = sys.argv[1], sys.argv[2]
harness = open("/tmp/iso/tests.py").read()
exec(harness.split("\nstart()\n")[0])
exec(harness[harness.index("def jwt(uid, role):"):harness.index("def http(")])

shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)), "moments.integration.test.tsx"), WORK + "/src/test/")
start()
db = fresh("integ")
open(W + "/api.conf", "w").write(f'db-uri="postgres://authenticator@/{db}?host={SOCK}&port={PORT}"\ndb-schemas="public"\ndb-anon-role="anon"\njwt-secret="{"x"*40}"\nserver-port={API}\nserver-host="127.0.0.1"\n')
server = subprocess.Popen([POSTGREST, W + "/api.conf"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def vitest(phase):
    iso = {"api": f"http://127.0.0.1:{API}", "sock": SOCK, "port": PORT, "db": db, "phase": phase,
           "users": {k: U[k] for k in "AB"}, "tokens": {k: jwt(U[k], "authenticated") for k in "AB"}}
    print(f"===== {phase} migration", flush=True)
    return subprocess.run(["bunx", "vitest", "run", "src/test/moments.integration.test.tsx", "--maxWorkers=1", "--reporter=verbose"],
                          cwd=WORK, env={**os.environ, "ISO": json.dumps(iso), "TZ": "Europe/Paris"}).returncode

code = 1
try:
    time.sleep(2)
    first = vitest("avant")
    must(db, file=M, single=True)
    must(db, "NOTIFY pgrst, 'reload schema'"); time.sleep(2)
    code = first or vitest("apres")
finally:
    server.terminate(); server.wait()
    nobody("pg_ctl", "-D", PG, "-m", "fast", "stop")
sys.exit(code)
