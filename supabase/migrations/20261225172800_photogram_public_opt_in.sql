-- Completely additive: no backfill, no publication, no access change to existing member tables.
begin;
create schema photogram_public_share_private;
revoke all on schema photogram_public_share_private from public,anon,authenticated;
grant usage on schema photogram_public_share_private to anon,authenticated;
create table photogram_public_share_private.creators(
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  slug text not null unique check(slug ~ '^[0-9a-f]{32}$'),
  alias text not null check(char_length(alias) between 3 and 32),
  creative_note text not null check(char_length(creative_note) between 80 and 300),
  consent_at timestamptz not null default now(),
  consent_version smallint not null default 1 check(consent_version=1)
);
create table photogram_public_share_private.results(
  battle_id uuid primary key references photogram_battle_private.battles(id) on delete cascade,
  slug text not null unique check(slug ~ '^[0-9a-f]{32}$'),
  left_score bigint not null check(left_score>=0),
  right_score bigint not null check(right_score>=0),
  settled_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table photogram_public_share_private.approvals(
  battle_id uuid references photogram_public_share_private.results(battle_id) on delete cascade,
  participant_id uuid references public.profiles(id) on delete cascade,
  consent_at timestamptz not null default now(),
  consent_version smallint not null default 1 check(consent_version=1),
  primary key(battle_id,participant_id)
);
alter table photogram_public_share_private.creators enable row level security;
alter table photogram_public_share_private.results enable row level security;
alter table photogram_public_share_private.approvals enable row level security;
revoke all on all tables in schema photogram_public_share_private from public,anon,authenticated;

create function photogram_public_share_private.creator_set(p_alias text,p_note text,p_publish boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); name text:=btrim(p_alias); note text:=btrim(p_note); token text;
begin
 if me is null or not exists(select 1 from public.profiles where id=me) then raise exception 'Sign in first';end if;
 if p_publish is false then
  delete from photogram_public_share_private.creators where owner_id=me;return null;
 end if;
 if p_publish is distinct from true or name is null or note is null
    or name !~ '^[A-Za-z0-9][A-Za-z0-9._ -]{2,31}$'
    or name ~* '(^|[ ._-])(admin|official|photogram|support|security|moderator|root|system)([ ._-]|$)'
    or char_length(note) not between 80 and 300
    or note ~ '[[:cntrl:]<>@]'
    or note ~* '(https?://|www[.]|[0-9]{7,})' then
  raise exception 'Choose a safe public alias and 80–300 character original creative note, without contact details or links';
 end if;
 -- Each new explicit publication gets a different opaque public slug.
 token:=replace(gen_random_uuid()::text,'-','');
 insert into photogram_public_share_private.creators(owner_id,slug,alias,creative_note)
 values(me,token,name,note) on conflict(owner_id) do update
 set slug=excluded.slug,alias=excluded.alias,creative_note=excluded.creative_note,consent_at=now();
 return jsonb_build_object('slug',token,'alias',name,'note',note);
end $$;
create function photogram_public_share_private.creator_mine()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('slug',c.slug,'alias',c.alias,'note',c.creative_note)
 from photogram_public_share_private.creators c where c.owner_id=(select auth.uid())
$$;
create function photogram_public_share_private.creator_get(p_slug text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('alias',c.alias,'note',c.creative_note) from photogram_public_share_private.creators c
 where p_slug ~ '^[0-9a-f]{32}$' and c.slug=p_slug
$$;

-- The snapshot contains ONLY score totals, no identities or media. A revoked or
-- changed snapshot never reuses a public slug, even if consent is later renewed.
create function photogram_public_share_private.result_current(p_battle uuid)
returns table(left_score bigint,right_score bigint,settled_at timestamptz)
language sql stable set search_path='' as $$
 select count(*) filter(where v.player_id=b.challenger_id),count(*) filter(where v.player_id=b.opponent_id),b.ends_at
 from photogram_battle_private.battles b
 left join photogram_battle_private.votes v on v.battle_id=b.id and v.player_id in (b.challenger_id,b.opponent_id)
   and v.voter_id<>v.player_id and v.cast_at>=b.accepted_at and v.cast_at<=b.ends_at
 where b.id=p_battle and b.rules_version=2 and b.visibility='public' and b.accepted_at is not null
   and b.status in('active','completed') and b.ends_at<=now()
   and photogram_battle_private.are_friends(b.challenger_id,b.opponent_id)
 group by b.id,b.ends_at having count(v.player_id)>0
$$;
create function photogram_public_share_private.result_get(p_slug text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('left',p.left_score,'right',p.right_score,
   'outcome',case when p.left_score=p.right_score then 'draw' when p.left_score>p.right_score then 'left' else 'right' end)
 from photogram_public_share_private.results p
 join photogram_battle_private.battles b on b.id=p.battle_id
 cross join lateral photogram_public_share_private.result_current(b.id) s
 where p_slug ~ '^[0-9a-f]{32}$' and p.slug=p_slug
   and (p.left_score,p.right_score,p.settled_at)=(s.left_score,s.right_score,s.settled_at)
   and exists(select 1 from photogram_public_share_private.approvals a where a.battle_id=b.id and a.participant_id=b.challenger_id)
   and exists(select 1 from photogram_public_share_private.approvals a where a.battle_id=b.id and a.participant_id=b.opponent_id)
$$;
create function photogram_public_share_private.battle_mine(p_battle uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); b photogram_battle_private.battles%rowtype; p photogram_public_share_private.results%rowtype; visible boolean;
begin
 select * into b from photogram_battle_private.battles where id=p_battle;
 if me is null or not found or me not in(b.challenger_id,b.opponent_id) then return null;end if;
 select * into p from photogram_public_share_private.results where battle_id=p_battle;
 if not found then return jsonb_build_object('mine',false,'published',false);end if;
 visible:=photogram_public_share_private.result_get(p.slug) is not null;
 return jsonb_build_object('mine',exists(select 1 from photogram_public_share_private.approvals a where a.battle_id=p_battle and a.participant_id=me),
 'published',visible,'slug',case when visible then p.slug end);
end $$;
create function photogram_public_share_private.battle_set(p_battle uuid,p_publish boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); b photogram_battle_private.battles%rowtype; p photogram_public_share_private.results%rowtype; s record;
begin
 select * into b from photogram_battle_private.battles where id=p_battle for update;
 if me is null or not found or me not in(b.challenger_id,b.opponent_id) then raise exception 'This consent is unavailable';end if;
 if p_publish is false then
  delete from photogram_public_share_private.results where battle_id=p_battle;
  return jsonb_build_object('mine',false,'published',false);
 end if;
 if p_publish is distinct from true then raise exception 'Explicit consent required';end if;
 select * into s from photogram_public_share_private.result_current(b.id);
 if not found then raise exception 'Only a completed eligible public member Battle with votes can be shared';end if;
 select * into p from photogram_public_share_private.results where battle_id=b.id;
 if found and (p.left_score,p.right_score,p.settled_at) is distinct from (s.left_score,s.right_score,s.settled_at) then
  delete from photogram_public_share_private.results where battle_id=b.id;
 end if;
 insert into photogram_public_share_private.results(battle_id,slug,left_score,right_score,settled_at)
 values(b.id,replace(gen_random_uuid()::text,'-',''),s.left_score,s.right_score,s.settled_at)
 on conflict(battle_id) do nothing;
 insert into photogram_public_share_private.approvals(battle_id,participant_id)
 values(b.id,me) on conflict do nothing;
 return photogram_public_share_private.battle_mine(b.id);
end $$;
-- Bounded discovery consists exclusively of opted-in slugs. No private account
-- identifiers, profile names or member-level battle IDs enter the response.
create function photogram_public_share_private.public_index()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'slug',slug)),'[]'::jsonb)
 from (
  select 'creator'::text as kind,slug,consent_at as added from photogram_public_share_private.creators
  union all
  select 'result',slug,created_at from photogram_public_share_private.results r
  where photogram_public_share_private.result_get(r.slug) is not null
  order by added desc,slug limit 1000
 ) listing
$$;
-- A relationship withdrawal invalidates previous approvals. Restoring a
-- friendship cannot automatically make a previous result public again.
create function photogram_public_share_private.withdraw_pair() returns trigger
language plpgsql security definer set search_path='' as $$
declare a uuid; b uuid;
begin
 if tg_table_name='user_blocks' then a:=new.blocker_id;b:=new.blocked_id;
 else a:=old.follower_id;b:=old.following_id;end if;
 delete from photogram_public_share_private.results r using photogram_battle_private.battles m
 where r.battle_id=m.id and ((m.challenger_id=a and m.opponent_id=b) or (m.challenger_id=b and m.opponent_id=a));
 return null;
end $$;
create trigger pg_public_share_block_withdraw after insert on public.user_blocks for each row execute function photogram_public_share_private.withdraw_pair();
create trigger pg_public_share_unfollow_withdraw after delete on public.follows for each row execute function photogram_public_share_private.withdraw_pair();
revoke all on all functions in schema photogram_public_share_private from public,anon,authenticated;
grant execute on function photogram_public_share_private.creator_get(text),photogram_public_share_private.result_get(text),photogram_public_share_private.public_index() to anon,authenticated;
grant execute on function photogram_public_share_private.creator_set(text,text,boolean),photogram_public_share_private.creator_mine(),photogram_public_share_private.battle_set(uuid,boolean),photogram_public_share_private.battle_mine(uuid) to authenticated;

create function public.photogram_public_creator_get(p_slug text) returns jsonb language sql stable security invoker set search_path='' as $$select photogram_public_share_private.creator_get(p_slug)$$;
create function public.photogram_public_result_get(p_slug text) returns jsonb language sql stable security invoker set search_path='' as $$select photogram_public_share_private.result_get(p_slug)$$;
create function public.photogram_public_share_index() returns jsonb language sql stable security invoker set search_path='' as $$select photogram_public_share_private.public_index()$$;
create function public.photogram_public_creator_set(p_alias text,p_note text,p_publish boolean) returns jsonb language sql volatile security invoker set search_path='' as $$select photogram_public_share_private.creator_set(p_alias,p_note,p_publish)$$;
create function public.photogram_public_creator_mine() returns jsonb language sql stable security invoker set search_path='' as $$select photogram_public_share_private.creator_mine()$$;
create function public.photogram_public_battle_set(p_battle uuid,p_publish boolean) returns jsonb language sql volatile security invoker set search_path='' as $$select photogram_public_share_private.battle_set(p_battle,p_publish)$$;
create function public.photogram_public_battle_mine(p_battle uuid) returns jsonb language sql stable security invoker set search_path='' as $$select photogram_public_share_private.battle_mine(p_battle)$$;
revoke all on function public.photogram_public_creator_get(text),public.photogram_public_result_get(text),public.photogram_public_share_index(),public.photogram_public_creator_set(text,text,boolean),public.photogram_public_creator_mine(),public.photogram_public_battle_set(uuid,boolean),public.photogram_public_battle_mine(uuid) from public,anon,authenticated;
grant execute on function public.photogram_public_creator_get(text),public.photogram_public_result_get(text),public.photogram_public_share_index() to anon,authenticated;
grant execute on function public.photogram_public_creator_set(text,text,boolean),public.photogram_public_creator_mine(),public.photogram_public_battle_set(uuid,boolean),public.photogram_public_battle_mine(uuid) to authenticated;
commit;
