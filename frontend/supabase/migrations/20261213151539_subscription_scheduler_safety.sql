-- Supabase safe-update enforcement also applies to singleton scheduler state.
do $$ declare source text; begin
 source:=pg_get_functiondef('public.subscription_service()'::regprocedure);
 source:=replace(source,'status=''running'',error_code=null;','status=''running'',error_code=null where singleton;');
 source:=replace(source,'status=''ok'',error_code=null;','status=''ok'',error_code=null where singleton;');
 source:=replace(source,'error_code=''lifecycle_failed'';','error_code=''lifecycle_failed'' where singleton;');
 execute source;
end $$;
