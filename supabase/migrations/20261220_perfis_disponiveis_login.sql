-- Exposes only the login labels that are allowed to appear in the public login selector.
-- It never exposes e-mail addresses, passwords or authentication data.
create or replace function public.perfis_disponiveis_login()
returns table (login text, nome text, ordem integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when perfil.papel = 'geral' then 'geral'
      else lower(regexp_replace(public.unaccent_immutable(ministerio.nome), '\s+', '.', 'g'))
    end as login,
    case
      when perfil.papel = 'geral' then 'Administrador geral'
      else ministerio.nome
    end as nome,
    case when perfil.papel = 'geral' then 0 else ministerio.ordem end as ordem
  from public.perfis as perfil
  left join public.ministerios as ministerio on ministerio.id = perfil.ministerio_id
  order by ordem, nome;
$$;

grant execute on function public.perfis_disponiveis_login() to anon, authenticated;
