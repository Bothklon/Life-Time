// A small stand-in for the online save server. No real network.
export function makeServer() {
  const srv = { users: new Map(), rows: new Map(), tokens: new Map(), log: [], down: false, dropAnswer: false, reject: false, n: 0, now: () => 0 };
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });
  const login = (user) => {
    srv.n += 1;
    srv.tokens.set(`a${srv.n}`, user.id);
    user.refresh = `r${srv.n}`;
    return { access_token: `a${srv.n}`, refresh_token: user.refresh, expires_in: 3600, user: { id: user.id, email: user.email } };
  };
  srv.fetch = async (url, init) => {
    const u = new URL(url);
    srv.log.push({ method: init.method, path: u.pathname + u.search, body: init.body, keepalive: init.keepalive });
    if (srv.down) throw new TypeError('Failed to fetch');
    const body = init.body ? JSON.parse(init.body) : null;
    if (u.pathname === '/auth/v1/signup') {
      if (srv.users.has(body.email)) return reply(422, { error_code: 'user_already_exists', msg: 'User already registered' });
      const user = { id: `u${srv.users.size + 1}`, email: body.email, password: body.password };
      srv.users.set(body.email, user);
      return reply(200, login(user));
    }
    if (u.pathname === '/auth/v1/token') {
      const user = [...srv.users.values()].find((x) => (body.refresh_token ? x.refresh === body.refresh_token : x.email === body.email && x.password === body.password));
      return user ? reply(200, login(user)) : reply(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    if (u.pathname === '/auth/v1/logout') return reply(204);
    const uid = srv.tokens.get((init.headers.Authorization || '').replace('Bearer ', ''));
    if (!uid) return reply(401, { message: 'JWT expired' });
    if (srv.reject && init.method !== 'GET') return reply(400, { code: '23514', message: 'violates check constraint' });
    const row = srv.rows.get(uid);
    const stamp = () => { srv.n += 1; return `2026-12-24T10:00:00.${String(srv.n).padStart(6, '0')}+00:00`; };
    if (init.method === 'GET') return reply(200, row ? [row] : []);
    if (init.method === 'DELETE') { srv.rows.delete(uid); return reply(204); }
    if (init.method === 'POST' && row) return reply(409, { code: '23505', message: 'duplicate key' });
    if (init.method === 'PATCH' && (!row || u.searchParams.get('updated_at') !== `eq.${row.updated_at}`)) return reply(200, []);
    const next = { ...(row || {}), ...body, updated_at: stamp() };
    srv.rows.set(uid, next);
    if (srv.dropAnswer) throw new TypeError('Failed to fetch');
    return reply(init.method === 'POST' ? 201 : 200, [{ updated_at: next.updated_at }]);
  };
  return srv;
}
