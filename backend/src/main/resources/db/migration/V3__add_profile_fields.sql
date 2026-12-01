alter table public.users
    add column username varchar(30),
    add column person_name varchar(100),
    add column birth_date date,
    add constraint users_username_unique unique (username),
    add constraint users_username_format check (username ~ '^[a-z0-9_]{3,30}$');
