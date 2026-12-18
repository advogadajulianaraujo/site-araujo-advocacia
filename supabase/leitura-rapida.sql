-- Painel jurídico — passos 2 a 6 do banco novo (8.28 a 8.32): o painel LÊ direto do Supabase; gravar continua pelo Apps Script.
-- Rodar UMA vez no Supabase › SQL Editor › New query › colar tudo › Run (depois do esquema.sql). Pode rodar de novo sem perder nada.
-- Nenhum dado de cliente nem chave está neste arquivo.
--
-- Como fica seguro:
--  * No login, o Apps Script cria uma "sessão do banco" (tabela painel_sessoes) com o perfil da pessoa e o que ela pode ler.
--    O navegador recebe só um código aleatório (o banco guarda só o resumo SHA-256 dele) e a chave PÚBLICA do projeto.
--  * O navegador só lê pela função painel_ler(código, pedidos): ela confere o código, o prazo (12 h no total, 6 h sem uso),
--    o escritório, e devolve só as tabelas/colunas/linhas que o perfil pode ver. As tabelas continuam fechadas (RLS) para o resto.
--  * Sair, "Desconectar agora", trocar senha/perfil ou desativar apaga a sessão do banco na hora.
--  * Só o Apps Script (chave secreta) grava: painel_gravar só aceita uma linha MAIS NOVA do que a que está no banco (_sinc),
--    então uma cópia atrasada nunca passa por cima de uma mudança recente.

-- 1) _em = quando a linha mudou no banco (o navegador busca só o que mudou desde a última vez)
do $$
declare t text;
begin
  for t in select c.table_name from information_schema.columns c
           where c.table_schema = 'public' and c.column_name = 'escritorio_id' and c.table_name not like 'painel\_%'
  loop
    execute format('alter table public.%I add column if not exists _em timestamptz not null default now()', t);
    execute format('create index if not exists %I on public.%I (escritorio_id, _em)', t || '_em_idx', t);
  end loop;
end $$;

-- 1b) (8.31) senhas embaralhadas no banco (só o servidor lê; painel_ler nunca entrega hash/salt)
alter table usuarios add column if not exists hash text;
alter table usuarios add column if not exists salt text;

-- 2) sessões do banco (uma por login; só o Apps Script cria e apaga)
create table if not exists painel_sessoes (
  token_hash text primary key,
  escritorio_id uuid not null references escritorios(id) on delete cascade,
  usuario_id text not null,
  usuario text not null,
  perfil text not null,
  permissoes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  ultimo_uso timestamptz not null default now(),
  versao text not null default '0',  -- sessao_versao da pessoa no login: trocou senha/perfil/desativou → a sessão cai
  sessao text                        -- resumo do código da sessão do Apps Script (Sair apaga)
);
alter table painel_sessoes add column if not exists versao text not null default '0';
alter table painel_sessoes add column if not exists sessao text;
-- 8.40 (auditoria 17/11: travas concorrentes em painel_sessoes): marcar "último uso" NÃO pode deixar as outras abas da mesma pessoa
-- esperando. Antes o painel_ler/painel_quem faziam UPDATE na linha da sessão e seguravam a trava até o fim da leitura (segundos);
-- agora quem pega a linha marca e quem chega junto pula (SKIP LOCKED) — a sessão continua valendo (6 h parado / 12 h no total).
create or replace function painel_tocar_sessao_(p_hash text) returns void
language sql security definer set search_path = public as $$
  update painel_sessoes set ultimo_uso = now()
   where token_hash = (select x.token_hash from painel_sessoes x where x.token_hash = p_hash and x.ultimo_uso < now() - interval '1 minute' for update skip locked);
$$;
revoke all on function painel_tocar_sessao_(text) from public, anon, authenticated;
create index if not exists painel_sessoes_usuario_idx on painel_sessoes (escritorio_id, usuario_id);
alter table painel_sessoes enable row level security; -- sem política: ninguém de fora lê

create index if not exists painel_sessoes_sessao_idx on painel_sessoes (sessao);

-- 3) estado (ex.: "pendente" = alguma mudança ainda não chegou; o navegador volta para a planilha enquanto isso)
create table if not exists painel_estado (
  escritorio_id uuid not null references escritorios(id) on delete cascade,
  chave text not null,
  valor text,
  em timestamptz not null default now(),
  primary key (escritorio_id, chave)
);
alter table painel_estado enable row level security;

-- coluna-chave de cada tabela: "id" se existir, senão o número da linha (_n) — igual à cópia do Apps Script
create or replace function painel_chave_(p_tabela text) returns text language sql stable set search_path = public as $$
  select case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = p_tabela and column_name = 'id')
              then 'id' else '_n' end
$$;

-- 4) LEITURA pelo navegador
create or replace function painel_ler(p_token text, p_pedidos jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s painel_sessoes%rowtype;
  ped jsonb; t text; g jsonb; cols text; filtro text; v_chave text; desde timestamptz; meu text;
  res jsonb := '{}'::jsonb; linhas jsonb; n bigint; chs jsonb; pend text;
begin
  if p_token is null or length(p_token) < 40 then raise exception 'sessão do banco inválida' using errcode = '28000'; end if;
  select * into s from painel_sessoes where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found or s.expira_em < now() or s.ultimo_uso < now() - interval '6 hours' then
    raise exception 'sessão do banco expirada' using errcode = '28000';
  end if;
  -- a pessoa continua ativa, com o mesmo perfil e sem troca de senha/"desconectar agora" (a aba usuarios chega na hora)
  if not exists (select 1 from usuarios us where us.escritorio_id = s.escritorio_id and us.id = s.usuario_id and us.ativo = 'sim'
                  and us.perfil = s.perfil and coalesce(nullif(us.sessao_versao, ''), '0') = s.versao) then
    delete from painel_sessoes where token_hash = s.token_hash;
    raise exception 'sessão do banco expirada' using errcode = '28000';
  end if;
  if s.ultimo_uso < now() - interval '1 minute' then perform painel_tocar_sessao_(s.token_hash); end if; -- 8.40: sem fila entre abas

  for ped in select * from jsonb_array_elements(coalesce(p_pedidos, '[]'::jsonb)) loop
    t := ped ->> 't';
    g := s.permissoes -> t;
    if t is null or t !~ '^[a-z_]+$' or g is null or t like 'painel\_%'
       or not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = t) then
      res := res || jsonb_build_object(coalesce(t, '?'), jsonb_build_object('negado', true));
      continue;
    end if;
    -- colunas: as liberadas (g.cols) ou todas menos as escondidas (g.fora); sempre _n e _em.
    -- g.mascarar: o navegador só fica sabendo SE tem valor ("•"; "" e "-" passam como estão), nunca o valor
    -- (ex.: o resumo do código do Acompanhe; os andamentos do DataJud, grandes e que as listas não mostram)
    -- g.outros (tarefas fora da administração): as linhas de OUTRAS pessoas vêm só com as colunas de g.outros.cols e, na coluna
    -- g.outros.marcas, só as marcas internas ("[intim:…]", "[fluxo:…]"…); _meu diz se a linha é da pessoa.
    -- 8.92: a tarefa é "da pessoa" também quando ela mandou (criado_por) ou é quem revisa (revisor): "Que eu mandei" / "Para eu revisar"
    meu := format('(responsavel = %L or criado_por = %L or revisor = %L)', s.usuario, s.usuario, s.usuario);
    select string_agg(case when coalesce((g -> 'mascarar') ? column_name, false)
                           then format('case when coalesce(%1$I, %2$L) in (%2$L, %4$L) then coalesce(%1$I, %2$L) else %3$L end as %1$I', column_name, '', '•', '-')
                           when (g -> 'outros') is not null and column_name not in ('_n', '_em') and column_name = (g -> 'outros' ->> 'marcas')
                           then format('case when %2$s then %1$I else coalesce((select string_agg(m[1], E''\n'') from regexp_matches(coalesce(%1$I, ''''), ''(\[[a-z0-9_]+:[^\]]*\])'', ''g'') as m), '''') end as %1$I', column_name, meu)
                           when (g -> 'outros') is not null and column_name not in ('_n', '_em') and not coalesce((g -> 'outros' -> 'cols') ? column_name, false)
                           then format('case when %2$s then %1$I else %3$L end as %1$I', column_name, meu, '')
                           else quote_ident(column_name) end, ', ' order by ordinal_position)
           || case when (g -> 'outros') is not null then ', ' || meu || ' as _meu' else '' end into cols
      from information_schema.columns
     where table_schema = 'public' and table_name = t
       and column_name not in ('escritorio_id', '_sinc', 'hash', 'salt') -- 8.31: senha embaralhada NUNCA vai ao navegador
       and (column_name in ('_n', '_em')
            or ((g -> 'cols') is null or (g -> 'cols') ? column_name)
               and not coalesce((g -> 'fora') ? column_name, false));
    filtro := format('escritorio_id = %L', s.escritorio_id);
    if g ->> 'filtro' = 'minhas_tarefas' then
      filtro := filtro || format(' and (responsavel = %L or criado_por = %L or revisor = %L)', s.usuario, s.usuario, s.usuario);
    end if;
    if t = 'config' then
      if (g -> 'chaves') is null then res := res || jsonb_build_object(t, jsonb_build_object('negado', true)); continue; end if;
      filtro := filtro || format(' and chave in (select jsonb_array_elements_text(%L::jsonb))', (g -> 'chaves')::text);
    end if;
    desde := nullif(ped ->> 'desde', '')::timestamptz;
    execute format('select coalesce(jsonb_agg(to_jsonb(x) order by x._n), ''[]''::jsonb) from (select %s from public.%I where %s%s) x',
                   cols, t, filtro, case when desde is null then '' else format(' and _em > %L', desde) end) into linhas;
    execute format('select count(*) from public.%I where %s', t, filtro) into n;
    chs := null;
    if coalesce((ped ->> 'chaves')::boolean, false) then
      v_chave := painel_chave_(t);
      execute format('select coalesce(jsonb_agg(%I), ''[]''::jsonb) from public.%I where %s', v_chave, t, filtro) into chs;
    end if;
    res := res || jsonb_build_object(t, jsonb_build_object('linhas', linhas, 'n', n, 'chaves', chs));
  end loop;
  select e.valor into pend from painel_estado e where e.escritorio_id = s.escritorio_id and e.chave = 'pendente';
  return jsonb_build_object('agora', now(), 'pendente', pend, 'tabelas', res);
end $$;

-- 5) GRAVAÇÃO (só o Apps Script, com a chave secreta): uma linha só entra se for MAIS NOVA (_sinc) e diferente
create or replace function painel_gravar(p_tabela text, p_linhas jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare chave text; cols text; sets text; cmp_t text; cmp_e text; n integer;
begin
  if p_tabela !~ '^[a-z_]+$' or p_tabela like 'painel\_%' then raise exception 'tabela inválida'; end if;
  chave := painel_chave_(p_tabela);
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position),
         string_agg(format('%1$I = excluded.%1$I', column_name), ', ' order by ordinal_position) filter (where column_name not in ('escritorio_id', chave)),
         string_agg(format('t.%I', column_name), ', ' order by ordinal_position) filter (where column_name not in ('escritorio_id', '_sinc', chave)),
         string_agg(format('excluded.%I', column_name), ', ' order by ordinal_position) filter (where column_name not in ('escritorio_id', '_sinc', chave))
    into cols, sets, cmp_t, cmp_e
    from information_schema.columns where table_schema = 'public' and table_name = p_tabela and column_name <> '_em';
  if cols is null then raise exception 'tabela % não existe', p_tabela; end if;
  execute format('insert into public.%1$I as t (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I, $1) '
              || 'on conflict (escritorio_id, %3$I) do update set %4$s, _em = now() '
              || 'where (t._sinc is null or t._sinc <= excluded._sinc) and (%5$s) is distinct from (%6$s)',
                 p_tabela, cols, chave, sets, cmp_t, cmp_e) using p_linhas;
  get diagnostics n = row_count;
  return n;
end $$;

-- 6) apagar linhas que saíram da planilha. p_chaves = o que apagar; ou p_manter = tudo que existe (apaga o resto).
--    Nunca apaga uma linha gravada DEPOIS de p_ate (_sinc mais novo).
create or replace function painel_apagar(p_tabela text, p_escritorio uuid, p_chaves jsonb, p_manter jsonb, p_ate text) returns integer
language plpgsql security definer set search_path = public as $$
declare chave text; n integer;
begin
  if p_tabela !~ '^[a-z_]+$' or p_tabela like 'painel\_%' then raise exception 'tabela inválida'; end if;
  chave := painel_chave_(p_tabela);
  if p_chaves is not null then
    execute format('delete from public.%I where escritorio_id = $1 and %I::text in (select jsonb_array_elements_text($2)) and (_sinc is null or _sinc <= $3)', p_tabela, chave)
      using p_escritorio, p_chaves, p_ate;
  else
    execute format('delete from public.%I where escritorio_id = $1 and %I::text not in (select jsonb_array_elements_text($2)) and (_sinc is null or _sinc < $3)', p_tabela, chave)
      using p_escritorio, coalesce(p_manter, '[]'::jsonb), p_ate;
  end if;
  get diagnostics n = row_count;
  return n;
end $$;

-- 7) (8.29) LEITURA pelo servidor quando o Supabase é o banco principal: a tabela inteira do escritório, compacta
--    (nomes das colunas uma vez + uma lista por linha, na ordem de _n), com quantas linhas e a maior _n (para conferir com a planilha).
-- 8.36.3: mais leve (o Google chamava isto milhares de vezes por dia e o banco ficava lento): colunas pelo pg_attribute (o
-- information_schema gastava ~60 ms só para planejar) e json em vez de jsonb (~30% mais rápido). Mesmo formato de resposta.
create or replace function painel_cols_(p_tabela text, p_tira text[]) returns table(cols text, nomes json)
language sql stable security definer set search_path = public as $$
  select string_agg(format('coalesce(%I::text, %L)', a.attname, ''), ', ' order by a.attnum), json_agg(a.attname order by a.attnum)
    from pg_attribute a
   where a.attrelid = to_regclass('public.' || quote_ident(p_tabela)) and a.attnum > 0 and not a.attisdropped and a.attname <> all(p_tira)
$$;
revoke all on function painel_cols_(text, text[]) from public, anon, authenticated;

-- 8.102.1 (18/12/2026, "site está travando"): FOTO PRONTA das tabelas inteiras. A função "painel" do Supabase vive no máximo 150 s e,
-- a cada vez que acorda, pede as tabelas inteiras de novo (intimações 6,3 MB, processos 3,8 MB…). O banco montava esse JSON toda vez
-- (até 26 s nos picos, 102 vezes em 90 min) e ficava sem força para as telas. Agora a tabela inteira montada fica guardada aqui e só é
-- montada de novo quando a tabela mudou. "Mudou" = outro número de linhas, outro maior _n, outra última mudança (_em) ou outra MARCA
-- (as linhas mudadas nos 10 min antes da última mudança): pega até a gravação que terminou depois da foto com _em mais antigo
-- (gravação dura no máximo 30 s — statement_timeout). Tabela pequena (< 300 linhas) não é guardada (montar é rápido).
create table if not exists painel_fotos (
  escritorio_id uuid not null,
  tabela text not null,
  tipo text not null,            -- 's' = com _sinc (função "painel"), 'g' = sem _sinc (Google)
  colunas text not null,         -- md5 das colunas (coluna nova = foto nova)
  n bigint not null,
  max_n integer not null,
  em timestamptz,
  marca text not null,
  foto text not null,
  feita_em timestamptz not null default now(),
  primary key (escritorio_id, tabela, tipo)
);
alter table painel_fotos enable row level security;
revoke all on table painel_fotos from anon, authenticated;
-- foto trocada = versão velha (MB) para o autovacuum limpar logo (o banco gratuito tem limite de tamanho)
alter table painel_fotos set (autovacuum_vacuum_threshold = 4, autovacuum_vacuum_scale_factor = 0,
  toast.autovacuum_vacuum_threshold = 4, toast.autovacuum_vacuum_scale_factor = 0);
do $$ begin alter table painel_fotos alter column foto set compression lz4; exception when others then null; end $$;
create or replace function painel_foto_(p_tabela text, p_escritorio uuid, p_tipo text, p_cols text, p_nomes json) returns text
language plpgsql security definer set search_path = public as $$
declare v_n bigint; v_maxn integer; v_em timestamptz; v_marca text; f painel_fotos%rowtype; v_linhas text; v_foto text; ck text := md5(p_cols || '|' || p_nomes::text);
  q_marca text := 'md5(coalesce(string_agg(x._n::text || ''@'' || x._em::text, '','' order by x._n) filter (where x._em >= m.mx - interval ''10 minutes''), ''''))';
  q_de text := format('from public.%1$I x, (select max(_em) mx from public.%1$I where escritorio_id = $1) m where x.escritorio_id = $1', p_tabela);
begin
  -- a assinatura de agora (uma consulta só, sem os textos: rápido)
  execute 'select count(*), coalesce(max(x._n), 1), max(x._em), ' || q_marca || ' ' || q_de into v_n, v_maxn, v_em, v_marca using p_escritorio;
  select * into f from painel_fotos p where p.escritorio_id = p_escritorio and p.tabela = p_tabela and p.tipo = p_tipo;
  if found and f.colunas = ck and f.n = v_n and f.max_n = v_maxn and f.em is not distinct from v_em and f.marca = v_marca then return f.foto; end if;
  -- monta: linhas e assinatura na MESMA consulta (o mesmo instante do banco)
  execute format('select coalesce(json_agg(json_build_array(%s) order by x._n), ''[]''::json)::text, count(*), coalesce(max(x._n), 1), max(x._em), ', p_cols)
          || q_marca || ' ' || q_de into v_linhas, v_n, v_maxn, v_em, v_marca using p_escritorio;
  v_foto := '{"cols":' || p_nomes::text || ',"linhas":' || v_linhas || ',"max_n":' || v_maxn || ',"n":' || v_n
       || ',"em":' || coalesce(to_json(to_char(v_em at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))::text, 'null') || ',"parcial":false}';
  if v_n >= 300 and pg_try_advisory_xact_lock(hashtext('painel_foto|' || p_escritorio::text || '|' || p_tabela || '|' || p_tipo)) then
    insert into painel_fotos as p (escritorio_id, tabela, tipo, colunas, n, max_n, em, marca, foto, feita_em)
    values (p_escritorio, p_tabela, p_tipo, ck, v_n, v_maxn, v_em, v_marca, v_foto, now())
    on conflict (escritorio_id, tabela, tipo) do update set colunas = excluded.colunas, n = excluded.n, max_n = excluded.max_n, em = excluded.em,
      marca = excluded.marca, foto = excluded.foto, feita_em = now();
  end if;
  return v_foto;
end $$;
revoke all on function painel_foto_(text, uuid, text, text, json) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'painel_tabela' and p.prorettype = 'jsonb'::regtype)
    then drop function public.painel_tabela(text, uuid); end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'painel_tabelas' and p.prorettype = 'jsonb'::regtype)
    then drop function public.painel_tabelas(uuid, text[]); end if;
end $$;
create or replace function painel_tabela(p_tabela text, p_escritorio uuid) returns json
language plpgsql security definer set search_path = public as $$
declare cols text; nomes json; linhas json; n bigint; maxn integer;
begin
  if p_tabela !~ '^[a-z_]+$' or p_tabela like 'painel\_%' then raise exception 'tabela inválida'; end if;
  select c.cols, c.nomes into cols, nomes from painel_cols_(p_tabela, array['escritorio_id', '_sinc', '_em']) c;
  if cols is null then raise exception 'tabela % não existe', p_tabela; end if;
  return painel_foto_(p_tabela, p_escritorio, 'g', cols, nomes)::json; -- 8.102.1: foto pronta (montada só quando a tabela mudou)
end $$;
revoke all on function painel_tabela(text, uuid) from public, anon, authenticated;
grant execute on function painel_tabela(text, uuid) to service_role;

-- 8) (8.30) GRAVAÇÃO com o Supabase em primeiro lugar: todas as mudanças de um pedido numa transação só (tudo ou nada).
--    p_ops = [{t, del:[chaves], upd:[{k, cols:{coluna: valor}}], ins:[{coluna: valor}]}]. Chave = id (ou _n nas abas sem id).
--    Linha nova ganha o próximo número (_n = maior + 1, com trava por tabela); atualização muda SÓ as colunas enviadas;
--    atualizar uma linha que não existe mais = erro (nada é gravado). Devolve os _n das linhas novas, na ordem.
create or replace function painel_aplicar(p_escritorio uuid, p_ops jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare op jsonb; t text; ch text; u jsonb; cols text; vals text; n integer; base integer; novos jsonb; res jsonb := '{}'::jsonb;
        agora text := to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'); linha jsonb; i integer;
begin
  for op in select * from jsonb_array_elements(coalesce(p_ops, '[]'::jsonb)) loop
    t := op ->> 't';
    if t is null or t !~ '^[a-z_]+$' or t like 'painel\_%' or not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = t) then
      raise exception 'tabela inválida: %', t;
    end if;
    ch := painel_chave_(t);
    -- apagar
    if jsonb_array_length(coalesce(op -> 'del', '[]'::jsonb)) > 0 then
      execute format('delete from public.%I where escritorio_id = $1 and %I::text in (select jsonb_array_elements_text($2))', t, ch) using p_escritorio, op -> 'del';
    end if;
    -- atualizar (só as colunas enviadas)
    for u in select * from jsonb_array_elements(coalesce(op -> 'upd', '[]'::jsonb)) loop
      select string_agg(quote_ident(k), ', '), string_agg('x.' || quote_ident(k), ', ') into cols, vals
        from jsonb_object_keys(u -> 'cols') k
       where exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t and c.column_name = k)
         and k not in ('escritorio_id', '_n', '_em', '_sinc', ch);
      if cols is null then continue; end if;
      -- 8.32: com "v" (o _sinc lido), só grava se ninguém mudou a linha no meio; senão erro 'conflito' (quem pediu lê de novo e refaz)
      execute format('update public.%1$I as d set (%2$s, _sinc, _em) = (select %3$s, $3, now() from jsonb_populate_record(null::public.%1$I, $4) x) where d.escritorio_id = $1 and d.%4$I::text = $2 and ($5::text is null or coalesce(d._sinc, %5$L) = $5)',
                     t, cols, vals, ch, '') using p_escritorio, u ->> 'k', agora, u -> 'cols', u ->> 'v';
      get diagnostics n = row_count;
      if n = 0 and (u ->> 'v') is not null then
        execute format('select count(*) from public.%I where escritorio_id = $1 and %I::text = $2', t, ch) into n using p_escritorio, u ->> 'k';
        if n > 0 then raise exception 'conflito: % de % mudou enquanto era gravada', u ->> 'k', t using errcode = 'PT409'; end if; -- 8.36.5: NÃO usar 40001 — o PostgREST repete sozinho e sem parar (16/11: ~170 repetições/s derrubaram o banco)
        n := 0;
      end if;
      if n = 0 then raise exception 'A linha % de % não existe mais no banco (mudou por outro lado). Nada foi gravado.', u ->> 'k', t; end if;
    end loop;
    -- inserir (com o próximo número de linha)
    if jsonb_array_length(coalesce(op -> 'ins', '[]'::jsonb)) > 0 then
      perform pg_advisory_xact_lock(hashtext(t || ':' || p_escritorio::text));
      execute format('select coalesce(max(_n), 1) from public.%I where escritorio_id = $1', t) into base using p_escritorio;
      novos := '[]'::jsonb; i := 0;
      for linha in select * from jsonb_array_elements(op -> 'ins') loop
        i := i + 1;
        novos := novos || jsonb_build_array(linha || jsonb_build_object('escritorio_id', p_escritorio, '_n', base + i, '_sinc', agora));
      end loop;
      select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
        from information_schema.columns where table_schema = 'public' and table_name = t and column_name <> '_em';
      execute format('insert into public.%1$I (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I, $1)', t, cols) using novos;
      res := res || jsonb_build_object(t, (select jsonb_agg(base + g) from generate_series(1, i) g));
    end if;
    -- 8.32: quando cada aba mudou pela última vez (a cópia banco → planilha sabe o que copiar, venha a mudança de onde vier)
    insert into painel_estado (escritorio_id, chave, valor, em) values (p_escritorio, 'mudou:' || t, agora, now())
      on conflict (escritorio_id, chave) do update set valor = excluded.valor, em = now();
  end loop;
  return res;
end $$;
revoke all on function painel_aplicar(uuid, jsonb) from public, anon, authenticated;
grant execute on function painel_aplicar(uuid, jsonb) to service_role;

-- 9) (8.32 Etapa C) o motor do painel no Supabase (Edge Function "painel", com a chave secreta só lá dentro)
-- 9a) várias abas de uma vez, com o _sinc (versão de cada linha)
create or replace function painel_tabelas(p_escritorio uuid, p_tabelas text[]) returns json
language plpgsql security definer set search_path = public as $$
declare t text; cols text; nomes json; linhas json; maxn integer; partes text[] := '{}';
begin
  foreach t in array coalesce(p_tabelas, '{}'::text[]) loop
    if t !~ '^[a-z_]+$' or t like 'painel\_%' then raise exception 'tabela inválida: %', t; end if;
    select c.cols, c.nomes into cols, nomes from painel_cols_(t, array['escritorio_id', '_em']) c;
    if cols is null then raise exception 'tabela % não existe', t; end if;
    partes := partes || (to_json(t)::text || ':' || painel_foto_(t, p_escritorio, 's', cols, nomes)); -- 8.102.1: foto pronta
  end loop;
  return ('{' || coalesce(array_to_string(partes, ','), '') || '}')::json;
end $$;
-- 9b) confere a sessão do banco (as mesmas regras do painel_ler) e devolve quem é a pessoa (sem hash/salt)
create or replace function painel_quem(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype; us jsonb; est jsonb;
begin
  select * into s from painel_sessoes where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if not found or s.expira_em < now() or s.ultimo_uso < now() - interval '6 hours' then raise exception 'sessão do banco expirada' using errcode = '28000'; end if;
  select to_jsonb(x) - 'hash' - 'salt' - 'escritorio_id' - '_sinc' - '_em' into us from usuarios x
   where x.escritorio_id = s.escritorio_id and x.id = s.usuario_id and x.ativo = 'sim' and x.perfil = s.perfil and coalesce(nullif(x.sessao_versao, ''), '0') = s.versao;
  if us is null then raise exception 'sessão do banco expirada' using errcode = '28000'; end if;
  if s.ultimo_uso < now() - interval '1 minute' then perform painel_tocar_sessao_(s.token_hash); end if; -- 8.40: sem fila entre abas
  select coalesce(jsonb_object_agg(e.chave, e.valor), '{}'::jsonb) into est from painel_estado e where e.escritorio_id = s.escritorio_id and e.chave in ('pendente', 'asaas', 'edge', 'abas_rotas');
  return jsonb_build_object('escritorio_id', s.escritorio_id, 'usuario', us, 'estado', est);
end $$;
-- 8.102.1: as abas que cada rota usa ficam guardadas no banco. A função "painel" vive no máximo 150 s; antes, toda vez que acordava, ela
-- descobria as abas de uma rota uma por uma (uma ida ao banco para cada aba). Agora busca todas numa ida só desde o primeiro pedido.
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'painel_abas_rota' and p.prorettype = 'void'::regtype)
    then drop function public.painel_abas_rota(uuid, text, text[]); end if;
end $$;
create or replace function painel_abas_rota(p_escritorio uuid, p_acao text, p_abas text[]) returns boolean
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if p_acao is null or p_acao !~ '^[A-Za-z0-9_.]{1,60}$' then return false; end if;
  select coalesce(nullif(e.valor, '')::jsonb, '{}'::jsonb) into v from painel_estado e where e.escritorio_id = p_escritorio and e.chave = 'abas_rotas';
  v := coalesce(v, '{}'::jsonb);
  v := jsonb_set(v, array[p_acao], (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from (
         select jsonb_array_elements_text(coalesce(v -> p_acao, '[]'::jsonb)) x union select unnest(p_abas) x) s where x ~ '^[a-z_]{1,40}$'));
  insert into painel_estado (escritorio_id, chave, valor) values (p_escritorio, 'abas_rotas', v::text)
  on conflict (escritorio_id, chave) do update set valor = excluded.valor, em = now();
  return true;
end $$;
revoke all on function painel_abas_rota(uuid, text, text[]) from public, anon, authenticated;
grant execute on function painel_abas_rota(uuid, text, text[]) to service_role;
-- 9c) pedidos já feitos (o mesmo pedido mandado de novo não grava duas vezes)
create table if not exists painel_pedidos (
  escritorio_id uuid not null references escritorios(id) on delete cascade,
  id text not null,
  em timestamptz not null default now(),
  resposta jsonb,
  primary key (escritorio_id, id)
);
alter table painel_pedidos enable row level security;
create or replace function painel_aplicar_pedido(p_escritorio uuid, p_pedido text, p_ops jsonb, p_resposta jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; ja jsonb;
begin
  if p_pedido is not null then
    select resposta into ja from painel_pedidos where escritorio_id = p_escritorio and id = p_pedido;
    if found then return jsonb_build_object('repetido', true, 'resposta', ja); end if;
  end if;
  r := painel_aplicar(p_escritorio, p_ops);
  if p_pedido is not null then
    insert into painel_pedidos (escritorio_id, id, resposta) values (p_escritorio, p_pedido, p_resposta);
    delete from painel_pedidos where escritorio_id = p_escritorio and em < now() - interval '7 days';
  end if;
  return jsonb_build_object('novos', r);
end $$;
-- 9d) abas que mudaram desde um momento (para a cópia banco → planilha)
create or replace function painel_mudadas(p_escritorio uuid, p_desde text) returns jsonb
language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(substr(chave, 7)), '[]'::jsonb) from painel_estado
   where escritorio_id = p_escritorio and chave like 'mudou:%' and (p_desde is null or valor > p_desde)
$$;
revoke all on function painel_tabelas(uuid, text[]) from public, anon, authenticated;
revoke all on function painel_quem(text) from public, anon, authenticated;
revoke all on function painel_aplicar_pedido(uuid, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function painel_mudadas(uuid, text) from public, anon, authenticated;
grant execute on function painel_tabelas(uuid, text[]) to service_role;
grant execute on function painel_quem(text) to service_role;
grant execute on function painel_aplicar_pedido(uuid, text, jsonb, jsonb) to service_role;
grant execute on function painel_mudadas(uuid, text) to service_role;
revoke all on table painel_pedidos from anon, authenticated;

revoke all on function painel_gravar(text, jsonb) from public, anon, authenticated;
revoke all on function painel_apagar(text, uuid, jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function painel_chave_(text) from public, anon, authenticated;
grant execute on function painel_gravar(text, jsonb) to service_role;
grant execute on function painel_apagar(text, uuid, jsonb, jsonb, text) to service_role;
grant execute on function painel_chave_(text) to service_role;
revoke all on function painel_ler(text, jsonb) from public;
grant execute on function painel_ler(text, jsonb) to anon, authenticated, service_role;
revoke all on table painel_sessoes from anon, authenticated;
revoke all on table painel_estado from anon, authenticated;

-- ====================================================================================================================
-- 8.33 ETAPA D — entrar no painel sem o Google. A função "painel" confere usuário e senha (mesmo cálculo do Apps Script),
-- cria as duas sessões e devolve tudo ao navegador. A chave das senhas fica no COFRE do Supabase (Vault: guardada
-- criptografada; só estas funções do servidor leem). Só vale quando o escritório liga (painel_estado login_edge = sim).
-- ====================================================================================================================
create or replace function painel_segredo_gravar(p_escritorio uuid, p_valor text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare nome text := 'painel_senhas_' || p_escritorio::text; sid uuid;
begin
  select id into sid from vault.secrets where name = nome;
  if coalesce(p_valor, '') = '' then
    if sid is not null then delete from vault.secrets where id = sid; end if;
    return;
  end if;
  if sid is null then perform vault.create_secret(p_valor, nome, 'chave das senhas do painel (não compartilhar)');
  else perform vault.update_secret(sid, p_valor); end if;
end $$;

-- contador geral de senhas erradas (15 min), como o "login_falhas" do Apps Script
create or replace function painel_login_falhas_(p_valor text) returns integer language sql immutable set search_path = public as $$
  select case when nullif(split_part(coalesce(p_valor, ''), '|', 2), '') is null
               or split_part(p_valor, '|', 2)::timestamptz < now() - interval '15 minutes' then 0
              else coalesce(nullif(split_part(p_valor, '|', 1), '')::integer, 0) end
$$;
create or replace function painel_login_falha(p_escritorio uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare v text; n integer; desde text;
begin
  select valor into v from painel_estado where escritorio_id = p_escritorio and chave = 'login_falhas' for update;
  n := painel_login_falhas_(v);
  desde := case when n = 0 then now()::text else split_part(v, '|', 2) end;
  n := n + 1;
  insert into painel_estado (escritorio_id, chave, valor, em) values (p_escritorio, 'login_falhas', n || '|' || desde, now())
    on conflict (escritorio_id, chave) do update set valor = excluded.valor, em = now();
  return n;
end $$;

-- o que a função precisa para conferir a senha (o escritório que ligou "Entrar pelo Supabase")
create or replace function painel_login_info() returns jsonb
language plpgsql security definer set search_path = public, vault as $$
declare escs uuid[]; esc uuid; seg text; est jsonb;
begin
  select array_agg(escritorio_id) into escs from painel_estado where chave = 'login_edge' and valor = 'sim';
  if coalesce(array_length(escs, 1), 0) <> 1 then return null; end if;
  esc := escs[1];
  select decrypted_secret into seg from vault.decrypted_secrets where name = 'painel_senhas_' || esc::text;
  if coalesce(seg, '') = '' then return null; end if;
  select coalesce(jsonb_object_agg(e.chave, e.valor), '{}'::jsonb) into est from painel_estado e
   where e.escritorio_id = esc and e.chave in ('pendente', 'asaas', 'edge', 'publica', 'google');
  return jsonb_build_object('escritorio_id', esc, 'segredo', seg, 'estado', est,
    'falhas', painel_login_falhas_((select valor from painel_estado where escritorio_id = esc and chave = 'login_falhas')));
end $$;

-- cria a sessão do banco no login feito pela função (o mesmo que o Apps Script faz em banco.sessao)
create or replace function painel_sessao_nova(p_escritorio uuid, p_token_hash text, p_usuario_id text, p_usuario text, p_perfil text,
  p_permissoes jsonb, p_expira timestamptz, p_versao text, p_sessao text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from painel_sessoes where expira_em < now();
  insert into painel_sessoes (token_hash, escritorio_id, usuario_id, usuario, perfil, permissoes, expira_em, versao, sessao)
  values (p_token_hash, p_escritorio, p_usuario_id, p_usuario, p_perfil, coalesce(p_permissoes, '{}'::jsonb), p_expira, coalesce(nullif(p_versao, ''), '0'), p_sessao);
end $$;

-- Sair (pelo código da sessão do banco): apaga a sessão
create or replace function painel_sessao_sair(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from painel_sessoes where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
$$;

revoke all on function painel_segredo_gravar(uuid, text) from public, anon, authenticated;
revoke all on function painel_login_falha(uuid) from public, anon, authenticated;
revoke all on function painel_login_info() from public, anon, authenticated;
revoke all on function painel_sessao_nova(uuid, text, text, text, text, jsonb, timestamptz, text, text) from public, anon, authenticated;
revoke all on function painel_sessao_sair(text) from public, anon, authenticated;
grant execute on function painel_segredo_gravar(uuid, text) to service_role;
grant execute on function painel_login_falha(uuid) to service_role;
grant execute on function painel_login_info() to service_role;
grant execute on function painel_sessao_nova(uuid, text, text, text, text, jsonb, timestamptz, text, text) to service_role;
grant execute on function painel_sessao_sair(text) to service_role;

-- 8.33 (velocidade): "assinatura" de cada tabela (quantas linhas + última mudança + maior _n). A função "painel" guarda as tabelas
-- na memória entre um pedido e outro e só busca de novo a que mudou (antes buscava até 6 MB a cada pedido).
create or replace function painel_assinaturas(p_escritorio uuid, p_tabelas text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text; a text; res jsonb := '{}'::jsonb;
begin
  foreach t in array coalesce(p_tabelas, '{}'::text[]) loop
    if t !~ '^[a-z_]+$' or t like 'painel\_%' then raise exception 'tabela inválida: %', t; end if;
    execute format('select count(*) || %L || coalesce(max(_em)::text, %L) || %L || coalesce(max(_n), 0) from public.%I where escritorio_id = $1', '|', '', '|', t)
      into a using p_escritorio;
    res := res || jsonb_build_object(t, a);
  end loop;
  return res;
end $$;
revoke all on function painel_assinaturas(uuid, text[]) from public, anon, authenticated;
grant execute on function painel_assinaturas(uuid, text[]) to service_role;

-- 8.33: qualquer mudança numa linha (venha de onde vier) marca _em = agora. O navegador e a função "painel" usam _em para saber o que
-- mudou; sem esta regra, uma mudança feita direto no banco ficaria invisível para eles.
create or replace function painel_marcar_em_() returns trigger language plpgsql set search_path = public as $$
begin new._em := now(); return new; end $$;
do $$
declare t text;
begin
  for t in select c.table_name from information_schema.columns c join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name
            where c.table_schema = 'public' and c.column_name = '_em' and x.table_type = 'BASE TABLE' loop
    execute format('drop trigger if exists painel_em on public.%I', t);
    execute format('create trigger painel_em before update on public.%I for each row execute function painel_marcar_em_()', t);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- 8.38: chave da cópia dos dados guardada no computador (criptografada). O navegador guarda as tabelas que já leu (IndexedDB,
-- AES-GCM) para a próxima entrada não baixar tudo de novo; a chave só sai daqui com uma sessão válida do banco, é uma por pessoa e
-- muda quando muda a sessao_versao (trocar senha/perfil, desativar, "Desconectar agora") — aí a cópia antiga fica ilegível.
create table if not exists painel_cache_chaves (
  escritorio_id uuid not null, usuario_id text not null, versao text not null, chave text not null, nome text not null,
  criado_em timestamptz not null default now(), primary key (escritorio_id, usuario_id, versao));
alter table painel_cache_chaves enable row level security;
revoke all on table painel_cache_chaves from anon, authenticated;
create or replace function painel_cache_chave(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype; ok boolean; k painel_cache_chaves%rowtype;
begin
  select * into s from painel_sessoes where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if not found or s.expira_em < now() or s.ultimo_uso < now() - interval '6 hours' then raise exception 'sessão do banco expirada' using errcode = '28000'; end if;
  select true into ok from usuarios x
   where x.escritorio_id = s.escritorio_id and x.id = s.usuario_id and x.ativo = 'sim' and x.perfil = s.perfil and coalesce(nullif(x.sessao_versao, ''), '0') = s.versao;
  if ok is null then raise exception 'sessão do banco expirada' using errcode = '28000'; end if;
  select * into k from painel_cache_chaves where escritorio_id = s.escritorio_id and usuario_id = s.usuario_id and versao = s.versao;
  if not found then
    insert into painel_cache_chaves (escritorio_id, usuario_id, versao, chave, nome)
    values (s.escritorio_id, s.usuario_id, s.versao,
      replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), replace(gen_random_uuid()::text, '-', ''))
    on conflict (escritorio_id, usuario_id, versao) do nothing;
    select * into k from painel_cache_chaves where escritorio_id = s.escritorio_id and usuario_id = s.usuario_id and versao = s.versao;
    delete from painel_cache_chaves where escritorio_id = s.escritorio_id and usuario_id = s.usuario_id and versao <> s.versao; -- a antiga não serve mais
  end if;
  return jsonb_build_object('chave', k.chave, 'nome', k.nome);
end $$;
revoke all on function painel_cache_chave(text) from public;
grant execute on function painel_cache_chave(text) to anon, authenticated, service_role;

-- 8.39: ponte do WhatsApp DENTRO do Supabase (função "whatsapp"; substitui a Cloudflare). Os segredos da ponte ficam no COFRE (Vault):
-- whats_verify_<esc> (token de verificação do Meta), whats_secret_<esc> (App Secret, confere a assinatura), whats_ponte_<esc> (chave entre a
-- ponte e o painel) e whats_url_<esc> (endereço /exec do Apps Script). Só a chave secreta do Supabase (service_role) lê e grava.
create or replace function painel_whats_gravar(p_escritorio uuid, p_chave text, p_valor text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare nome text; sid uuid;
begin
  if p_chave not in ('verify', 'secret', 'ponte', 'url') then raise exception 'chave inválida'; end if;
  nome := 'whats_' || p_chave || '_' || p_escritorio::text;
  select id into sid from vault.secrets where name = nome;
  if coalesce(p_valor, '') = '' then
    if sid is not null then delete from vault.secrets where id = sid; end if;
    return;
  end if;
  if sid is null then perform vault.create_secret(p_valor, nome, 'ponte do WhatsApp do painel (não compartilhar)');
  else perform vault.update_secret(sid, p_valor); end if;
end $$;
create or replace function painel_whats_info() returns jsonb
language plpgsql security definer set search_path = public, vault as $$
declare esc text; r jsonb := '{}'::jsonb; s record;
begin
  select substring(name from 'whats_ponte_(.*)$') into esc from vault.secrets where name like 'whats_ponte_%' order by created_at limit 1;
  if esc is null then return null; end if;
  for s in select name, decrypted_secret from vault.decrypted_secrets where name in
    ('whats_verify_' || esc, 'whats_secret_' || esc, 'whats_ponte_' || esc, 'whats_url_' || esc) loop
    r := r || jsonb_build_object(split_part(s.name, '_', 2), s.decrypted_secret);
  end loop;
  return r || jsonb_build_object('escritorio', esc);
end $$;
revoke all on function painel_whats_gravar(uuid, text, text) from public, anon, authenticated;
revoke all on function painel_whats_info() from public, anon, authenticated;
grant execute on function painel_whats_gravar(uuid, text, text) to service_role;
grant execute on function painel_whats_info() to service_role;

-- 8.39: chat da equipe — o navegador pergunta de 15 em 15 s se há mensagem nova (consulta pequena, sem a função "painel").
-- Só conta a sala geral e as conversas a dois da própria pessoa; devolve quantas não lidas e a última mensagem (para o aviso no canto).
create or replace function painel_chat_ping(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype; ok boolean; r jsonb; ult record; n integer;
begin
  select * into s from painel_sessoes where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if not found or s.expira_em < now() or s.ultimo_uso < now() - interval '6 hours' then raise exception 'sessão do banco expirada' using errcode = '28000'; end if;
  select true into ok from usuarios x
   where x.escritorio_id = s.escritorio_id and x.id = s.usuario_id and x.ativo = 'sim' and x.perfil = s.perfil and coalesce(nullif(x.sessao_versao, ''), '0') = s.versao;
  if ok is null then raise exception 'sessão do banco expirada' using errcode = '28000'; end if;
  if to_regclass('public.chat') is null then return jsonb_build_object('naoLidas', 0); end if;
  select count(*) into n from chat c
   left join chat_lidos l on l.escritorio_id = c.escritorio_id and l.id = s.usuario || '|' || c.sala
   where c.escritorio_id = s.escritorio_id and coalesce(c.apagado, '') <> 'sim' and c.de <> s.usuario
     and (c.sala = 'geral' or (left(c.sala, 3) = 'dm:' and (substr(split_part(c.sala, '|', 1), 4) = s.usuario or split_part(c.sala, '|', 2) = s.usuario)))
     and c.em > coalesce(l.em, '');
  select c.sala, c.de, left(c.texto, 90) texto, c.em into ult from chat c
   where c.escritorio_id = s.escritorio_id and coalesce(c.apagado, '') <> 'sim'
     and (c.sala = 'geral' or (left(c.sala, 3) = 'dm:' and (substr(split_part(c.sala, '|', 1), 4) = s.usuario or split_part(c.sala, '|', 2) = s.usuario)))
   order by c.em desc limit 1;
  r := jsonb_build_object('naoLidas', n);
  if ult.em is not null then r := r || jsonb_build_object('ultima', jsonb_build_object('sala', ult.sala, 'de', ult.de, 'texto', ult.texto, 'em', ult.em)); end if;
  return r;
end $$;
revoke all on function painel_chat_ping(text) from public;
grant execute on function painel_chat_ping(text) to anon, authenticated, service_role;

-- 8.40 (auditoria 17/11, alertas do Supabase):
-- * painel_ler / painel_chat_ping / painel_cache_chave ficam abertas ao papel anon DE PROPÓSITO: o navegador usa a chave pública e cada uma
--   confere o código da sessão (hash em painel_sessoes, prazo, pessoa ativa, perfil, sessao_versao) antes de devolver qualquer coisa.
--   O papel "authenticated" (login do Supabase Auth) não é usado pelo painel: sai.
revoke execute on function painel_ler(text, jsonb) from authenticated;
revoke execute on function painel_chat_ping(text) from authenticated;
revoke execute on function painel_cache_chave(text) from authenticated;
-- * políticas "só o próprio escritório": auth.jwt() calculado UMA vez por consulta (select …), não linha a linha (auth_rls_initplan).
--   Mesma regra, só mais leve. Tabelas com RLS e sem política (painel_sessoes, painel_estado, painel_pedidos, painel_cache_chaves, escritorios)
--   continuam fechadas de propósito: só as funções do painel e a chave secreta chegam nelas.
do $$
declare p record; q text;
begin
  for p in select schemaname, tablename, policyname, qual from pg_policies
            where schemaname = 'public' and qual like '%auth.jwt()%' and qual not ilike '%select auth.jwt()%' loop
    q := replace(p.qual, 'auth.jwt()', '(select auth.jwt())');
    if q <> p.qual then execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, q); end if;
  end loop;
end $$;

-- 8.44: o robô do servidor (chave service_role) lê tabelas inteiras e grava em lote; com o limite de 8 s do authenticator, leituras de
-- 7,8 s viravam erro e derrubavam a rodada do robô inteira (18/11/2026). Só o servidor usa esta chave; o navegador (anon) tem o próprio limite.
alter role service_role set statement_timeout = '30s';
notify pgrst, 'reload config';


-- 8.53: CHAT DIRETO NO BANCO (pedido da usuária: "no chat, não deixe travar; mandar áudio e anexo, tipo o WhatsApp").
-- Antes cada mensagem passava pela função "painel" (e às vezes pelo Google): 0,4 s em média, picos de 4–6 s. Agora o navegador fala
-- direto com estas funções (chave pública + código da sessão do banco, as mesmas travas do painel_chat_ping). Os arquivos (áudio, foto,
-- documento) ficam no Storage do Supabase, cesto PRIVADO "chat"; a função "chat" só assina o envio/baixa depois de conferir aqui.
-- Toda mudança marca painel_estado 'mudou:chat' / 'mudou:chat_lidos' → a cópia banco → planilha (reserva) leva junto.
create or replace function painel_chat_sessao_(p_token text) returns painel_sessoes
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype;
begin
  if p_token is null or length(p_token) < 40 then raise exception 'sessão do banco inválida' using errcode = '28000'; end if;
  select * into s from painel_sessoes where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found or s.expira_em < now() or s.ultimo_uso < now() - interval '6 hours' then raise exception 'sessão do banco expirada' using errcode = '28000'; end if;
  if not exists (select 1 from usuarios x where x.escritorio_id = s.escritorio_id and x.id = s.usuario_id and x.ativo = 'sim' and x.perfil = s.perfil
                   and coalesce(nullif(x.sessao_versao, ''), '0') = s.versao) then raise exception 'sessão do banco expirada' using errcode = '28000'; end if;
  if s.ultimo_uso < now() - interval '1 minute' then perform painel_tocar_sessao_(s.token_hash); end if;
  return s;
end $$;
revoke all on function painel_chat_sessao_(text) from public, anon, authenticated;

create or replace function painel_chat_sala_ok_(p_sala text, p_eu text) returns boolean language sql immutable set search_path = public as $$
  select p_sala = 'geral' or (p_sala ~ '^dm:[^|]+\|[^|]+$' and split_part(substr(p_sala, 4), '|', 1) <> split_part(p_sala, '|', 2)
         and p_eu in (split_part(substr(p_sala, 4), '|', 1), split_part(p_sala, '|', 2)));
$$;

create or replace function painel_chat_previa_(m chat) returns text language sql immutable set search_path = public as $$
  select case coalesce(m.tipo, '')
    when 'audio' then '🎤 Áudio' || coalesce(' (' || nullif(m.duracao, '') || ')', '')
    when 'imagem' then '📷 ' || coalesce(nullif(left(m.texto, 80), ''), 'Foto')
    when 'arquivo' then '📎 ' || coalesce(nullif(m.arquivo_nome, ''), 'Arquivo') || coalesce(' — ' || nullif(left(m.texto, 60), ''), '')
    else left(coalesce(m.texto, ''), 90) end;
$$;

create or replace function painel_chat_marcar_lido_(p_esc uuid, p_eu text, p_sala text, p_em text) returns void
language plpgsql security definer set search_path = public as $$
declare agora text := to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'); base integer;
begin
  update chat_lidos set em = p_em, _sinc = agora where escritorio_id = p_esc and id = p_eu || '|' || p_sala and coalesce(em, '') < p_em;
  if not found and not exists (select 1 from chat_lidos where escritorio_id = p_esc and id = p_eu || '|' || p_sala) then
    perform pg_advisory_xact_lock(hashtext('chat_lidos:' || p_esc::text));
    select coalesce(max(_n), 1) into base from chat_lidos where escritorio_id = p_esc;
    insert into chat_lidos (escritorio_id, _n, _sinc, id, usuario, sala, em) values (p_esc, base + 1, agora, p_eu || '|' || p_sala, p_eu, p_sala, p_em)
      on conflict (escritorio_id, id) do update set em = greatest(chat_lidos.em, excluded.em), _sinc = excluded._sinc;
  end if;
  insert into painel_estado (escritorio_id, chave, valor, em) values (p_esc, 'mudou:chat_lidos', agora, now())
    on conflict (escritorio_id, chave) do update set valor = excluded.valor, em = now();
end $$;
revoke all on function painel_chat_marcar_lido_(uuid, text, text, text) from public, anon, authenticated;

create or replace function painel_chat_listar(p_token text, p_sala text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype; eu text; v_sala text; r jsonb;
begin
  s := painel_chat_sessao_(p_token); eu := s.usuario;
  v_sala := case when painel_chat_sala_ok_(coalesce(p_sala, ''), eu) then p_sala else 'geral' end;
  with nomes as (select usuario, coalesce(nullif(nome, ''), usuario) nome from usuarios where escritorio_id = s.escritorio_id),
  pessoas as (select usuario, coalesce(nullif(nome, ''), usuario) nome, perfil from usuarios
               where escritorio_id = s.escritorio_id and ativo = 'sim' and usuario <> eu),
  salas0 as (select 'geral'::text sala, 'Equipe toda'::text nome, 'geral'::text tipo, null::text usuario, null::text perfil
             union all
             select 'dm:' || least(eu collate "C", p.usuario collate "C") || '|' || greatest(eu collate "C", p.usuario collate "C"), p.nome, 'dm', p.usuario, p.perfil from pessoas p),
  lidos as (select l.sala, coalesce(l.em, '') em from chat_lidos l where l.escritorio_id = s.escritorio_id and l.usuario = eu),
  ult as (select distinct on (c.sala) c.sala, c.de, painel_chat_previa_(c) texto, c.em from chat c
           where c.escritorio_id = s.escritorio_id and coalesce(c.apagado, '') <> 'sim' and c.sala in (select x.sala from salas0 x)
           order by c.sala, c.em desc),
  nl as (select c.sala, count(*) n from chat c left join lidos l on l.sala = c.sala
          where c.escritorio_id = s.escritorio_id and coalesce(c.apagado, '') <> 'sim' and c.de <> eu and c.sala in (select x.sala from salas0 x)
            and c.em > coalesce(l.em, '') group by c.sala),
  sl as (select x.*, u.de u_de, u.texto u_texto, u.em u_em, coalesce(nl.n, 0) naolidas from salas0 x left join ult u on u.sala = x.sala left join nl on nl.sala = x.sala),
  msgs as (select * from (select c.* from chat c where c.escritorio_id = s.escritorio_id and c.sala = v_sala and coalesce(c.apagado, '') <> 'sim'
           order by c.em desc limit 200) z order by z.em)
  select jsonb_build_object(
    'eu', eu, 'sala', v_sala, 'direto', true,
    'lidoAte', coalesce((select em from lidos where lidos.sala = v_sala), ''),
    'salas', coalesce((select jsonb_agg(jsonb_build_object('sala', sl.sala, 'nome', sl.nome, 'tipo', sl.tipo, 'usuario', sl.usuario, 'perfil', sl.perfil, 'naoLidas', sl.naolidas,
                'ultima', case when sl.u_em is null then null else jsonb_build_object('de', sl.u_de, 'nome', coalesce((select n.nome from nomes n where n.usuario = sl.u_de), sl.u_de), 'texto', sl.u_texto, 'em', sl.u_em) end)
              order by (sl.tipo <> 'geral'), coalesce(sl.u_em, '') desc, sl.nome) from sl), '[]'::jsonb),
    'mensagens', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'de', m.de, 'nome', coalesce((select n.nome from nomes n where n.usuario = m.de), m.de),
                'texto', coalesce(m.texto, ''), 'em', m.em, 'meu', m.de = eu, 'tipo', coalesce(m.tipo, ''), 'arquivo', coalesce(m.arquivo, ''),
                'arquivo_nome', coalesce(m.arquivo_nome, ''), 'arquivo_tam', coalesce(m.arquivo_tam, ''), 'arquivo_tipo', coalesce(m.arquivo_tipo, ''),
                'duracao', coalesce(m.duracao, ''), 'resposta', coalesce(m.resposta, ''),
                'resp', (select jsonb_build_object('id', q.id, 'nome', coalesce((select n.nome from nomes n where n.usuario = q.de), q.de),
                           'texto', case when coalesce(q.apagado, '') = 'sim' then 'mensagem apagada' else painel_chat_previa_(q) end)
                         from chat q where q.escritorio_id = s.escritorio_id and q.id = m.resposta and coalesce(m.resposta, '') <> '' limit 1))
              order by m.em) from msgs m), '[]'::jsonb),
    'vistos', coalesce((select jsonb_agg(jsonb_build_object('usuario', l.usuario, 'nome', coalesce((select n.nome from nomes n where n.usuario = l.usuario), l.usuario), 'em', l.em))
              from chat_lidos l where l.escritorio_id = s.escritorio_id and l.sala = v_sala and l.usuario <> eu
                and (v_sala <> 'geral' or l.usuario in (select p.usuario from pessoas p))), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function painel_chat_listar(text, text) from public, authenticated;
grant execute on function painel_chat_listar(text, text) to anon, service_role;

create or replace function painel_chat_enviar(p_token text, p_sala text, p_texto text, p_id text default null, p_tipo text default '',
  p_arquivo jsonb default null, p_resposta text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype; eu text; outro text; v_id text; agora text := to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_texto text := btrim(replace(coalesce(p_texto, ''), E'\r', ''), E' \n\t'); v_tipo text := coalesce(p_tipo, ''); arq text := ''; base integer; x chat%rowtype;
begin
  s := painel_chat_sessao_(p_token); eu := s.usuario;
  if not painel_chat_sala_ok_(coalesce(p_sala, ''), eu) then raise exception 'Conversa não encontrada.'; end if;
  if v_tipo not in ('', 'audio', 'imagem', 'arquivo') then raise exception 'Tipo de mensagem inválido.'; end if;
  if length(v_texto) > 4000 then raise exception 'Mensagem grande demais (até 4.000 letras).'; end if;
  if v_tipo <> '' then
    arq := coalesce(p_arquivo ->> 'path', '');
    if arq !~ ('^' || s.escritorio_id::text || '/[0-9]{4}-[0-9]{2}/[0-9a-f-]{36}$') then raise exception 'Arquivo inválido.'; end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'chat' and o.name = arq) then raise exception 'O arquivo não chegou ao servidor. Tente de novo.'; end if;
  elsif v_texto = '' then raise exception 'Escreva a mensagem.'; end if;
  if p_sala <> 'geral' then
    outro := case when split_part(substr(p_sala, 4), '|', 1) = eu then split_part(p_sala, '|', 2) else split_part(substr(p_sala, 4), '|', 1) end;
    if not exists (select 1 from usuarios u where u.escritorio_id = s.escritorio_id and u.usuario = outro and u.ativo = 'sim') then raise exception 'Essa pessoa não está mais na equipe.'; end if;
  end if;
  v_id := case when coalesce(p_id, '') ~ '^M[0-9a-f]{12}$' then p_id else 'M' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) end;
  perform pg_advisory_xact_lock(hashtext('chat:' || s.escritorio_id::text));
  select * into x from chat c where c.escritorio_id = s.escritorio_id and c.id = v_id;
  if found then return jsonb_build_object('ok', true, 'id', x.id, 'em', x.em, 'repetida', true); end if; -- o navegador mandou de novo (internet caiu)
  if v_tipo = '' then
    select * into x from chat c where c.escritorio_id = s.escritorio_id and c.de = eu and c.sala = p_sala and c.texto = v_texto and coalesce(c.apagado, '') <> 'sim'
       and c.em > to_char((clock_timestamp() - interval '2 minutes') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') limit 1;
    if found then return jsonb_build_object('ok', true, 'id', x.id, 'em', x.em, 'repetida', true); end if;
  end if;
  if (select count(*) from chat c where c.escritorio_id = s.escritorio_id and c.de = eu
        and c.em > to_char((clock_timestamp() - interval '1 minute') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) >= 30 then
    raise exception 'Muitas mensagens em pouco tempo. Espere um minuto.';
  end if;
  select coalesce(max(_n), 1) into base from chat c where c.escritorio_id = s.escritorio_id;
  insert into chat (escritorio_id, _n, _sinc, id, sala, de, texto, em, apagado, tipo, arquivo, arquivo_nome, arquivo_tam, arquivo_tipo, duracao, resposta)
  values (s.escritorio_id, base + 1, agora, v_id, p_sala, eu, v_texto, agora, '', v_tipo, arq,
          left(coalesce(p_arquivo ->> 'nome', ''), 160), left(coalesce(p_arquivo ->> 'tam', ''), 20), left(coalesce(p_arquivo ->> 'mime', ''), 80),
          left(coalesce(p_arquivo ->> 'duracao', ''), 10), case when coalesce(p_resposta, '') ~ '^M[0-9a-f]{12}$' then p_resposta else '' end);
  insert into painel_estado (escritorio_id, chave, valor, em) values (s.escritorio_id, 'mudou:chat', agora, now())
    on conflict (escritorio_id, chave) do update set valor = excluded.valor, em = now();
  perform painel_chat_marcar_lido_(s.escritorio_id, eu, p_sala, agora);
  return jsonb_build_object('ok', true, 'id', v_id, 'em', agora);
end $$;
revoke all on function painel_chat_enviar(text, text, text, text, text, jsonb, text) from public, authenticated;
grant execute on function painel_chat_enviar(text, text, text, text, text, jsonb, text) to anon, service_role;

create or replace function painel_chat_lido(p_token text, p_sala text, p_em text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype;
begin
  s := painel_chat_sessao_(p_token);
  if not painel_chat_sala_ok_(coalesce(p_sala, ''), s.usuario) then raise exception 'Conversa não encontrada.'; end if;
  perform painel_chat_marcar_lido_(s.escritorio_id, s.usuario, p_sala,
    case when coalesce(p_em, '') ~ '^\d{4}-\d{2}-\d{2}T' then p_em else to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function painel_chat_lido(text, text, text) from public, authenticated;
grant execute on function painel_chat_lido(text, text, text) to anon, service_role;

create or replace function painel_chat_apagar(p_token text, p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype; x chat%rowtype; agora text := to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  s := painel_chat_sessao_(p_token);
  select * into x from chat c where c.escritorio_id = s.escritorio_id and c.id = p_id;
  if not found or coalesce(x.apagado, '') = 'sim' or not painel_chat_sala_ok_(x.sala, s.usuario) then raise exception 'Mensagem não encontrada.'; end if;
  if x.de <> s.usuario then raise exception 'Só quem escreveu pode apagar a mensagem.'; end if;
  update chat set apagado = 'sim', texto = '', _sinc = agora where escritorio_id = s.escritorio_id and id = p_id;
  insert into painel_estado (escritorio_id, chave, valor, em) values (s.escritorio_id, 'mudou:chat', agora, now())
    on conflict (escritorio_id, chave) do update set valor = excluded.valor, em = now();
  return jsonb_build_object('ok', true, 'arquivo', coalesce(x.arquivo, ''));
end $$;
revoke all on function painel_chat_apagar(text, text) from public, authenticated;
grant execute on function painel_chat_apagar(text, text) to anon, service_role;

-- Só para a função "chat" (chave secreta): confere antes de assinar o envio (nome novo do arquivo) ou a baixa (só arquivos de mensagens
-- que a pessoa pode ver e que não foram apagadas).
create or replace function painel_chat_arquivo_(p_token text, p_acao text, p_sala text, p_paths jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype;
begin
  s := painel_chat_sessao_(p_token);
  if p_acao = 'enviar' then
    if not painel_chat_sala_ok_(coalesce(p_sala, ''), s.usuario) then raise exception 'Conversa não encontrada.'; end if;
    return jsonb_build_object('path', s.escritorio_id::text || '/' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM') || '/' || gen_random_uuid()::text);
  end if;
  return jsonb_build_object('paths', coalesce((select jsonb_agg(distinct c.arquivo) from chat c
    where c.escritorio_id = s.escritorio_id and coalesce(c.apagado, '') <> 'sim' and coalesce(c.arquivo, '') <> ''
      and c.arquivo in (select jsonb_array_elements_text(coalesce(p_paths, '[]'::jsonb))) and painel_chat_sala_ok_(c.sala, s.usuario)), '[]'::jsonb));
end $$;
revoke all on function painel_chat_arquivo_(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function painel_chat_arquivo_(text, text, text, jsonb) to service_role;

-- prévia da última mensagem no aviso do canto (áudio/foto/arquivo não têm texto)
create or replace function painel_chat_ping(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s painel_sessoes%rowtype; r jsonb; ult chat%rowtype; n integer;
begin
  s := painel_chat_sessao_(p_token);
  select count(*) into n from chat c
   left join chat_lidos l on l.escritorio_id = c.escritorio_id and l.id = s.usuario || '|' || c.sala
   where c.escritorio_id = s.escritorio_id and coalesce(c.apagado, '') <> 'sim' and c.de <> s.usuario
     and painel_chat_sala_ok_(c.sala, s.usuario) and c.em > coalesce(l.em, '');
  select c.* into ult from chat c
   where c.escritorio_id = s.escritorio_id and coalesce(c.apagado, '') <> 'sim' and painel_chat_sala_ok_(c.sala, s.usuario)
   order by c.em desc limit 1;
  r := jsonb_build_object('naoLidas', n);
  if ult.em is not null then r := r || jsonb_build_object('ultima', jsonb_build_object('sala', ult.sala, 'de', ult.de, 'texto', painel_chat_previa_(ult), 'em', ult.em)); end if;
  return r;
end $$;
revoke all on function painel_chat_ping(text) from public, authenticated;
grant execute on function painel_chat_ping(text) to anon, service_role;

-- cesto PRIVADO dos arquivos do chat (até 25 MB cada); ninguém lê direto: só pelo link assinado (1 h) que a função "chat" entrega
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit) values ('chat', 'chat', false, 26214400)
      on conflict (id) do update set public = false, file_size_limit = 26214400;
  end if;
end $$;
create index if not exists chat_sala_em_idx on chat (escritorio_id, sala, em);
notify pgrst, 'reload schema';

-- 8.56: intimações DIRETO do eproc (serviço oficial do tribunal, MNI 2.2.2). O usuário e a senha do eproc ficam no COFRE (Vault),
-- um segredo por tribunal: trib_<tribunal>_<escritório> = {"usuario","senha","em","por"}. Só a chave secreta do Supabase lê e grava
-- (função "tribunais"). O robô usa SÓ consultarAvisosPendentes (lista o que está pendente SEM dar ciência); nunca o teor nem a confirmação.
create or replace function painel_trib_gravar(p_escritorio uuid, p_trib text, p_valor text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare nome text; sid uuid;
begin
  if p_trib !~ '^[a-z0-9]{2,12}$' then raise exception 'tribunal inválido'; end if;
  nome := 'trib_' || p_trib || '_' || p_escritorio::text;
  select id into sid from vault.secrets where name = nome;
  if coalesce(p_valor, '') = '' then
    if sid is not null then delete from vault.secrets where id = sid; end if;
    return;
  end if;
  if sid is null then perform vault.create_secret(p_valor, nome, 'login do tribunal para ler intimações pendentes (não compartilhar)');
  else perform vault.update_secret(sid, p_valor); end if;
end $$;
create or replace function painel_trib_info(p_escritorio uuid) returns jsonb
language plpgsql security definer set search_path = public, vault as $$
declare r jsonb := '{}'::jsonb; s record; suf text := '_' || p_escritorio::text;
begin
  for s in select name, decrypted_secret from vault.decrypted_secrets where name like 'trib\_%' || suf loop
    begin r := r || jsonb_build_object(substring(s.name from 6 for length(s.name) - 5 - length(suf)), s.decrypted_secret::jsonb);
    exception when others then null; end;
  end loop;
  return r;
end $$;
revoke all on function painel_trib_gravar(uuid, text, text) from public, anon, authenticated;
revoke all on function painel_trib_info(uuid) from public, anon, authenticated;
grant execute on function painel_trib_gravar(uuid, text, text) to service_role;
grant execute on function painel_trib_info(uuid) to service_role;


-- 8.72 (auditoria de 01/12/2026): o painel NUNCA lê tabelas direto com a chave pública (anon) nem com usuário do Supabase Auth
-- (authenticated): o navegador só chama funções que conferem a sessão (painel_ler, painel_chat_*, painel_cache_chave). Tirar o acesso
-- direto às tabelas fecha a porta mesmo se uma regra de linha (RLS) for apagada por engano. TRUNCATE não respeita RLS.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- 8.73 (01/12/2026, "site travando"): o Google relia tabelas INTEIRAS (intimações ~2,4 MB) a cada mudança de uma linha — 104 vezes em
-- 4 minutos, 2,6 s cada: o banco gratuito ficava sem força para as telas. Agora o Google guarda a tabela e pede só as linhas mudadas
-- desde p_desde (_em), junto com quantas linhas existem e o maior _n; se a conta não fecha (linha apagada), pede a tabela inteira.
create or replace function painel_tabela_desde(p_tabela text, p_escritorio uuid, p_desde timestamptz) returns json
language plpgsql security definer set search_path = public as $$
declare cols text; nomes json; linhas json; n bigint; maxn integer; em timestamptz;
begin
  if p_tabela !~ '^[a-z_]+$' or p_tabela like 'painel\_%' then raise exception 'tabela inválida'; end if;
  select c.cols, c.nomes into cols, nomes from painel_cols_(p_tabela, array['escritorio_id', '_sinc', '_em']) c;
  if cols is null then raise exception 'tabela % não existe', p_tabela; end if;
  if p_desde is null then return painel_foto_(p_tabela, p_escritorio, 'g', cols, nomes)::json; end if; -- 8.102.1: inteira = foto pronta
  execute format('select count(*), coalesce(max(_n), 1), max(_em) from public.%I where escritorio_id = $1', p_tabela) into n, maxn, em using p_escritorio;
  execute format('select coalesce(json_agg(json_build_array(%s) order by _n), ''[]''::json) from public.%I where escritorio_id = $1 and ($2::timestamptz is null or _em >= $2)', cols, p_tabela)
    into linhas using p_escritorio, p_desde;
  return json_build_object('cols', nomes, 'linhas', linhas, 'n', n, 'max_n', maxn, 'em', to_char(em at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'parcial', p_desde is not null);
end $$;
revoke all on function painel_tabela_desde(text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function painel_tabela_desde(text, uuid, timestamptz) to service_role;
notify pgrst, 'reload schema';
-- 8.73: o mesmo para a função "painel" do Supabase (com _sinc, como painel_tabelas): p_desde = {tabela: instante}; tabela sem instante
-- vem inteira. Devolve também n (linhas) e em (última mudança) para a função juntar com o que já tem na memória.
create or replace function painel_tabelas_desde(p_escritorio uuid, p_tabelas text[], p_desde jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare t text; cols text; nomes json; linhas json; maxn integer; n bigint; em timestamptz; d timestamptz; partes text[] := '{}';
begin
  foreach t in array coalesce(p_tabelas, '{}'::text[]) loop
    if t !~ '^[a-z_]+$' or t like 'painel\_%' then raise exception 'tabela inválida: %', t; end if;
    select c.cols, c.nomes into cols, nomes from painel_cols_(t, array['escritorio_id', '_em']) c;
    if cols is null then raise exception 'tabela % não existe', t; end if;
    d := nullif(coalesce(p_desde, '{}'::jsonb) ->> t, '')::timestamptz;
    if d is null then partes := partes || (to_json(t)::text || ':' || painel_foto_(t, p_escritorio, 's', cols, nomes)); continue; end if; -- 8.102.1
    execute format('select count(*), coalesce(max(_n), 1), max(_em) from public.%I where escritorio_id = $1', t) into n, maxn, em using p_escritorio;
    execute format('select coalesce(json_agg(json_build_array(%s) order by _n), ''[]''::json) from public.%I where escritorio_id = $1 and ($2::timestamptz is null or _em >= $2)', cols, t)
      into linhas using p_escritorio, d;
    partes := partes || (to_json(t)::text || ':' || json_build_object('cols', nomes, 'linhas', linhas, 'max_n', maxn, 'n', n,
      'em', to_char(em at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'parcial', d is not null)::text);
  end loop;
  return ('{' || coalesce(array_to_string(partes, ','), '') || '}')::json;
end $$;
revoke all on function painel_tabelas_desde(uuid, text[], jsonb) from public, anon, authenticated;
grant execute on function painel_tabelas_desde(uuid, text[], jsonb) to service_role;
notify pgrst, 'reload schema';
