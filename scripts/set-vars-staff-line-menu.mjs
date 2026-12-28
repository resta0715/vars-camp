/**
 * VARS運営の公式LINEリッチメニューを切り替える。
 *   node scripts/set-vars-staff-line-menu.mjs status
 *   node scripts/set-vars-staff-line-menu.mjs viewer
 *   node scripts/set-vars-staff-line-menu.mjs restore
 *   node scripts/set-vars-staff-line-menu.mjs viewer --only named
 *   node scripts/set-vars-staff-line-menu.mjs restore --only named
 *
 * サイトの role は変えない。viewer は美容師メニュー。
 * restore はメールで特定する運営を権限どおり戻し、表示名セットは講師メニューへ戻す。
 * --only named は下の8人だけ。運営メールの人と staff_viewer_menu は触らない。
 * 表示名は src/lib/line-staff-menu.ts の NAMED_STAFF_DISPLAY_NAMES と同じにする。
 */
import { spawnSync } from "child_process";
import fs from "fs";

const STAFF_EMAILS = [
  "mdit2416@gmail.com",
  "nobuo.2.17.93@gmail.com",
  "var-s.no.1@comet.ocn.ne.jp",
];
const NAMED_STAFF_DISPLAY_NAMES = [
  "takashi hachiya",
  "大塚 保貴",
  "細田幸来",
  "野口博康",
  "高橋一浩",
  "湯澤宏紀",
  "Hideo Mizusawa",
  "Mizu",
];
const NAMED_STAFF_DENY = [
  "Sakaguchi.",
  "Yoshie Tobiyama",
  "大場祐介",
  "みず",
];
const NAMED_STAFF_PROTECT = [
  "上田 友也",
  "うべ",
  "山野井 信夫",
  "山野井優成",
  "みず",
];
const NAMED_STAFF_IDS_KEY = "named_staff_line_user_ids";
const SETTING_KEY = "staff_viewer_menu";
const mode = process.argv[2] || "status";
const onlyNamed =
  process.argv.includes("--only") &&
  process.argv[process.argv.indexOf("--only") + 1] === "named";
if (!["status", "viewer", "restore"].includes(mode) || (process.argv.includes("--only") && !onlyNamed)) {
  console.error("usage: status | viewer | restore [--only named]");
  process.exit(1);
}

function loadEnvFile(path) {
  if (!fs.existsSync(path)) return;
  const text = fs.readFileSync(path, "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index < 0) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

function rtfTokens(path) {
  const raw = fs.readFileSync(path, "utf8");
  const text = raw
    .replace(/\\par/g, "\n")
    .replace(/\\'[0-9a-fA-F]{2}/g, "")
    .replace(/\\[a-zA-Z]+-?\d* ?/g, "")
    .replace(/[{}\\]/g, "");
  return [...new Set(text.match(/[A-Za-z0-9+/_=-]{150,}/g) || [])];
}

async function lineGet(token, path) {
  const response = await fetch("https://api.line.me" + path, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await response.text();
  let json = null;
  try {
    json = body ? JSON.parse(body) : null;
  } catch {
    json = null;
  }
  return { ok: response.ok, status: response.status, json, body };
}

async function viewerToken() {
  const fromEnv = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
  const candidates = fromEnv ? [fromEnv] : rtfTokens("v_key.rtf");
  for (const token of candidates) {
    const info = await lineGet(token, "/v2/bot/info");
    if (info.ok && info.json?.displayName === "V-アカデミー") return token;
  }
  throw new Error("V-アカデミーのチャネルトークンが見つかりません");
}

function redact(text) {
  return String(text || "")
    .replace(/U[0-9a-f]{20,}/gi, "[line-user]")
    .slice(0, 180);
}

async function anonCredentials() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (url && key) return { url, key };
  const html = await fetch("https://vars-camp.vercel.app/auth/login").then((res) => res.text());
  const srcs = [...html.matchAll(/(?:src|href)="([^"]+_next\/static\/[^"]+)"/g)].map((match) => match[1]);
  let bundle = "";
  for (const src of srcs) {
    const asset = src.startsWith("/") ? `https://vars-camp.vercel.app${src}` : src;
    bundle += await fetch(asset).then((res) => res.text());
  }
  const found = bundle.match(/createBrowserClient\)\("(https:\/\/[^"]+\.supabase\.co)","(eyJ[^"]+)"/);
  if (!found) return null;
  return { url: found[1], key: found[2] };
}

async function restGet(creds, path) {
  const response = await fetch(`${creds.url}/rest/v1/${path}`, {
    headers: {
      apikey: creds.key,
      Authorization: `Bearer ${creds.key}`,
      Accept: "application/json",
    },
  });
  const body = await response.text();
  if (!response.ok) throw new Error(redact(body || `Supabase ${response.status}`));
  return body ? JSON.parse(body) : [];
}

async function restUpsert(creds, table, row, onConflict) {
  const response = await fetch(`${creds.url}/rest/v1/${table}?on_conflict=${onConflict}`, {
    method: "POST",
    headers: {
      apikey: creds.key,
      Authorization: `Bearer ${creds.key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify(row),
  });
  if (!response.ok) throw new Error(redact((await response.text()) || `Supabase ${response.status}`));
}

async function publicProfiles() {
  const creds = await anonCredentials();
  if (!creds) return { creds: null, profiles: [] };
  const profiles = await restGet(
    creds,
    "profiles?select=id,full_name,line_display_name,role,email,line_user_id"
  );
  return { creds, profiles };
}

function isStaff(row) {
  if (row.role === "admin") return true;
  const email = (row.email || "").trim().toLowerCase();
  return STAFF_EMAILS.includes(email);
}

function label(row) {
  return row.line_display_name?.trim() || row.full_name?.trim() || "名前未設定";
}

function assertNameLists() {
  const named = new Set(NAMED_STAFF_DISPLAY_NAMES);
  if (named.size !== NAMED_STAFF_DISPLAY_NAMES.length) {
    throw new Error("表示名セットが重複しています");
  }
  for (const name of NAMED_STAFF_DISPLAY_NAMES) {
    if (NAMED_STAFF_DENY.includes(name) || NAMED_STAFF_PROTECT.includes(name)) {
      throw new Error("表示名セットに対象外の名前が入っています");
    }
  }
}

function looseName(name) {
  return name.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

const DB_PY = String.raw`
import json, re, sys
from pathlib import Path
import psycopg2
import psycopg2.extras

def password():
    text = Path(".cursor/rules/project-context.mdc").read_text(encoding="utf-8")
    match = re.search(r"DB パスワード:\s*(\S+)", text)
    if not match:
        raise RuntimeError("db_password_missing")
    return match.group(1)

def db_host(url):
    match = re.search(r"https://([a-z0-9]+)\.supabase\.co", url or "")
    if not match and Path(".env.local").exists():
        env = Path(".env.local").read_text(encoding="utf-8", errors="ignore")
        match = re.search(r"https://([a-z0-9]+)\.supabase\.co", env)
    if not match:
        raise RuntimeError("supabase_host_missing")
    return "db." + match.group(1) + ".supabase.co"

def main():
    req = json.loads(sys.stdin.read() or "{}")
    pw = ""
    conn = None
    try:
        pw = password()
        conn = psycopg2.connect(
            host=db_host(req.get("supabase_url") or ""),
            port=5432,
            user="postgres",
            password=pw,
            dbname="postgres",
            sslmode="require",
            connect_timeout=15,
        )
        cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        op = req.get("op")
        if op == "friend_ids":
            cur.execute("SELECT line_user_id FROM line_followers WHERE status = 'followed'")
            ids = [row["line_user_id"] for row in cur.fetchall() if isinstance(row["line_user_id"], str)]
            print(json.dumps({"ok": True, "ids": ids}))
        elif op == "snapshot_ids":
            ids = req.get("ids") or []
            cur.execute(
                """
                SELECT f.line_user_id, f.display_name, f.audience, f.status,
                       (f.profile_id IS NOT NULL) AS linked,
                       p.role AS site_role,
                       (o.id IS NOT NULL) AS line_on_profile
                FROM line_followers f
                LEFT JOIN profiles p ON p.id = f.profile_id
                LEFT JOIN profiles o ON o.line_user_id = f.line_user_id
                WHERE f.line_user_id = ANY(%s)
                """,
                (ids,),
            )
            by_id = {row["line_user_id"]: row for row in cur.fetchall()}
            ordered = []
            for line_id in ids:
                row = by_id.get(line_id)
                ordered.append(None if not row else {
                    "display_name": row["display_name"],
                    "audience": row["audience"],
                    "status": row["status"],
                    "linked": bool(row["linked"]),
                    "site_role": row["site_role"],
                    "line_on_profile": bool(row["line_on_profile"]),
                })
            print(json.dumps({"ok": True, "rows": ordered}, ensure_ascii=False))
        elif op == "patch_audience":
            ids = req.get("ids") or []
            audience = req.get("audience")
            allow = set(req.get("allow_names") or [])
            if audience not in ("viewer", "instructor"):
                raise RuntimeError("bad_audience")
            if len(ids) > len(allow):
                raise RuntimeError("too_many")
            changed, already, skipped = [], [], []
            for line_id in ids:
                cur.execute(
                    "SELECT display_name, audience FROM line_followers WHERE line_user_id = %s",
                    (line_id,),
                )
                row = cur.fetchone()
                if not row or row["display_name"] not in allow:
                    skipped.append(row["display_name"] if row else None)
                    continue
                if row["audience"] == audience:
                    already.append(row["display_name"])
                    continue
                cur.execute(
                    "UPDATE line_followers SET audience = %s, updated_at = NOW() WHERE line_user_id = %s",
                    (audience, line_id),
                )
                changed.append(row["display_name"])
            conn.commit()
            print(json.dumps({
                "ok": True,
                "changed": changed,
                "already": already,
                "skipped": skipped,
            }, ensure_ascii=False))
        elif op == "load_map":
            cur.execute("SELECT value FROM line_settings WHERE key = %s", (req.get("setting_key"),))
            row = cur.fetchone()
            print(json.dumps({"ok": True, "value": row["value"] if row else None}))
        elif op == "save_map":
            parsed = json.loads(req.get("value") or "{}")
            allow = set(req.get("allow_names") or [])
            if not isinstance(parsed, dict) or len(parsed) > len(allow):
                raise RuntimeError("bad_map")
            for key, val in parsed.items():
                if key not in allow or not isinstance(val, str) or not val.startswith("U"):
                    raise RuntimeError("bad_map_entry")
            cur.execute(
                """
                INSERT INTO line_settings (key, value, updated_at)
                VALUES (%s, %s, NOW())
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
                """,
                (req.get("setting_key"), json.dumps(parsed, ensure_ascii=False)),
            )
            conn.commit()
            print(json.dumps({"ok": True, "count": len(parsed)}))
        else:
            raise RuntimeError("bad_op")
    except Exception as error:
        if conn is not None:
            try:
                conn.rollback()
            except Exception:
                pass
        message = str(error).replace(pw, "[redacted]") if pw else str(error)
        message = re.sub(r"U[0-9a-fA-F]{16,}", "[line-user]", message)
        print(json.dumps({"ok": False, "error": message[:180]}))
    finally:
        if conn is not None:
            conn.close()

main()
`;

function dbCall(payload) {
  const result = spawnSync("python3", ["-c", DB_PY], {
    input: JSON.stringify({
      ...payload,
      supabase_url: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    }),
    encoding: "utf8",
    timeout: 30000,
    maxBuffer: 2 * 1024 * 1024,
  });
  const line = (result.stdout || "").trim().split("\n").filter(Boolean).pop() || "";
  if (!line) throw new Error(redact(result.stderr || "") || "db_failed");
  const json = JSON.parse(line);
  if (!json.ok) throw new Error(redact(json.error || "db_failed"));
  return json;
}

function tryDb(payload) {
  try {
    return { ok: true, data: dbCall(payload) };
  } catch (error) {
    return {
      ok: false,
      error: redact(error instanceof Error ? error.message : "db_failed"),
    };
  }
}

async function lineGetRetry(token, path) {
  let last = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    last = await lineGet(token, path);
    if (last.status !== 429) return last;
    await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
  }
  return last;
}

async function listLineFriendIds(token) {
  try {
    const ids = [];
    let start = "";
    for (let page = 0; page < 20; page += 1) {
      const path = start
        ? `/v2/bot/followers/ids?limit=1000&start=${encodeURIComponent(start)}`
        : "/v2/bot/followers/ids?limit=1000";
      const response = await lineGetRetry(token, path);
      if (!response.ok) throw new Error(redact(response.body || `followers ${response.status}`));
      for (const id of response.json?.userIds || []) {
        if (typeof id === "string" && id.startsWith("U")) ids.push(id);
      }
      start = response.json?.next || "";
      if (!start) break;
    }
    if (ids.length === 0) throw new Error("followers_empty");
    return { ids, source: "line" };
  } catch (error) {
    const fallback = tryDb({ op: "friend_ids" });
    if (!fallback.ok) {
      throw new Error(redact(error instanceof Error ? error.message : "followers_failed"));
    }
    return { ids: fallback.data.ids || [], source: "db" };
  }
}

async function mapPool(items, limit, fn) {
  const out = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      out[index] = await fn(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

async function readMenu(token, byId, lineUserId) {
  const current = await lineGetRetry(
    token,
    `/v2/bot/user/${encodeURIComponent(lineUserId)}/richmenu`
  );
  const menu = current.ok ? byId.get(current.json?.richMenuId) : null;
  return {
    menuId: current.ok ? current.json?.richMenuId || null : null,
    name: menu?.name || null,
    status: current.status,
  };
}

function seesViewerMenu(current, viewerMenu, defaultId) {
  if (current.menuId && current.menuId === viewerMenu.richMenuId) return true;
  return current.status === 404 && defaultId === viewerMenu.richMenuId;
}

function parseStoredMap(value) {
  if (!value) return { byName: {}, ids: [] };
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    return { byName: {}, ids: [] };
  }
  if (Array.isArray(parsed)) {
    return {
      byName: {},
      ids: parsed.filter((id) => typeof id === "string" && id.startsWith("U")),
    };
  }
  if (!parsed || typeof parsed !== "object") return { byName: {}, ids: [] };
  const byName = {};
  for (const name of NAMED_STAFF_DISPLAY_NAMES) {
    const id = parsed[name];
    if (typeof id === "string" && id.startsWith("U")) byName[name] = id;
  }
  return { byName, ids: Object.values(byName) };
}

async function applyNamedStaff({ token, byId, viewerMenu, instructorMenu, defaultId }) {
  assertNameLists();
  const listed = await listLineFriendIds(token);
  const profiles = await mapPool(listed.ids, 6, async (id) => {
    const response = await lineGetRetry(token, `/v2/bot/profile/${encodeURIComponent(id)}`);
    const lineName =
      response.ok && typeof response.json?.displayName === "string"
        ? response.json.displayName
        : null;
    return { id, lineName };
  });
  const groups = new Map();
  for (const person of profiles) {
    if (!person.lineName) continue;
    const list = groups.get(person.lineName) || [];
    list.push(person);
    groups.set(person.lineName, list);
  }

  const nearMisses = [];
  for (const [lineName, hits] of groups) {
    if (
      NAMED_STAFF_DISPLAY_NAMES.includes(lineName) ||
      NAMED_STAFF_DENY.includes(lineName) ||
      NAMED_STAFF_PROTECT.includes(lineName)
    ) {
      continue;
    }
    for (const wanted of NAMED_STAFF_DISPLAY_NAMES) {
      if (looseName(lineName) === looseName(wanted)) {
        nearMisses.push({ kind: "near_miss", line_name: lineName, wanted, count: hits.length });
      }
    }
  }
  for (const row of nearMisses) console.log(JSON.stringify(row));

  const untouchedNames = [...new Set([...NAMED_STAFF_DENY, ...NAMED_STAFF_PROTECT])];
  for (const lineName of untouchedNames) {
    const hits = groups.get(lineName) || [];
    if (hits.length === 0) continue;
    const menu = await readMenu(token, byId, hits[0].id);
    console.log(
      JSON.stringify({
        kind: "untouched",
        line_name: lineName,
        count: hits.length,
        menu: menu.name || (menu.status === 404 ? "default" : `none:${menu.status}`),
      })
    );
  }

  const targetMenu = mode === "restore" ? instructorMenu : viewerMenu;
  if (mode !== "status" && !targetMenu?.richMenuId) {
    throw new Error("切り替え先メニューがありません");
  }

  const chosen = [];
  for (const wanted of NAMED_STAFF_DISPLAY_NAMES) {
    const hits = groups.get(wanted) || [];
    if (hits.length === 0) {
      console.log(JSON.stringify({ wanted, line_name: null, result: "not_found" }));
      continue;
    }
    if (hits.length > 1) {
      console.log(JSON.stringify({ wanted, line_name: wanted, result: "ambiguous", count: hits.length }));
      continue;
    }
    chosen.push({ wanted, id: hits[0].id, lineName: hits[0].lineName });
  }

  if (mode === "restore") {
    const stored = tryDb({ op: "load_map", setting_key: NAMED_STAFF_IDS_KEY });
    const parsed = stored.ok ? parseStoredMap(stored.data.value) : { byName: {}, ids: [] };
    const seen = new Set(chosen.map((person) => person.id));
    for (const [name, id] of Object.entries(parsed.byName)) {
      if (seen.has(id)) continue;
      const response = await lineGetRetry(token, `/v2/bot/profile/${encodeURIComponent(id)}`);
      const lineName =
        response.ok && typeof response.json?.displayName === "string"
          ? response.json.displayName
          : null;
      if (!lineName || NAMED_STAFF_DENY.includes(lineName) || NAMED_STAFF_PROTECT.includes(lineName)) {
        console.log(JSON.stringify({ kind: "restore_skip", stored_name: name, line_name: lineName }));
        continue;
      }
      seen.add(id);
      chosen.push({ wanted: name, id, lineName });
    }
  }

  if (chosen.length > NAMED_STAFF_DISPLAY_NAMES.length) {
    throw new Error("対象が8人を超えたため中止しました");
  }
  for (const person of chosen) {
    if (NAMED_STAFF_DENY.includes(person.lineName) || NAMED_STAFF_PROTECT.includes(person.lineName)) {
      throw new Error("対象外の表示名が混ざったため中止しました");
    }
  }

  const snapshot = chosen.length
    ? tryDb({ op: "snapshot_ids", ids: chosen.map((person) => person.id) })
    : { ok: true, data: { rows: [] } };
  const dbRows = snapshot.ok ? snapshot.data.rows || [] : [];

  const verifiedIds = [];
  for (let index = 0; index < chosen.length; index += 1) {
    const person = chosen[index];
    const before = await readMenu(token, byId, person.id);
    const dbRow = dbRows[index] || null;
    const already =
      mode === "restore"
        ? Boolean(before.menuId && instructorMenu && before.menuId === instructorMenu.richMenuId)
        : seesViewerMenu(before, viewerMenu, defaultId);
    if (mode === "status" || already) {
      console.log(
        JSON.stringify({
          wanted: person.wanted,
          line_name: person.lineName,
          result:
          mode === "status"
            ? already
              ? "already_viewer"
              : "will_switch"
            : mode === "restore"
              ? "already_instructor"
              : "already_viewer",
          menu: before.name || (before.status === 404 ? "default" : `none:${before.status}`),
          db_name: dbRow?.display_name ?? null,
          db_audience: dbRow?.audience ?? null,
          site_role: dbRow?.site_role ?? null,
          linked: dbRow ? Boolean(dbRow.linked || dbRow.line_on_profile) : null,
        })
      );
      if (mode !== "status" && already && mode === "viewer") verifiedIds.push(person.id);
      if (mode !== "status" && already && mode === "restore") verifiedIds.push(person.id);
      continue;
    }
    const linked = await fetch(
      `https://api.line.me/v2/bot/user/${encodeURIComponent(person.id)}/richmenu/${encodeURIComponent(targetMenu.richMenuId)}`,
      { method: "POST", headers: { Authorization: `Bearer ${token}` } }
    );
    const body = await linked.text();
    const after = await readMenu(token, byId, person.id);
    const ok = linked.ok && after.menuId === targetMenu.richMenuId;
    if (ok) verifiedIds.push(person.id);
    console.log(
      JSON.stringify({
        wanted: person.wanted,
        line_name: person.lineName,
        result: ok ? "switched" : "failed",
        menu_before: before.name || (before.status === 404 ? "default" : `none:${before.status}`),
        menu_after: after.name || null,
        error: ok ? undefined : redact(body || `LINE ${linked.status}`),
        db_name: dbRow?.display_name ?? null,
        db_audience: dbRow?.audience ?? null,
        site_role: dbRow?.site_role ?? null,
        linked: dbRow ? Boolean(dbRow.linked || dbRow.line_on_profile) : null,
      })
    );
  }

  if (mode === "status") {
    console.log(JSON.stringify({ scope: "named", friends: listed.ids.length, source: listed.source, db: snapshot.ok ? "readable" : "unavailable" }));
    return;
  }

  let audience = null;
  if (verifiedIds.length) {
    audience = tryDb({
      op: "patch_audience",
      ids: verifiedIds,
      audience: mode === "viewer" ? "viewer" : "instructor",
      allow_names: NAMED_STAFF_DISPLAY_NAMES,
    });
  }
  const previous = tryDb({ op: "load_map", setting_key: NAMED_STAFF_IDS_KEY });
  const map = {
    ...(previous.ok ? parseStoredMap(previous.data.value).byName : {}),
  };
  for (const person of chosen) {
    if (person.lineName === person.wanted) map[person.wanted] = person.id;
  }
  const saved = tryDb({
    op: "save_map",
    setting_key: NAMED_STAFF_IDS_KEY,
    value: JSON.stringify(map),
    allow_names: NAMED_STAFF_DISPLAY_NAMES,
  });
  console.log(
    JSON.stringify({
      scope: "named",
      audience_updated: audience?.ok ? audience.data.changed || [] : [],
      audience_already: audience?.ok ? audience.data.already || [] : [],
      audience_skipped: audience?.ok ? audience.data.skipped || [] : [],
      audience_error: audience && !audience.ok ? audience.error : snapshot.ok ? null : snapshot.error,
      restore_ids_saved: saved.ok ? saved.data.count : 0,
      restore_ids_error: saved.ok ? null : saved.error,
    })
  );
}

async function main() {
  loadEnvFile(".env.local");
  const token = await viewerToken();
  const menus = await lineGet(token, "/v2/bot/richmenu/list");
  if (!menus.ok) throw new Error(redact(menus.body || `LINE ${menus.status}`));
  const richmenus = menus.json?.richmenus || [];
  const byId = new Map(richmenus.map((menu) => [menu.richMenuId, menu]));
  const defaults = await lineGet(token, "/v2/bot/user/all/richmenu");
  const defaultId = defaults.json?.richMenuId || "";
  const defaultMenu = byId.get(defaultId);
  if (!defaultMenu || !String(defaultMenu.name || "").includes("メイン")) {
    throw new Error("美容師メニュー（デフォルト）が特定できません");
  }
  const viewerMenu =
    richmenus.find((menu) => menu.name === "Vアカデミー メインメニュー") || defaultMenu;
  const instructorByName =
    richmenus.find((menu) => menu.name === "Vアカデミー 講師メニュー") ||
    richmenus.find(
      (menu) => String(menu.name || "").includes("講師") && menu.richMenuId !== viewerMenu.richMenuId
    ) ||
    null;
  if (onlyNamed) {
    if (mode === "restore" && !instructorByName) {
      throw new Error("戻し先の講師メニューが特定できません");
    }
    console.log(
      JSON.stringify({
        scope: "named",
        viewer_menu: viewerMenu.name,
        instructor_menu: instructorByName?.name || null,
      })
    );
    await applyNamedStaff({
      token,
      byId,
      viewerMenu,
      instructorMenu: instructorByName,
      defaultId,
    });
    return;
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const db = url && serviceKey ? { url, key: serviceKey } : null;
  const loaded = db
    ? { creds: db, profiles: await restGet(db, "profiles?select=id,full_name,line_display_name,role,email,line_user_id") }
    : await publicProfiles();
  const profiles = loaded.profiles;
  const staff = profiles.filter(isStaff);

  let followers = [];
  if (db && staff.length) {
    const ids = staff.map((row) => row.id).join(",");
    followers = await restGet(
      db,
      `line_followers?select=line_user_id,display_name,profile_id&profile_id=in.(${ids})`
    );
  }

  const people = staff.map((row) => {
    const ids = new Set();
    if (typeof row.line_user_id === "string" && row.line_user_id.startsWith("U")) {
      ids.add(row.line_user_id);
    }
    for (const follower of followers) {
      if (follower.profile_id === row.id && String(follower.line_user_id || "").startsWith("U")) {
        ids.add(follower.line_user_id);
      }
    }
    return { name: label(row), role: row.role, ids: [...ids] };
  });

  let instructorMenu = null;
  if (mode === "restore") {
    for (const row of profiles) {
      if (isStaff(row) || row.role !== "instructor") continue;
      if (typeof row.line_user_id !== "string" || !row.line_user_id.startsWith("U")) continue;
      const current = await lineGet(
        token,
        `/v2/bot/user/${encodeURIComponent(row.line_user_id)}/richmenu`
      );
      const menu = current.ok ? byId.get(current.json?.richMenuId) : null;
      if (menu && String(menu.name || "").includes("講師")) {
        instructorMenu = menu;
        break;
      }
    }
    if (!instructorMenu) instructorMenu = instructorByName;
    if (!instructorMenu) throw new Error("戻し先の講師メニューが特定できません");
  }

  console.log("default_menu", defaultMenu.name);
  console.log("db", db ? "service" : "read-only");

  for (const person of people) {
    if (person.ids.length === 0) {
      console.log(JSON.stringify({ name: person.name, role: person.role, linked: false }));
      continue;
    }
    for (const lineUserId of person.ids) {
      const current = await lineGet(token, `/v2/bot/user/${encodeURIComponent(lineUserId)}/richmenu`);
      const menu = current.ok ? byId.get(current.json?.richMenuId) : null;
      const profile = await lineGet(token, `/v2/bot/profile/${encodeURIComponent(lineUserId)}`);
      console.log(
        JSON.stringify({
          name: person.name,
          line_name: profile.json?.displayName || null,
          role: person.role,
          menu: menu?.name || (current.ok ? "unknown" : `none:${current.status}`),
        })
      );
      if (mode === "status") continue;
      const target = mode === "viewer" ? defaultMenu : instructorMenu;
      if (!target?.richMenuId) throw new Error("切り替え先メニューがありません");
      const linked = await fetch(
        `https://api.line.me/v2/bot/user/${encodeURIComponent(lineUserId)}/richmenu/${encodeURIComponent(target.richMenuId)}`,
        { method: "POST", headers: { Authorization: `Bearer ${token}` } }
      );
      const body = await linked.text();
      const after = await lineGet(token, `/v2/bot/user/${encodeURIComponent(lineUserId)}/richmenu`);
      const afterMenu = after.ok ? byId.get(after.json?.richMenuId) : null;
      console.log(
        JSON.stringify({
          name: person.name,
          ok: linked.ok,
          error: linked.ok ? undefined : redact(body),
          menu: afterMenu?.name || null,
        })
      );
      if (db && linked.ok) {
        const audience =
          mode === "viewer" || person.role === "subscriber" || person.role === "free"
            ? "viewer"
            : "instructor";
        const updated = await fetch(
          `${db.url}/rest/v1/line_followers?line_user_id=eq.${encodeURIComponent(lineUserId)}`,
          {
            method: "PATCH",
            headers: {
              apikey: db.key,
              Authorization: `Bearer ${db.key}`,
              "Content-Type": "application/json",
              Prefer: "return=minimal",
            },
            body: JSON.stringify({ audience, updated_at: new Date().toISOString() }),
          }
        );
        if (!updated.ok) console.log("audience_error", redact(await updated.text()));
      }
    }
  }

  await applyNamedStaff({
    token,
    byId,
    viewerMenu,
    instructorMenu: instructorMenu || instructorByName,
    defaultId,
  });

  if (mode !== "status" && db && !onlyNamed) {
    await restUpsert(
      db,
      "line_settings",
      {
        key: SETTING_KEY,
        value: mode === "viewer" ? "1" : "0",
        updated_at: new Date().toISOString(),
      },
      "key"
    );
    console.log("setting", mode === "viewer" ? "viewer" : "restore");
  }
}

main().catch((error) => {
  console.error(redact(error instanceof Error ? error.message : "failed"));
  process.exit(1);
});
