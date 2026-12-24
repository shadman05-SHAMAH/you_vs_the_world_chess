-- Internal credential lookup helpers callable ONLY by service_role
create or replace function public._internal_save_user_credential(
  p_user_id uuid,
  p_synthetic_email text
)
returns void
language plpgsql
security definer
set search_path = private_auth, public
as $$
begin
  insert into private_auth.user_credentials_map (user_id, synthetic_email)
  values (p_user_id, p_synthetic_email)
  on conflict (user_id) do update
  set synthetic_email = excluded.synthetic_email;
end;
$$;

revoke all on function public._internal_save_user_credential(uuid, text) from public, anon, authenticated;
grant execute on function public._internal_save_user_credential(uuid, text) to service_role;

create or replace function public._internal_get_synthetic_email(
  p_user_id uuid
)
returns text
language plpgsql
security definer
set search_path = private_auth, public
as $$
declare
  v_email text;
begin
  select synthetic_email into v_email
  from private_auth.user_credentials_map
  where user_id = p_user_id;
  return v_email;
end;
$$;

revoke all on function public._internal_get_synthetic_email(uuid) from public, anon, authenticated;
grant execute on function public._internal_get_synthetic_email(uuid) to service_role;
