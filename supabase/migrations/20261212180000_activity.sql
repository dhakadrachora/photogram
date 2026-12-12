begin;
create function public.pg_activity_notice() returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid; actor uuid; target uuid; kind text:=tg_argv[0];
begin
 if kind='follow' then recipient:=new.following_id; actor:=new.follower_id;
 else target:=new.post_id; actor:=new.user_id; select user_id into recipient from public.posts where id=target; end if;
 if actor<>recipient then
 if kind<>'comment' then
 update public.notifications set created_at=now(),is_read=false where user_id=recipient and actor_id=actor and type=kind and post_id is not distinct from target;
 if found then return new; end if;
 end if;
 insert into public.notifications(user_id,actor_id,type,post_id,is_read) values(recipient,actor,kind,target,false);
 end if; return new;
end $$;
revoke all on function public.pg_activity_notice() from public,anon,authenticated;
create trigger activity_follow after insert on public.follows for each row execute function public.pg_activity_notice('follow');
create trigger activity_like after insert on public.likes for each row execute function public.pg_activity_notice('like');
create trigger activity_comment after insert on public.comments for each row execute function public.pg_activity_notice('comment');
revoke insert,update on public.notifications from public,anon,authenticated;
grant update(is_read) on public.notifications to authenticated;
create index if not exists notifications_recency on public.notifications(user_id,created_at desc);
insert into public.notifications(user_id,actor_id,type,post_id,is_read,created_at)
select r,a,k,p,true,d from (select following_id r,follower_id a,'follow' k,null::uuid p,created_at d from public.follows union all select b.user_id,l.user_id,'like',l.post_id,l.created_at from public.likes l join public.posts b on b.id=l.post_id union all select b.user_id,c.user_id,'comment',c.post_id,c.created_at from public.comments c join public.posts b on b.id=c.post_id) s where r<>a and not exists(select from public.notifications n where n.user_id=r and n.actor_id=a and n.type=k and n.post_id is not distinct from p);
commit;
