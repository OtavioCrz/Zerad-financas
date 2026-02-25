create table if not exists users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists subscriptions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  plan text not null default 'starter',
  status text not null default 'active',
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists entries (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  description text not null,
  amount numeric(14, 2) not null check (amount > 0),
  category text not null check (
    category in (
      'receita_bruta',
      'impostos',
      'custo_variavel',
      'despesas_administrativas',
      'aluguel',
      'mao_de_obra',
      'outras_despesas'
    )
  ),
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  token_hash text not null unique,
  user_agent text,
  ip_address text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_entries_user_created_at
  on entries (user_id, created_at desc);

create index if not exists idx_sessions_user_active
  on sessions (user_id, expires_at)
  where revoked_at is null;
