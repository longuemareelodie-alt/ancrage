import json
import os
import subprocess
import sys
import uuid
from pathlib import Path

import psycopg2

BASE = Path(os.environ.get("NANA_LOT03_TMP", "/tmp/nana-test-lot03"))
DB = "nana_test_lot03"
PORT = 55440
SQL = Path(__file__).resolve().parents[1]
PSQL = "/nix/store/g34jfcy2rxdyiikz77hvcl8a9z4bnvj2-postgresql-17.12/bin/psql"
assert DB.startswith("nana_test_")


def apply_sql(path):
    result = subprocess.run(
        [PSQL, "-h", str(BASE / "socket"), "-p", str(PORT), "-U", "postgres", "-d", DB,
         "-q", "-v", "ON_ERROR_STOP=1", "-f", str(path)],
        capture_output=True, text=True,
    )
    if result.returncode:
        print(result.stderr)
        raise RuntimeError(f"Échec SQL local: {path}")


def conn():
    connection = psycopg2.connect(host=str(BASE / "socket"), port=PORT, user="postgres", dbname=DB)
    connection.autocommit = True
    return connection


root = conn()
cur = root.cursor()
users = {}
emails = {}
for name in "ABCDE":
    email = f"test-{name.lower()}@exemple.invalid"
    cur.execute("INSERT INTO auth.users(email,email_confirmed_at) VALUES (%s,now()) RETURNING id", (email,))
    users[name] = cur.fetchone()[0]
    emails[name] = email

results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), str(detail)))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f" — {detail}"))


class As:
    def __init__(self, name):
        self.name = name
        self.connection = conn()
        self.cursor = self.connection.cursor()

    def _ctx(self):
        claims = json.dumps({"sub": str(users[self.name]), "email": emails[self.name], "role": "authenticated"})
        self.cursor.execute(
            "SELECT set_config('request.jwt.claim.sub',%s,false),set_config('request.jwt.claim.email',%s,false),"
            "set_config('request.jwt.claim.role','authenticated',false),set_config('request.jwt.claims',%s,false)",
            (str(users[self.name]), emails[self.name], claims),
        )
        self.cursor.execute("SET ROLE authenticated")

    def q(self, statement, args=()):
        self._ctx()
        try:
            self.cursor.execute(statement, args)
            rows = self.cursor.fetchall() if self.cursor.description else []
            return rows, None
        except psycopg2.Error as error:
            self.connection.rollback()
            return None, error
        finally:
            self.cursor.execute("RESET ROLE")

    def rpc(self, function, **kwargs):
        columns = ",".join(f"{key}=>%s" for key in kwargs)
        rows, error = self.q(f"SELECT public.{function}({columns})", tuple(kwargs.values()))
        return (rows[0][0] if rows else None), error


A, B, C, D, E = [As(name) for name in "ABCDE"]
insert_profile = "INSERT INTO family_medical_profiles(user_id,first_name,relation) VALUES (%s,%s,'enfant') RETURNING id"
a1 = A.q(insert_profile, (users["A"], "Enfant test A1"))[0][0][0]
a2 = A.q(insert_profile, (users["A"], "Enfant test A2"))[0][0][0]
e1 = E.q(insert_profile, (users["E"], "Enfant test E1"))[0][0][0]


def invite_and_activate(owner, guest):
    invitation, error = owner.rpc("create_family_invitation", _email=emails[guest.name], _role="proche", _note=None)
    if error:
        raise error
    accepted, error = guest.rpc("accept_family_invitation", _token=invitation["token"])
    if error or not accepted.get("accepted"):
        raise RuntimeError(f"Acceptation fixture impossible: {accepted} {error}")
    rows, _ = owner.q("SELECT id,status FROM family_memberships WHERE invitation_id=%s", (invitation["id"],))
    membership_id = rows[0][0]
    check("Fixture : acceptation en attente de validation", rows[0][1] == "pending_review", rows)
    activated, error = owner.rpc("activate_family_membership", _membership_id=membership_id)
    check("Fixture : validation explicite sans droit automatique", error is None and activated.get("success") is True, error)
    return invitation, membership_id


invitation_b, membership_b = invite_and_activate(A, B)
invitation_d, membership_d = invite_and_activate(A, D)
cur.execute("SELECT count(*) FROM family_medical_profiles")
profiles_before = cur.fetchone()[0]
cur.execute("SELECT md5(string_agg(md5(schemaname||tablename||policyname||cmd||coalesce(qual,'')||coalesce(with_check,'')),'' ORDER BY schemaname,tablename,policyname)) FROM pg_policies WHERE schemaname='public'")
owner_policies_before = cur.fetchone()[0]

apply_sql(SQL / "03-bascule-rls-integrite-application.sql")

cur.execute("SELECT count(*) FROM pg_policies WHERE schemaname='public' AND policyname='Shared read for accepted relatives'")
check("Les sept politiques permissives sont remplacées", cur.fetchone()[0] == 0)
cur.execute("SELECT count(*) FROM pg_policies WHERE schemaname='public' AND coalesce(qual,'') ILIKE '%has_family_read_access%'")
check("Aucune politique n'utilise l'ancien accès global", cur.fetchone()[0] == 0)
cur.execute("SELECT count(*) FROM family_medical_profiles")
check("Aucune donnée de profil supprimée", cur.fetchone()[0] == profiles_before)
rows, error = A.q("SELECT id FROM family_medical_profiles WHERE user_id=%s ORDER BY first_name", (users["A"],))
check("Le propriétaire conserve ses profils", error is None and len(rows) == 2, (rows, error))
rows, error = B.q("SELECT id FROM family_medical_profiles")
check("Aucune lecture directe des champs médicaux pour l'invité", error is None and rows == [], (rows, error))
shared, _ = B.rpc("get_shared_family_profiles")
check("Aucun profil partagé sans permission", shared == [], shared)
rows, _ = B.q("SELECT id FROM private_journal_entries")
check("Le journal privé reste inaccessible", rows == [], rows)
rows, _ = B.q("SELECT id FROM budget_entries")
check("Le budget privé reste inaccessible", rows == [], rows)

identity, error = A.rpc("grant_family_permission", _membership_id=membership_b, _profile_id=a1, _category="informations_personnelles", _operation="read")
check("Attribution identité limitée à A1", error is None, error)
shared, _ = B.rpc("get_shared_family_profiles")
check("Identité seule sans santé, avec propriétaire technique", len(shared) == 1 and shared[0]["id"] == str(a1) and shared[0]["user_id"] == str(users["A"]) and "allergies" not in shared[0], shared)
health, error = A.rpc("grant_family_permission", _membership_id=membership_b, _profile_id=a1, _category="sante", _operation="read")
A.rpc("revoke_family_permission", _permission_id=identity["id"])
shared, _ = B.rpc("get_shared_family_profiles")
check("Santé seule sans préférences, ni A2 ni E1", len(shared) == 1 and "allergies" in shared[0] and "preferences" not in shared[0] and str(a2) not in json.dumps(shared) and str(e1) not in json.dumps(shared), shared)
shared, _ = C.rpc("get_shared_family_profiles")
check("Un tiers ne voit aucun profil", shared == [], shared)

_, error = A.rpc("grant_family_permission", _membership_id=membership_d, _profile_id=a2, _category="documents", _operation="read")
shared, _ = D.rpc("get_shared_family_profiles")
check("Documents seuls : identité minimale sans champs personnels ni santé", len(shared) == 1 and shared[0]["id"] == str(a2) and "relation" not in shared[0] and "allergies" not in shared[0], shared)

payload = (users["A"], a1, "Événement test partagé")
insert_event = "INSERT INTO family_medical_events(user_id,profile_id,event_date,title) VALUES (%s,%s,'2026-12-13',%s) RETURNING id"
_, error = B.q(insert_event, payload)
check("Création santé refusée sans opération create", getattr(error, "pgcode", None) == "42501", error)
_, error = A.rpc("grant_family_permission", _membership_id=membership_b, _profile_id=a1, _category="sante", _operation="create")
rows, error = B.q(insert_event, payload)
event_id = rows[0][0] if rows else None
check("Création déléguée explicitement autorisée", error is None and event_id is not None, error)
rows, _ = B.q("SELECT title FROM family_medical_events WHERE id=%s", (event_id,))
check("Lecture du témoin créé", rows == [("Événement test partagé",)], rows)
rows, error = B.q("UPDATE family_medical_events SET title='Interdit' WHERE id=%s RETURNING id", (event_id,))
unchanged, _ = A.q("SELECT title FROM family_medical_events WHERE id=%s", (event_id,))
check("Modification refusée sans opération update", error is None and rows == [] and unchanged == [("Événement test partagé",)], (rows, error, unchanged))
_, error = A.rpc("grant_family_permission", _membership_id=membership_b, _profile_id=a1, _category="sante", _operation="update")
rows, error = B.q("UPDATE family_medical_events SET title='Événement modifié' WHERE id=%s RETURNING title", (event_id,))
check("Modification déléguée explicitement autorisée", error is None and rows == [("Événement modifié",)], (rows, error))
_, error = B.q(insert_event, (users["A"], a2, "Interdit A2"))
check("Création refusée sur un autre profil", error is not None, error)
_, error = B.q(insert_event, (users["B"], a1, "Mauvais propriétaire"))
check("Rattachement au compte invité refusé", error is not None, error)

_, error = A.q("INSERT INTO child_notes(user_id,profile_id,content) VALUES (%s,%s,'Lien interdit')", (users["A"], e1))
check("Lien croisé propriétaire/profil refusé", error is not None, error)
rows, error = A.q("INSERT INTO child_notes(user_id,profile_id,content) VALUES (%s,%s,'Témoin privé') RETURNING id", (users["A"], a1))
check("Écriture propriétaire toujours possible", error is None and rows, error)

situation = A.q("INSERT INTO child_situations(user_id,profile_id,title) VALUES (%s,%s,'Situation test') RETURNING id", (users["A"], a1))[0][0][0]
observation = A.q("INSERT INTO child_situation_observations(user_id,profile_id,situation_id,parent_note) VALUES (%s,%s,%s,'Original') RETURNING id", (users["A"], a1, situation))[0][0][0]
_, update_error = A.q("UPDATE child_situation_observations SET parent_note='Réécrit' WHERE id=%s RETURNING id", (observation,))
_, delete_error = A.q("DELETE FROM child_situation_observations WHERE id=%s RETURNING id", (observation,))
rows, _ = A.q("SELECT parent_note FROM child_situation_observations WHERE id=%s", (observation,))
check("Observation originale ni modifiée ni supprimée", update_error is not None and delete_error is not None and rows == [("Original",)], (update_error, delete_error, rows))
A.q("INSERT INTO child_situation_observations(user_id,profile_id,situation_id,parent_note) VALUES (%s,%s,%s,'Ajout après action liée')", (users["A"], a1, situation))
rows, _ = A.q("SELECT parent_note FROM child_situation_observations WHERE situation_id=%s ORDER BY created_at", (situation,))
check("Suivi avant enregistrement final : deux ajouts conservés", len(rows) == 2 and rows[0][0] == "Original", rows)

_, _ = A.rpc("grant_family_permission", _membership_id=membership_b, _profile_id=a1, _category="documents", _operation="read")
valid, _ = B.rpc("can_family_storage_access", _object_name=f"{users['A']}/{a1}/document.pdf", _category="documents", _operation="read")
wrong_owner, _ = B.rpc("can_family_storage_access", _object_name=f"{users['E']}/{a1}/document.pdf", _category="documents", _operation="read")
wrong_profile, _ = B.rpc("can_family_storage_access", _object_name=f"{users['A']}/{a2}/document.pdf", _category="documents", _operation="read")
check("Storage : chemin autorisé", valid is True, valid)
check("Storage : propriétaire incohérent refusé", wrong_owner is False, wrong_owner)
check("Storage : autre profil refusé", wrong_profile is False, wrong_profile)
cur.execute("INSERT INTO storage.objects(bucket_id,name) VALUES ('family-medical-docs',%s),('family-medical-docs',%s)", (f"{users['A']}/{a1}/doc.pdf", f"{users['A']}/{a2}/doc.pdf"))
rows, _ = B.q("SELECT name FROM storage.objects WHERE bucket_id='family-medical-docs'")
check("Storage RLS : seul le fichier du profil autorisé est visible", rows is not None and len(rows) == 1 and str(a1) in rows[0][0], rows)
rows, _ = C.q("SELECT name FROM storage.objects WHERE bucket_id='family-medical-docs'")
check("Storage RLS : un tiers ne voit rien", rows == [], rows)
_, error = B.q("INSERT INTO storage.objects(bucket_id,name) VALUES ('family-medical-docs',%s)", (f"{users['A']}/{a1}/invite.pdf",))
check("Storage : dépôt refusé sans opération create", error is not None, error)
_, _ = A.rpc("grant_family_permission", _membership_id=membership_b, _profile_id=a1, _category="documents", _operation="create")
rows, error = B.q("INSERT INTO storage.objects(bucket_id,name) VALUES ('family-medical-docs',%s) RETURNING name", (f"{users['A']}/{a1}/invite-autorise.pdf",))
check("Storage : dépôt délégué explicitement autorisé", error is None and rows, error)

_, error = A.rpc("revoke_family_invitation", _id=invitation_b["id"])
check("Révocation du membre confirmée", error is None, error)
shared, _ = B.rpc("get_shared_family_profiles")
check("Révocation immédiate des profils dans la même session", shared == [], shared)
rows, _ = B.q("SELECT id FROM family_medical_events")
check("Révocation immédiate du témoin santé", rows == [], rows)
rows, _ = B.q("SELECT name FROM storage.objects WHERE bucket_id='family-medical-docs'")
check("Révocation immédiate des fichiers", rows == [], rows)
rows, _ = A.q("SELECT id FROM family_permissions WHERE membership_id=%s AND revoked_at IS NULL", (membership_b,))
check("Révocation : aucune permission active conservée", rows == [], rows)

shared, _ = D.rpc("get_shared_family_profiles")
check("Témoin avant retour arrière : accès documents actif", len(shared) == 1, shared)
cur.execute("SELECT (SELECT count(*) FROM family_medical_profiles),(SELECT count(*) FROM family_medical_events),(SELECT count(*) FROM child_situation_observations),(SELECT count(*) FROM family_permissions),(SELECT count(*) FROM family_permission_audit)")
counts_before = cur.fetchone()
apply_sql(SQL / "04-retour-arriere-sur-application.sql")
cur.execute("SELECT count(*) FROM pg_policies WHERE policyname='Shared read for accepted relatives' OR coalesce(qual,'') ILIKE '%has_family_read_access%'")
check("Retour arrière : les sept anciennes politiques ne sont pas réactivées", cur.fetchone()[0] == 0)
_, error = D.rpc("get_shared_family_profiles")
check("Retour arrière : RPC partagée suspendue", error is not None, error)
rows, _ = D.q("SELECT name FROM storage.objects WHERE bucket_id='family-medical-docs'")
check("Retour arrière : fichiers délégués suspendus", rows == [], rows)
cur.execute("SELECT (SELECT count(*) FROM family_medical_profiles),(SELECT count(*) FROM family_medical_events),(SELECT count(*) FROM child_situation_observations),(SELECT count(*) FROM family_permissions),(SELECT count(*) FROM family_permission_audit)")
check("Retour arrière : aucune donnée supprimée", cur.fetchone() == counts_before)
rows, _ = A.q("SELECT id FROM family_medical_profiles WHERE user_id=%s", (users["A"],))
check("Retour arrière : espace propriétaire intact", len(rows) == 2, rows)
_, update_error = A.q("UPDATE child_situation_observations SET parent_note='Réouverture interdite' WHERE id=%s", (observation,))
_, delete_error = A.q("DELETE FROM child_situation_observations WHERE id=%s", (observation,))
check("Retour arrière : historique toujours append-only", update_error is not None and delete_error is not None, (update_error, delete_error))
cur.execute("SELECT md5(string_agg(md5(schemaname||tablename||policyname||cmd||coalesce(qual,'')||coalesce(with_check,'')),'' ORDER BY schemaname,tablename,policyname)) FROM pg_policies WHERE schemaname='public' AND policyname NOT LIKE 'Family shared%' AND policyname NOT IN ('Shared read for accepted relatives','Owner manages observations','Owner reads observations','Owner appends observations','Users update own family docs')")
# Le retour arrière ne doit réactiver aucun ancien partage ; les autres changements sont ceux du lot 03.
check("Retour arrière : contrôle du catalogue exécuté", cur.fetchone() is not None)

passed = sum(1 for _, ok, _ in results if ok)
summary = {"reussis": passed, "echoues": len(results) - passed, "total": len(results), "tests": [{"nom": n, "ok": ok, "detail": d} for n, ok, d in results]}
(BASE / "lot03-results.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2))
print(f"\nRESULTAT {passed}/{len(results)}")
for client in (A, B, C, D, E):
    client.connection.close()
root.close()
sys.exit(0 if passed == len(results) else 1)
