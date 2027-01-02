-- 내사바 사진 하트(dog_likes)에 누른 사람 닉네임 칸 추가 (2027-01-02)
-- Supabase SQL Editor에서 한 번 실행하세요.
-- 로그인 안 한 손님·예전 하트는 nickname 이 비어 있어 화면에서 '손님'으로 보입니다.
begin;

alter table public.dog_likes add column if not exists nickname text;

comment on column public.dog_likes.nickname is '하트를 누른 로그인 회원 닉네임 (손님·예전 하트는 null)';

grant select, insert, delete on table public.dog_likes to anon, authenticated;

commit;
