-- PRÉPARÉ UNIQUEMENT. SELECT uniquement ; à utiliser avant/après une future application autorisée.
WITH old_policies AS (
 SELECT n.nspname AS schema_name,c.relname AS table_name,p.polname AS name,
 pg_get_userbyid(c.relowner) AS table_owner,c.relrowsecurity AS rls,
 p.polcmd,p.polpermissive,p.polroles,pg_get_expr(p.polqual,p.polrelid) AS using_expression,
 pg_get_expr(p.polwithcheck,p.polrelid) AS check_expression
 FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','storage') AND NOT (n.nspname='public' AND c.relname IN
 ('family_households','family_memberships','family_profile_households','family_permissions','family_permission_audit'))
)
SELECT count(*) AS old_policies_count,
 md5(coalesce(string_agg(to_jsonb(p)::text,'' ORDER BY schema_name,table_name,name),'')) AS fingerprint
FROM old_policies p;
SELECT c.relname,pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity AS rls
FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relname IN
 ('family_households','family_memberships','family_profile_households','family_permissions','family_permission_audit');
SELECT p.oid::regprocedure AS signature,pg_get_userbyid(p.proowner) AS owner,p.prosecdef,p.proconfig,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute
FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname IN
 ('create_family_invitation','accept_family_invitation','revoke_family_invitation','activate_family_membership',
 'set_family_member_role','grant_family_permission','revoke_family_permission','revoke_family_membership',
 'get_family_management','get_family_invitation_by_token','get_shared_family_profiles','require_family_owner_locked');
SELECT status,count(*) FROM public.family_invitations GROUP BY status;
SELECT status,count(*) FROM public.family_memberships GROUP BY status;
SELECT count(*) AS permissions_total,count(*) FILTER (WHERE revoked_at IS NULL) AS permissions_active FROM public.family_permissions;
