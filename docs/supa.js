/* HIS 출석부 · 독립 앱 연결부
 * 앱 본체는 claude.ai 아티팩트와 같은 코드를 쓰고, window.claude.use()가
 * 돌려주던 db / assets / downloads / user 를 Supabase로 대신 제공한다. */
(function () {
  "use strict";
  const CFG = window.HIS_CONFIG || {};
  const sb = supabase.createClient(CFG.url, CFG.key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "his.auth" }
  });
  const BUCKET = "files";
  window.__blobUrl = id => sb.storage.from(BUCKET).getPublicUrl(id).data.publicUrl;

  /* ---------- 로그인 ---------- */
  let account = "";
  window.__hisAccount = () => account === CFG.teamEmail ? "팀 공용 계정" : account;
  window.__hisLogout = async () => { try { await sb.auth.signOut() } catch (e) {} location.reload() };
  const authed = new Promise(resolve => {
    const done = s => { account = (s && s.user && s.user.email) || ""; resolve(s) };
    const css = `
#loginOv{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--bg,#FAF7EE);font-family:"IBM Plex Sans KR",system-ui,sans-serif}
#loginOv form{width:100%;max-width:360px;background:var(--surface,#fff);border:1px solid var(--line,#E5E0D6);border-radius:16px;padding:24px;display:grid;gap:12px;color:var(--ink,#211D18)}
#loginOv h1{margin:0 0 4px;font-size:20px}
#loginOv p{margin:0;color:var(--muted,#7A7266);font-size:14px}
#loginOv input{font:inherit;font-size:16px;padding:12px;border:1px solid var(--line,#E5E0D6);border-radius:10px;background:var(--surface2,#F3EFE2);color:inherit}
#loginOv button{font:inherit;font-size:16px;font-weight:600;padding:12px;border:0;border-radius:10px;background:var(--accent,#4A8A16);color:var(--accent-ink,#fff)}
#loginOv button:disabled{opacity:.6}
#loginOv .err{color:#C0392B;min-height:1.2em}`;
    function show(msg) {
      let ov = document.getElementById("loginOv");
      if (!ov) {
        const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
        ov = document.createElement("div"); ov.id = "loginOv";
        ov.innerHTML = `<form autocomplete="on">
          <h1>HIS 출석부</h1><p>팀 비밀번호를 입력해 주세요. 이 기기에서는 처음 한 번만 넣으면 됩니다.</p>
          <input type="text" name="username" autocomplete="username" value="${CFG.teamEmail}" hidden>
          <input type="password" name="password" autocomplete="current-password" placeholder="팀 비밀번호" required autofocus>
          <p class="err" role="alert"></p>
          <button type="submit">로그인</button></form>`;
        document.body.appendChild(ov);
        const f = ov.querySelector("form");
        f.addEventListener("submit", async e => {
          e.preventDefault();
          const b = f.querySelector("button"), er = f.querySelector(".err");
          b.disabled = true; er.textContent = "";
          const { data, error } = await sb.auth.signInWithPassword({ email: CFG.teamEmail, password: f.password.value });
          if (error) { b.disabled = false; er.textContent = /invalid/i.test(error.message) ? "비밀번호가 맞지 않습니다." : "로그인하지 못했습니다. 연결을 확인해 주세요."; return }
          if (!(await member())) { await sb.auth.signOut(); b.disabled = false; er.textContent = "팀 계정 설정이 아직 끝나지 않았습니다. 팀장에게 알려 주세요."; return }
          ov.remove(); done(data.session);
        });
      }
      if (msg) ov.querySelector(".err").textContent = msg;
    }
    async function member() { const { data, error } = await sb.rpc("is_member"); return !error && data === true }
    sb.auth.getSession().then(async ({ data }) => {
      const s = data && data.session;
      if (s && await member()) done(s); else { if (s) await sb.auth.signOut(); show() }
    });
    sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT" && account) location.reload() });
  });

  /* ---------- db: claude db와 같은 모양 ---------- */
  const cache = new Map(), docL = new Map(), colL = new Map();
  let loaded = false;
  const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
  const colOf = p => p.split("/")[0];
  const isObj = v => v && typeof v === "object" && !Array.isArray(v);
  const merge = (a, b) => { const r = { ...a }; for (const k in b) r[k] = isObj(r[k]) && isObj(b[k]) ? merge(r[k], b[k]) : b[k]; return r };
  const err = e => { const c = e && (e.code || e.status); return { code: c === "42501" || c === 401 || c === 403 ? "denied" : "unavailable", message: e && e.message } };
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => "0123456789abcdefghijklmnopqrstuvwxyz"[b % 36]).join("");

  const snapDoc = p => ({ exists: cache.has(p), id: p.split("/").pop(), data: () => clone(cache.get(p)), metadata: { fromCache: !loaded } });
  const snapCol = c => ({
    docs: [...cache.keys()].filter(p => p.startsWith(c + "/") && p.split("/").length === 2).sort().map(snapDoc),
    metadata: { fromCache: !loaded }
  });
  function emit(p) {
    (docL.get(p) || []).forEach(f => f(snapDoc(p)));
    (colL.get(colOf(p)) || []).forEach(f => f(snapCol(colOf(p))));
  }
  function emitAll() {
    docL.forEach((fs, p) => fs.forEach(f => f(snapDoc(p))));
    colL.forEach((fs, c) => fs.forEach(f => f(snapCol(c))));
  }
  async function loadAll() {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from("docs").select("path,data").order("path").range(from, from + 999);
      if (error) throw err(error);
      rows.push(...data); if (data.length < 1000) break;
    }
    cache.clear(); rows.forEach(r => cache.set(r.path, r.data));
    loaded = true; emitAll();
  }
  function listen(map, key, fn) {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(fn);
    if (loaded) setTimeout(() => map.get(key) && map.get(key).has(fn) && fn(map === docL ? snapDoc(key) : snapCol(key)), 0);
    return () => { const s = map.get(key); if (s) s.delete(fn) };
  }
  function doc(p) {
    return {
      id: p.split("/").pop(),
      get: async () => { if (!loaded) await ready; return snapDoc(p) },
      set: async d => {
        cache.set(p, clone(d)); emit(p);
        const { error } = await sb.from("docs").upsert({ path: p, col: colOf(p), data: d, updated_at: new Date().toISOString() });
        if (error) throw err(error);
      },
      update: async patch => {
        const { data, error } = await sb.rpc("doc_update", { p_path: p, p_patch: patch });
        if (error) throw err(error);
        if (data !== true) throw { code: "invalid_argument" };
        cache.set(p, merge(cache.get(p) || {}, clone(patch))); emit(p);
      },
      delete: async () => {
        cache.delete(p); emit(p);
        const { error } = await sb.from("docs").delete().eq("path", p);
        if (error) throw err(error);
      },
      onSnapshot: (fn) => listen(docL, p, fn)
    };
  }
  const collection = c => ({ doc: id => doc(c + "/" + (id || rid())), onSnapshot: fn => listen(colL, c, fn) });
  const ready = authed.then(async () => {
    await loadAll();
    const { data: { session } } = await sb.auth.getSession();
    try { if (session) sb.realtime.setAuth(session.access_token) } catch (e) {}
    sb.auth.onAuthStateChange((ev, s) => { try { if (s && ev === "TOKEN_REFRESHED") sb.realtime.setAuth(s.access_token) } catch (e) {} });
    sb.channel("docs").on("postgres_changes", { event: "*", schema: "public", table: "docs" }, ev => {
      if (ev.eventType === "DELETE") { if (ev.old && ev.old.path) { cache.delete(ev.old.path); emit(ev.old.path) } }
      else if (ev.new && ev.new.path) { cache.set(ev.new.path, ev.new.data); emit(ev.new.path) }
    }).subscribe(st => {
      // 구독이 실제로 걸리기까지 1~2초 사이에 바뀐 내용을 놓치지 않도록 한 번 더 받는다 (재연결 때도)
      if (st === "SUBSCRIBED") setTimeout(() => loadAll().catch(() => {}), 2000);
    });
    // 폰에서 앱을 다시 열면 그사이 바뀐 내용을 다시 받는다
    let hidAt = 0;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) hidAt = Date.now();
      else if (Date.now() - hidAt > 15000) loadAll().catch(() => {});
    });
  });

  /* ---------- assets ---------- */
  const assets = {
    upload: async (blob, o) => {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
      const type = (o && o.type) || blob.type || "application/octet-stream";
      const { error } = await sb.storage.from(BUCKET).upload(id, blob, { contentType: type, cacheControl: "31536000", upsert: false });
      if (error) throw err(error);
      return { id, url: window.__blobUrl(id), sizeBytes: blob.size, contentType: type };
    },
    delete: async id => { const { error } = await sb.storage.from(BUCKET).remove([id]); if (error) throw err(error) }
  };

  /* ---------- downloads ---------- */
  const downloads = {
    save: async ({ filename, data }) => {
      const type = /\.csv$/i.test(filename) ? "text/csv;charset=utf-8" : "application/octet-stream";
      const blob = data instanceof Blob ? data : new Blob([data], { type });
      const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
      if (standalone && navigator.canShare) {
        const file = new File([blob], filename, { type: blob.type });
        if (navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file] }); return } catch (e) { if (e && e.name === "AbortError") throw { code: "declined" } }
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
  };

  const api = {
    db: { doc, collection },
    assets, downloads,
    user: { can: async () => true },
    sample: null
  };
  window.claude = {
    use: async name => {
      if (!(name in api)) return null;
      await authed;
      if (name === "db") await ready;
      return api[name];
    }
  };
})();
