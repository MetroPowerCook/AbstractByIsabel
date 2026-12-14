-- After Isabel creates her login (Supabase → Authentication → Users → Add user),
-- run this in the SQL Editor with her email to give her admin access.

insert into public.admins (user_id)
select id from auth.users where email = 'isabel@yourdomain.com'
on conflict do nothing;
