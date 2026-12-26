/* Lucas Amardeil Coaching — application web (élèves + coach)
Vanilla JS, données Supabase (les règles RLS de la base filtrent ce que chacun voit). */
(() => {
'use strict';
const cfg = window.LAC_CONFIG;
const APP_VERSION = '26 décembre · 23 h 50';
const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
const $app = document.getElementById('app');
const $toast = document.getElementById('toast');
/* ---------- utilitaires ---------- */
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
const num = (v) => { if (v == null || v === '') return null; const n = parseFloat(String(v).replace(',', '.').replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : null; };
const fmt = (n, d = 2) => (n == null || n === '' || !Number.isFinite(Number(n))) ? '—' : Number(n).toLocaleString('fr-FR', { maximumFractionDigits: d });
const firstInt = (s) => { const m = String(s || '').match(/\d+/); return m ? m[0] : ''; };
const pad2 = (n) => String(n).padStart(2, '0');
const clock = (sec) => { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`; };
const dateFr = (d, opts) => new Date(d).toLocaleDateString('fr-FR', opts || { day: '2-digit', month: '2-digit' });
const timeFr = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const isoDay = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const store = {
get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } },
del(k) { try { localStorage.removeItem(k); } catch (e) { /* stockage indisponible */ } }
};
let toastTimer;
function toast(msg, bad, cls, ms) {
$toast.textContent = msg; $toast.className = 'toast show' + (bad ? ' bad' : '') + (cls ? ' ' + cls : '');
clearTimeout(toastTimer); toastTimer = setTimeout(() => { $toast.className = 'toast'; }, ms || 2600);
}
async function q(promise, quiet) {
const { data, error } = await promise;
if (error) { console.error(error); if (!quiet) toast('Problème de connexion, réessaie.', true); throw error; }
return data;
}
const PAIN_RX = /(douleur|mal (au|à|a la|aux)|j'ai mal|gene|gêne|blessure|bless|tendin|pincement|craqu)/i;
/* ---------- icônes ---------- */
const ICON = {
euro: 'M18 7a7 7 0 1 0 0 10M4 10h10M4 14h10',
home: 'M3 11l9-7 9 7v9h-6v-6H9v6H3z',
week: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
lift: 'M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12',
prog: 'M3 20h18M6 16l4-5 4 3 6-8',
chat: 'M4 5h16v11H8l-4 4z',
user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
pulse: 'M3 12h4l3-8 4 16 3-8h4',
clip: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12l2.5 2.5L16 9',
group: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6'
};
const svg = (d, size = 20, stroke = 'currentColor', w = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"></path></svg>`;
const CHECK = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"></path></svg>`;
const LOGO = (id) => `<svg width="36" height="36" viewBox="0 0 120 120" role="img" aria-label="Lucas Amardeil Coaching"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3A1C7A"></stop><stop offset="1" stop-color="#1A0B38"></stop></linearGradient></defs><rect width="120" height="120" rx="27" fill="url(#${id})"></rect><g transform="translate(60 60) scale(.72) translate(-60 -60)"><rect x="18" y="57" width="84" height="6" rx="3" fill="#B8A6FF"></rect><rect x="15" y="43" width="8" height="34" rx="4" fill="#F4F2FB"></rect><rect x="26" y="31" width="11" height="58" rx="5.5" fill="#F4F2FB"></rect><rect x="40" y="53" width="4" height="14" rx="2" fill="#F4F2FB"></rect><rect x="76" y="53" width="4" height="14" rx="2" fill="#F4F2FB"></rect><rect x="83" y="31" width="11" height="58" rx="5.5" fill="#F4F2FB"></rect><rect x="97" y="43" width="8" height="34" rx="4" fill="#F4F2FB"></rect></g></svg>`;
const brand = (withGear) => `<div class="brand-row"><div class="brand">${LOGO('lg' + Math.random().toString(36).slice(2, 7))}<span class="brand-txt"><span class="brand-1">LUCAS AMARDEIL</span><span class="brand-2">COACHING</span></span></div>${withGear ? `<button class="icon-btn" data-act="go" data-to="compte" aria-label="Mon compte">${svg(ICON.user, 20)}</button>` : ''}</div>`;
const QUOTES = [
'Chaque kilo soulevé aujourd’hui te rapproche de tes objectifs. Bien joué !',
'La régularité bat le talent. Encore une séance de faite, continue comme ça !',
'Tu viens de prouver que tu es plus fort que tes excuses. Récupère bien.',
'Séance validée. Le progrès se construit une série à la fois.'
];
const SLOTS = [
['face_froid', 'Face', 'À froid'], ['face_pose', 'Face', 'En pose'],
['dos_froid', 'Dos', 'À froid'], ['dos_pose', 'Dos', 'En pose'],
['cote_froid', 'Côté', 'À froid'], ['cote_pose', 'Côté', 'En pose']
];
const CAMERA = 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z';
/* ---------- état ---------- */
const S = {
user: null, role: null, screen: 'accueil', loading: true,
me: null, scale: 'RIR', cur: null, prev: null,
sessions: [],              // séances de la semaine en cours (modèle construit)
prevByName: {},            // nom de séance -> { exNorm: [sets faits semaine passée] }
done: {},                  // planned_session_id -> done_session
sets: {},                  // done_session_id -> [done_sets]
remarks: {},               // done_session_id -> [remarks]
vals: {},                  // clé de série -> { kg, reps, eff }
selSession: null, selEx: 0, run: null, warmOpen: false, busy: {},
records: [], best: [], messages: [], logs: {}, oneRm: [],
rest: null, bilan: null, recovery: false, drafts: {},
photos: [], photoUrls: {}, photoBusy: {}, poseDraft: {}, photoWeek: null, lightbox: null,
coach: { tab: 'activite', act: 'remarques', stu: null, students: [], remarks: [], sessions: [], threads: {}, detail: null, ed: null, me: null, lib: [], tpls: [], qr: [], todo: null, edTab: 'weeks' }
};
/* ---------- authentification ---------- */
sb.auth.onAuthStateChange((event, session) => {
if (event === 'PASSWORD_RECOVERY') { S.recovery = true; S.user = session && session.user; render(); return; }
if (event === 'SIGNED_OUT') { resetState(); render(); }
});
function resetState() {
Object.assign(S, { user: null, role: null, me: null, cur: null, prev: null, sessions: [], done: {}, sets: {}, remarks: {}, vals: {}, run: null, rest: null, bilan: null, screen: 'accueil', records: [], best: [], messages: [], logs: {}, oneRm: [], photos: [], photoUrls: {}, photoBusy: {}, poseDraft: {}, photoWeek: null, lightbox: null, cl: null, clIp: null, bw: null });
stopTicker();
}
async function boot() {
const { data } = await sb.auth.getSession();
S.user = data.session ? data.session.user : null;
if (!S.user) { S.loading = false; render(); return; }
await afterLogin();
}
async function afterLogin() {
S.loading = true; render();
try {
const isCoach = await q(sb.rpc('is_coach'), true).catch(() => false);
S.role = isCoach ? 'coach' : 'student';
if (S.role === 'coach') { S.screen = 'activite'; await loadCoach(); const h = location.hash.slice(1); if (['cmessages', 'eleves'].includes(h)) S.screen = h; if (location.hash) history.replaceState(null, '', location.pathname + location.search); pushCheck(); }
else { S.screen = 'accueil'; await loadStudent(); if (!S.me) await loadClient(); const h = location.hash.slice(1); if (['messages', 'semaine', 'checkin', 'progres'].includes(h)) S.screen = h; if (location.hash) history.replaceState(null, '', location.pathname + location.search); pushCheck(); }
} catch (e) { console.error(e); }
S.loading = false; render();
if (S.role === 'student' && S.run) startTicker();
}
/* ---------- données élève ---------- */
function buildSession(ps, lines) {
const ex = [];
lines.slice().sort((a, b) => (a.position || 0) - (b.position || 0)).forEach((l) => {
const last = ex[ex.length - 1];
if (last && norm(last.name) === norm(l.exercise)) last.lines.push(l);
else ex.push({ name: l.exercise || 'Exercice', lines: [l] });
});
ex.forEach((e, i) => {
e.idx = i;
e.key = ps.id + '#' + i;
e.sets = [];
e.lines.forEach((l) => {
const n = Math.max(1, parseInt(l.sets, 10) || 1);
for (let j = 0; j < n; j++) e.sets.push({ line: l, sn: j + 1, key: l.id + ':' + (j + 1) });
});
const pick = (f) => { const l = e.lines.find((x) => x[f]); return l ? l[f] : null; };
e.rest = pick('rest'); e.variant = pick('variant'); e.tempo = pick('tempo'); e.video = pick('video_url'); e.ramp = pick('ramp');
e.strength = e.lines.some((l) => l.is_strength);
});
let warm = null;
if (ps.warmup) {
try {
const w = typeof ps.warmup === 'string' ? JSON.parse(ps.warmup) : ps.warmup;
const items = Array.isArray(w) ? w : (w.items || []);
if (items.length) warm = { title: (w && w.title) || 'Échauffement', items: items.map((it) => Array.isArray(it) ? { name: it[0], dose: it[1] } : { name: it.name || it.exercise || '', dose: it.dose || it.reps || '' }) };
} catch (e) { warm = null; }
}
return { id: ps.id, name: ps.name || 'Séance', position: ps.position, ex, warm, setsTotal: ex.reduce((a, e) => a + e.sets.length, 0) };
}
async function loadStudent() {
const uid = S.user.id;
S.me = await q(sb.from('students').select('id,nickname,first_name,effort_scale').eq('user_id', uid).maybeSingle());
if (!S.me) return;
await oqFlush(true).catch(() => null);
if (!store.get('lac_onb_' + S.me.id)) S.onb = 0;
sb.rpc('my_athlete_profile').then(({ data }) => { S.myAth = (data && data[0]) || {}; render(); }).catch(() => { S.myAth = null; });
sb.from('bodyweights').select('day,weight').eq('student_id', S.me.id).order('day').then(({ data }) => { S.bw = data || []; render(); }).catch(() => { S.bw = []; });
sb.from('checkins').select('*').eq('student_id', S.me.id).order('week_start', { ascending: false }).limit(20).then(({ data }) => { S.ci = data || []; render(); }).catch(() => { S.ci = []; });
loadMotiv();
loadRecapBgSetting();
sb.rpc('my_ex_muscles').then(({ data }) => { S.exMus = {}; (data || []).forEach((r) => { S.exMus[norm(r.name)] = r.muscles; }); render(); }).catch(() => null);
sb.from('measurements').select('*').eq('student_id', S.me.id).order('month').then(({ data }) => { S.meas = data || []; render(); }).catch(() => { S.meas = []; });
S.scale = S.me.effort_scale === 'RPE' ? 'RPE' : 'RIR';
const progs = await q(sb.from('programs').select('id,week_label,week_order,block_week,cycle_len,coach_message,published_at,starts_on,is_rest').eq('student_id', S.me.id).eq('archived', false).or('status.eq.published,publish_at.lte.' + new Date().toISOString()).order('week_order', { ascending: false }).limit(3));
const todayIso = isoDay(new Date());
const avail = progs.filter((p) => !p.starts_on || p.starts_on <= todayIso); const upcoming = progs.filter((p) => p.starts_on && p.starts_on > todayIso);
S.cur = avail[0] || null; S.prev = avail[1] || null; S.next = upcoming.length ? upcoming[upcoming.length - 1] : null;
if (S.cur && S.cur.is_rest) { const cid = S.cur.id; sb.from('student_week_notes').select('body').eq('program_id', cid).maybeSingle().then(({ data }) => { if (!S.restNote || S.restNote.pid !== cid) { S.restNote = { pid: cid, body: (data && data.body) || '' }; if (!document.activeElement || !document.activeElement.matches('[data-restnote]')) render(); } }).catch(() => null); }
const progIds = [S.cur, S.prev, S.next].filter(Boolean).map((p) => p.id);
const [pss, recs, best, msgs, orm] = await Promise.all([
progIds.length ? q(sb.from('planned_sessions').select('id,name,position,warmup,program_id').in('program_id', progIds).order('position')) : [],
q(sb.from('v_records').select('exercise,best_load,best_reps,best_e1rm,best_date').eq('student_id', S.me.id), true).catch(() => []),
q(sb.from('v_exercise_best').select('week_label,week_order,exercise,best_load_kg,est_1rm_kg').eq('student_id', S.me.id).order('week_order', { ascending: false }).limit(400), true).catch(() => []),
q(sb.from('messages').select('id,author,body,created_at').eq('student_id', S.me.id).order('created_at', { ascending: true }).limit(300), true).catch(() => []),
q(sb.from('one_rm').select('*').eq('student_id', S.me.id).order('tested_on', { ascending: false }), true).catch(() => [])
]);
S.records = recs || []; S.best = best || []; S.messages = msgs || []; S.oneRm = orm || [];
const psIds = pss.map((p) => p.id);
const lines = psIds.length ? await q(sb.from('planned_lines').select('*').in('session_id', psIds)) : [];
const dss = psIds.length ? await q(sb.from('done_sessions').select('id,planned_session_id,performed_at,duration_s,tonnage_kg,final_note').in('planned_session_id', psIds)) : [];
const dsIds = dss.map((d) => d.id);
const [dsets, rems] = await Promise.all([
dsIds.length ? q(sb.from('done_sets').select('id,done_session_id,planned_line_id,exercise,set_number,load_kg,reps,effort,failed,logged_at').in('done_session_id', dsIds)) : [],
dsIds.length ? q(sb.from('remarks').select('id,done_session_id,exercise,body,is_pain,created_at').in('done_session_id', dsIds)) : []
]);
S.done = {}; S.sets = {}; S.remarks = {};
dss.forEach((d) => { S.done[d.planned_session_id] = d; S.sets[d.id] = []; S.remarks[d.id] = []; });
dsets.forEach((x) => (S.sets[x.done_session_id] = S.sets[x.done_session_id] || []).push(x));
rems.forEach((r) => (S.remarks[r.done_session_id] = S.remarks[r.done_session_id] || []).push(r));
const linesBy = {};
lines.forEach((l) => (linesBy[l.session_id] = linesBy[l.session_id] || []).push(l));
const curPs = pss.filter((p) => S.cur && p.program_id === S.cur.id).sort((a, b) => (a.position || 0) - (b.position || 0));
const prevPs = pss.filter((p) => S.prev && p.program_id === S.prev.id);
S.sessions = curPs.map((p) => buildSession(p, linesBy[p.id] || []));
S.nextSessions = S.next ? pss.filter((p) => p.program_id === S.next.id).sort((a, b) => (a.position || 0) - (b.position || 0)).map((p) => buildSession(p, linesBy[p.id] || [])) : [];
S.prevByName = {};
prevPs.forEach((p) => {
const ds = S.done[p.id];
if (!ds) return;
const pos = {}; (linesBy[p.id] || []).forEach((l) => { pos[l.id] = l.position || 0; });
const arr = (S.sets[ds.id] || []).slice().sort((a, b) => ((pos[a.planned_line_id] || 0) - (pos[b.planned_line_id] || 0)) || ((a.set_number || 0) - (b.set_number || 0)));
const byEx = {};
arr.forEach((x) => (byEx[norm(x.exercise)] = byEx[norm(x.exercise)] || []).push(x));
S.prevByName[norm(p.name)] = byEx;
});
S.sessions.forEach(mapDoneSets);
loadLastByEx();
const run = store.get('lac_run');
if (run && S.sessions.some((s) => s.id === run.psId) && S.done[run.psId] && S.done[run.psId].id === run.dsId) { S.run = run; S.selSession = run.psId; S.vals = Object.assign({}, store.get('lac_vals', {}), S.vals); }
else { S.run = null; store.del('lac_run'); }
if (!S.selSession) { const nx = nextSession(); S.selSession = nx ? nx.id : (S.sessions[0] && S.sessions[0].id); }
await loadLogs();
await loadMyPhotos();
}
function mapDoneSets(sess) {
const ds = S.done[sess.id];
sess.ex.forEach((e) => { e.sets = e.sets.filter((s) => !s.extra); e.sets.forEach((s) => { s.doneRow = null; }); });
if (!ds) return;
const rows = (S.sets[ds.id] || []).slice().sort((a, b) => (a.set_number || 0) - (b.set_number || 0) || String(a.logged_at).localeCompare(String(b.logged_at)));
const used = new Set();
sess.ex.forEach((e) => e.sets.forEach((s) => {
const r = rows.find((x) => !used.has(x.id) && x.planned_line_id === s.line.id && (x.set_number || 1) === s.sn);
if (r) { used.add(r.id); s.doneRow = r; }
}));
sess.ex.forEach((e) => {
rows.filter((x) => !used.has(x.id) && e.lines.some((l) => l.id === x.planned_line_id)).forEach((r) => {
const slot = e.sets.find((s) => !s.doneRow && s.line.id === r.planned_line_id);
used.add(r.id);
if (slot) slot.doneRow = r;
else e.sets.push({ line: e.lines.find((l) => l.id === r.planned_line_id), sn: r.set_number || e.sets.length + 1, key: 'x:' + r.id, extra: true, doneRow: r });
});
});
rows.filter((x) => !used.has(x.id)).forEach((r) => {
const e = sess.ex.find((ee) => norm(ee.name) === norm(r.exercise));
if (!e) return;
used.add(r.id);
const slot = e.sets.find((s) => !s.doneRow);
if (slot) slot.doneRow = r; else e.sets.push({ line: e.lines[0], sn: r.set_number || 1, key: 'x:' + r.id, extra: true, doneRow: r });
});
sess.ex.forEach((e) => e.sets.forEach((s) => {
if (s.doneRow && !S.vals[s.key]) S.vals[s.key] = { kg: s.doneRow.load_kg == null ? '' : fmt(s.doneRow.load_kg), reps: s.doneRow.reps == null ? '' : String(s.doneRow.reps), eff: s.doneRow.effort || '' };
}));
}
async function loadLogs() {
const days = weekDays();
const rows = await q(sb.from('daily_logs').select('log_date,fasting_weight,steps,steps_synced_at').eq('student_id', S.me.id).gte('log_date', days[0].iso).lte('log_date', days[6].iso), true).catch(() => []);
S.logs = {}; (rows || []).forEach((r) => { S.logs[r.log_date] = r; });
}
function weekDays() {
const now = new Date(); const dow = (now.getDay() + 6) % 7; const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow);
const names = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
return names.map((n, i) => { const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i); return { name: n, iso: isoDay(d), today: isoDay(d) === isoDay(now) }; });
}
/* ---------- bilan photo ---------- */
const BUCKET = 'bilans';
const curWeek = () => weekDays()[0].iso;
const slotLabel = (slot) => { const s = SLOTS.find((x) => x[0] === slot); return s ? s[1] + ' · ' + s[2] : slot; };
const weekLabel = (iso) => 'Semaine du ' + dateFr(iso + 'T12:00:00', { day: '2-digit', month: '2-digit', year: 'numeric' });
const photoWeeks = (rows) => [...new Set(rows.map((r) => r.week_start))].sort().reverse();
async function loadMyPhotos() {
S.photos = await q(sb.from('photo_checks').select('*').eq('student_id', S.me.id).order('week_start', { ascending: false }).limit(150), true).catch(() => []) || [];
}
async function signPhotos(rows) {
const need = [...new Set(rows.map((r) => r.path))].filter((p) => p && (!S.photoUrls[p] || (!S.photoUrls[p].local && Date.now() - S.photoUrls[p].t > 45 * 60 * 1000)));
if (!need.length) return;
const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(need, 3600);
if (error) { console.error(error); return; }
(data || []).forEach((d) => { if (d.signedUrl) S.photoUrls[d.path] = { url: d.signedUrl, t: Date.now() }; });
}
function shrinkPhoto(file) {
return new Promise((resolve, reject) => {
const src = URL.createObjectURL(file);
const img = new Image();
img.onload = () => {
const r = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
const c = document.createElement('canvas');
c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
URL.revokeObjectURL(src);
c.toBlob((b) => (b ? resolve(b) : reject(new Error('compression'))), 'image/jpeg', 0.85);
};
img.onerror = () => { URL.revokeObjectURL(src); reject(new Error('format')); };
img.src = src;
});
}
async function uploadPhoto(slot, file) {
if (!file || S.photoBusy[slot]) return;
S.photoBusy[slot] = true; render();
const wk = curWeek();
try {
const blob = await shrinkPhoto(file);
const path = `${S.me.id}/${wk}/${slot}-${Date.now()}.jpg`;
const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
if (up.error) throw up.error;
const old = S.photos.find((r) => r.week_start === wk && r.slot === slot);
const pose = (S.poseDraft[slot] != null ? S.poseDraft[slot] : (old && old.pose_name)) || null;
const row = await q(sb.from('photo_checks').upsert({ student_id: S.me.id, week_start: wk, slot, path, pose_name: pose, taken_at: new Date().toISOString() }, { onConflict: 'student_id,week_start,slot' }).select('*').single(), true);
if (old && old.path !== path) sb.storage.from(BUCKET).remove([old.path]).catch(() => null);
S.photos = [row].concat(S.photos.filter((r) => r !== old));
S.photoUrls[path] = { url: URL.createObjectURL(blob), t: Date.now(), local: true };
delete S.poseDraft[slot];
toast('Photo enregistrée');
} catch (e) {
console.error(e);
toast(e && e.message === 'format' ? 'Format de photo non reconnu : prends-la en JPEG ou PNG.' : 'La photo n’a pas pu être envoyée, réessaie.', true);
}
S.photoBusy[slot] = false; render();
}
async function savePose(slot, value) {
const txt = value.trim();
const row = S.photos.find((r) => r.week_start === curWeek() && r.slot === slot);
if (!row) { S.poseDraft[slot] = txt; return; }
if ((row.pose_name || '') === txt) return;
try { await q(sb.from('photo_checks').update({ pose_name: txt || null }).eq('id', row.id)); row.pose_name = txt || null; toast('Pose enregistrée'); } catch (e) { /* toast */ }
}
function photoGrid(rows, editable) {
return `<div class="ph-grid">${SLOTS.map(([slot, side, kind]) => {
const r = rows.find((x) => x.slot === slot);
const u = r && S.photoUrls[r.path];
const busy = editable && S.photoBusy[slot];
const isPose = /_pose$/.test(slot);
const picker = (inner, cls) => `<label class="${cls}">${inner}<input type="file" accept="image/*" data-photo="${slot}" class="sr-only"></label>`;
let media;
if (busy) media = '<div class="ph-box ph-wait"><div class="spinner"></div><span class="t-12 c-muted">Envoi…</span></div>';
else if (r) media = `<button class="ph-box ph-img" data-act="ph-view" data-path="${esc(r.path)}" aria-label="Agrandir ${esc(side + ' ' + kind)}">${u ? `<img src="${esc(u.url)}" alt="${esc(side + ' ' + kind)}" loading="lazy">` : '<div class="spinner"></div>'}</button>`;
else if (editable) media = picker(`${svg(CAMERA, 26, '#B8A6FF')}<span class="t-13 t-strong">Ajouter</span>`, 'ph-box ph-add');
else media = '<div class="ph-box ph-none"><span class="t-12 c-muted">Pas de photo</span></div>';
const pose = isPose ? (editable
? `<input class="input ph-pose" data-pose="${slot}" maxlength="60" autocomplete="off" placeholder="Nom de la pose" aria-label="Pose choisie ${side}" value="${esc(r ? (r.pose_name || '') : (S.poseDraft[slot] || ''))}">`
: (r && r.pose_name ? `<span class="t-12 c-soft">Pose : ${esc(r.pose_name)}</span>` : '')) : '';
return `<div class="ph-tile"><span class="ph-lab"><strong>${side}</strong> · ${kind}</span>${media}
${r ? `<span class="t-12 c-muted">${dateFr(r.taken_at, { day: '2-digit', month: '2-digit', year: 'numeric' })} à ${timeFr(r.taken_at)}</span>` : ''}
${editable && r && !busy ? picker('Remplacer', 'link-btn ph-redo') : ''}${pose}</div>`;
}).join('')}</div>`;
}
function photoWeekPicker(weeks, sel) {
if (weeks.length < 2) return '';
return `<div class="chips">${weeks.map((w) => `<button class="chip" data-act="ph-week" data-w="${w}" style="border:none;min-height:36px;${w === sel ? 'background:#B8A6FF;color:#120E24;font-weight:700' : ''}">${dateFr(w + 'T12:00:00')}</button>`).join('')}</div>`;
}
function viewLightbox() {
const lb = S.lightbox; const u = S.photoUrls[lb.path];
return `<div class="lightbox" role="dialog" aria-modal="true" aria-label="${esc(lb.title)}">
<div class="lb-top"><span class="col"><span class="t-15 t-strong">${esc(lb.title)}</span><span class="t-12 c-muted">${esc(lb.sub)}</span></span><button class="icon-btn" data-act="ph-close" aria-label="Fermer">${svg('M6 6l12 12M18 6L6 18', 20)}</button></div>
<div class="lb-img">${u ? `<img src="${esc(u.url)}" alt="${esc(lb.title)}">` : '<div class="spinner"></div>'}</div>
<button class="btn primary" data-act="ph-dl">${svg('M12 4v11M7 10l5 5 5-5M5 20h14', 20, '#120E24')}Télécharger la photo</button>
</div>`;
}
function photoRows() { return S.role === 'coach' ? ((S.coach.detail && S.coach.detail.photos) || []) : S.photos; }
/* ---------- 1RM testés ---------- */
function oneRmGroups(rows) {
const g = {};
rows.forEach((r) => { const k = norm(r.exercise); (g[k] = g[k] || { name: r.exercise, tests: [] }).tests.push(r); });
return Object.values(g).map((x) => { x.tests.sort((a, b) => String(b.tested_on).localeCompare(String(a.tested_on)) || String(b.created_at).localeCompare(String(a.created_at))); x.last = x.tests[0]; x.prev = x.tests[1] || null; return x; })
.sort((a, b) => Number(b.last.load_kg) - Number(a.last.load_kg));
}
const dShort = (d) => dateFr(d + 'T12:00:00', { day: '2-digit', month: '2-digit', year: 'numeric' });
function oneRmDelta(x) {
if (!x.prev) return '';
const dl = Number(x.last.load_kg) - Number(x.prev.load_kg);
return `<span class="t-12 t-strong ${dl > 0 ? 'c-green' : (dl < 0 ? 'c-red' : 'c-muted')}">${dl > 0 ? '+' : ''}${fmt(dl)} kg</span>`;
}
function viewOneRmCoach(d, stu) {
const groups = oneRmGroups(d.oneRm);
return `<div class="card" style="gap:10px">
<div class="row between"><h2>1RM testés</h2><span class="t-12 c-muted">${esc(stu.nickname)} les voit dans son onglet Progrès</span></div>
<form data-form="onerm" class="orm-form" novalidate>
<label class="field">Exercice<input class="input" name="exercise" list="orm-ex" autocomplete="off" required placeholder="Ex. Squat"></label>
<label class="field">1RM (kg)<input class="input" name="load" inputmode="decimal" autocomplete="off" required placeholder="140"></label>
<label class="field">Date du test<input class="input" name="date" type="date" value="${isoDay(new Date())}" required></label>
<label class="field orm-note">Note (facultatif)<input class="input" name="note" autocomplete="off" placeholder="Ex. test en compétition, pause 1 s"></label>
<button class="btn primary small" type="submit">Enregistrer le 1RM</button>
<datalist id="orm-ex">${d.exNames.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
</form>
${groups.length ? groups.map((x) => `<div class="orm-group">
<div class="row between"><span class="col"><span class="t-15 t-strong">${esc(x.name)}</span><span class="t-12 c-muted">dernier test le ${dShort(x.last.tested_on)}</span></span><span class="row" style="gap:10px">${oneRmDelta(x)}<span class="mid-num">${fmt(x.last.load_kg)} kg</span></span></div>
<div class="orm-hist">${x.tests.map((r) => `<span class="orm-pill">${dShort(r.tested_on)} · <strong>${fmt(r.load_kg)} kg</strong>${r.note ? ' · ' + esc(r.note) : ''}<button data-act="orm-del" data-id="${r.id}" aria-label="Supprimer le test du ${dShort(r.tested_on)}">✕</button></span>`).join('')}</div>
</div>`).join('') : '<p class="empty" style="margin:0">Aucun 1RM enregistré pour l’instant.</p>'}
</div>`;
}
/* ---------- calculs élève ---------- */
const sessById = (id) => S.sessions.find((s) => s.id === id);
function sessStats(sess) {
let done = 0; sess.ex.forEach((e) => e.sets.forEach((s) => { if (s.doneRow) done++; }));
const total = Math.max(sess.setsTotal, done);
const ds = S.done[sess.id];
const status = (ds && ds.duration_s) || (total && done >= sess.setsTotal) ? 'Fait' : (done ? 'En cours' : 'À faire');
return { done, total, status };
}
function nextSession() { return S.sessions.find((s) => sessStats(s).status !== 'Fait') || null; }
function prevSet(sess, e, k) {
const byEx = S.prevByName[norm(sess.name)];
const arr = byEx && byEx[norm(e.name)];
if (arr && arr[k]) return arr[k];
const L = (S.lastByEx || {})[norm(e.name)];
if (!L || !L.sets.length) return null;
const x = L.sets[Math.min(k, L.sets.length - 1)];
return { ...x, _date: L.date, _prevWeek: L.prevWeek };
}
async function loadLastByEx() {
try {
const curIds = new Set(S.sessions.map((p) => p.id));
const dss = (await q(sb.from('done_sessions').select('id,planned_session_id,performed_at').eq('student_id', S.me.id).order('performed_at', { ascending: false }).limit(60), true)) || [];
const past = dss.filter((d) => !curIds.has(d.planned_session_id));
if (!past.length) { S.lastByEx = {}; return; }
const sets = (await q(sb.from('done_sets').select('done_session_id,exercise,set_number,load_kg,reps,effort,failed,logged_at').in('done_session_id', past.map((d) => d.id)).limit(3000), true)) || [];
const prevPs = new Set(S.prev ? Object.keys(S.done).filter((k) => !curIds.has(k)) : []);
const out = {};
past.forEach((d) => { // du plus récent au plus ancien
const mine = sets.filter((x) => x.done_session_id === d.id && !x.failed && x.reps > 0);
const by = {}; mine.forEach((x) => (by[norm(x.exercise)] = by[norm(x.exercise)] || []).push(x));
Object.entries(by).forEach(([k, arr]) => { if (!out[k]) out[k] = { date: d.performed_at, prevWeek: prevPs.has(d.planned_session_id), sets: arr.sort((a, b) => (a.set_number || 0) - (b.set_number || 0) || String(a.logged_at).localeCompare(String(b.logged_at))) }; });
});
S.lastByEx = out; render();
} catch (e) { console.error(e); }
}
function setInfo(sess, e, s, k) {
const l = s.line || {};
const last = prevSet(sess, e, k);
const realSets = e.sets.filter((x) => !x.extra).length;
const label = l.set_type || (s.extra ? 'Série en plus' : (realSets > 1 ? 'Série ' + (k + 1) : 'Série'));
const target = [l.reps ? l.reps + ' reps' : '', l.effort_target ? S.scale + ' ' + l.effort_target : ''].filter(Boolean).join(' · ');
const coachLoad = num(l.imposed_load);
const imposed = l.is_strength ? coachLoad : null; // imposée seulement sur les exercices « force »
const proposed = l.is_strength ? null : coachLoad;
return {
label, target, imposed, proposed, last,
lastTxt: last ? `${fmt(last.load_kg)} kg × ${last.reps == null ? '—' : last.reps}${last.effort ? ' · ' + S.scale + ' ' + last.effort : ''}` : '',
lastLbl: last ? (last._date && !last._prevWeek ? `Dernière fois (${dayShort(isoDay(new Date(last._date)))})` : 'Semaine dernière') : '',
kgHint: coachLoad != null ? fmt(coachLoad) : (last && last.load_kg != null ? fmt(last.load_kg) : 'kg'),
repsHint: l.is_strength && firstInt(l.reps) ? String(firstInt(l.reps)) : (last && last.reps != null ? String(last.reps) : (firstInt(l.reps) || 'reps')),
planReps: l.is_strength && num(firstInt(l.reps)) != null ? num(firstInt(l.reps)) : null
};
}
function effortOpts() { return S.scale === 'RIR' ? ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] : ['6', '6,5', '7', '7,5', '8', '8,5', '9', '9,5', '10']; }
function scaleHelp() { return S.scale === 'RIR' ? 'RIR (Reps In Reserve) : le nombre de répétitions que tu aurais encore pu faire, de 0 à 10 (0 = échec).' : 'RPE : la difficulté de la série, de 6 à 10 (10 = échec, 9 = il t’en restait 1).'; }
function parseRest(txt) {
const s = String(txt || '').toLowerCase();
const m = s.match(/(\d+(?:[.,]\d+)?)\s*(?:[-–à]\s*\d+(?:[.,]\d+)?)?\s*(min|mn|m\b|'|sec|s\b)?/);
if (!m) return 120;
const v = num(m[1]);
const unit = m[2] || (v > 10 ? 's' : 'min');
return Math.round(/^s/.test(unit) ? v : v * 60) || 120;
}
function weeklyGains() {
const weeks = [...new Set(S.best.map((b) => b.week_order))].sort((a, b) => b - a);
if (weeks.length < 2) return { label: '', rows: [] };
const [w1, w0] = weeks;
const now = S.best.filter((b) => b.week_order === w1), before = S.best.filter((b) => b.week_order === w0);
const rows = [];
now.forEach((b) => {
const p = before.find((x) => norm(x.exercise) === norm(b.exercise));
if (p && b.best_load_kg != null && p.best_load_kg != null && Number(b.best_load_kg) > Number(p.best_load_kg)) rows.push({ name: b.exercise, detail: `${fmt(b.best_load_kg)} kg en ${b.week_label} (${fmt(p.best_load_kg)} kg en ${p.week_label})`, gain: '+' + fmt(b.best_load_kg - p.best_load_kg) + ' kg', g: b.best_load_kg - p.best_load_kg });
});
rows.sort((a, b) => b.g - a.g);
return { label: (now[0] && now[0].week_label) || '', rows: rows.slice(0, 3) };
}
/* ---------- rendu ---------- */
function render() {
if (S.recovery) { $app.innerHTML = viewNewPassword(); return; }
if (S.loading && S.user) { $app.innerHTML = '<div class="boot"><div class="spinner" role="status" aria-label="Chargement"></div></div>'; return; }
if (!S.user) { $app.classList.remove('coach'); $app.innerHTML = viewLogin(); return; }
let html = '';
if (S.role === 'coach') html = viewCoach();
else if (S.role === 'client') html = viewClient();
else if (!S.me) html = `<div class="screen no-nav">${brand(true)}<div class="card"><h2>Compte pas encore relié</h2><p class="empty">Ton compte est bien créé, mais Lucas ne l’a pas encore relié à ta fiche élève. Préviens-le, puis reconnecte-toi.</p></div><button class="btn dark" data-act="logout">Se déconnecter</button></div>`;
else html = viewStudent();
$app.classList.toggle('coach', S.role === 'coach');
$app.innerHTML = html + (S.lightbox ? viewLightbox() : '') + (S.formAsk ? viewFormAsk() : '') + (S.diffAsk && S.run ? viewDiffAsk() : '') + (S.wr ? viewWeekRecap() : '') + (S.role === 'coach' && S.coach.sd ? viewSessDetail() : '') + (S.role === 'coach' && S.coach.ipForm ? viewIpForm() : '') + (S.role === 'student' && S.onb != null ? viewOnb() : '');
afterRender();
if (S.role === 'student' && S.me && S.screen === 'accueil' && S.cur && !S.wr && S.sessions.length && !nextSession() && !store.get('lac_wr_' + S.cur.id, '')) { store.set('lac_wr_' + S.cur.id, '1'); openWeekRecap(S.me.id, S.cur.id); }
}
function afterRender() {
const chat = document.getElementById('chat-end');
if (chat) chat.scrollIntoView({ block: 'end' });
updateTicker();
}
function viewLogin() {
return `<form class="login" data-form="login" novalidate>
<div class="brand">${LOGO('lgl')}<span class="brand-txt"><span class="brand-1">LUCAS AMARDEIL</span><span class="brand-2">COACHING</span></span></div>
<div class="head"><h1>Connexion</h1><span class="sub">Ton programme, tes séances et tes progrès.</span></div>
<label class="field">E-mail<input class="input" type="email" name="email" autocomplete="email" inputmode="email" required></label>
<label class="field">Mot de passe<input class="input" type="password" name="password" autocomplete="current-password" required></label>
<div class="err" id="login-err" role="alert"></div>
<button class="btn primary" type="submit">Se connecter</button>
<button class="link-btn" type="button" data-act="forgot">Mot de passe oublié ?</button>
</form>`;
}
function viewNewPassword() {
return `<form class="login" data-form="newpass" novalidate>
<div class="brand">${LOGO('lgn')}<span class="brand-txt"><span class="brand-1">LUCAS AMARDEIL</span><span class="brand-2">COACHING</span></span></div>
<div class="head"><h1>Nouveau mot de passe</h1><span class="sub">Choisis un mot de passe d’au moins 8 caractères.</span></div>
<label class="field">Nouveau mot de passe<input class="input" type="password" name="p1" autocomplete="new-password" minlength="8" required></label>
<label class="field">Confirme-le<input class="input" type="password" name="p2" autocomplete="new-password" minlength="8" required></label>
<div class="err" id="np-err" role="alert"></div>
<button class="btn primary" type="submit">Enregistrer</button>
</form>`;
}
function nav(items) {
return `<nav class="nav" style="--cols:${items.length}" aria-label="Navigation">${items.map((t) => `<button data-act="go" data-to="${t[0]}" class="${S.screen === t[0] ? 'on' : ''}" ${S.screen === t[0] ? 'aria-current="page"' : ''}><span class="pill">${svg(t[2])}${t[3] ? `<span class="badge">${t[3]}</span>` : ''}</span><span class="lbl">${t[1]}</span></button>`).join('')}</nav>`;
}
/* ----- client présentiel (lecture seule) ----- */
async function loadClient() {
const d = await q(sb.rpc('my_ip_client'), true).catch(() => null);
if (!d || !d.id) return;
S.role = 'client'; S.cl = d; S.clNext = d.next || []; S.clIp = { clients: [d], packs: (d.packs || []).map((x) => ({ ...x, client_id: d.id })), sessions: (d.sessions || []).map((x) => ({ ...x, client_id: d.id })) };
S.bw = (await q(sb.from('ip_bodyweights').select('day,weight').eq('client_id', d.id).order('day'), true).catch(() => [])) || [];
if (!['accueil', 'seances', 'progres', 'poids', 'compte'].includes(S.screen)) S.screen = 'accueil';
}
function clSessTable(x) {
const L = (Array.isArray(x.lines) ? x.lines : []).filter((l) => l && l.name);
const kg = (v) => { const t = String(v == null ? '' : v).trim(); if (!t) return '—'; if (/kg/i.test(t) || !/\d/.test(t)) return esc(t); return esc(t.replace(/-?\d+(?:[.,]\d+)?(?:\s*\/\s*-?\d+(?:[.,]\d+)?)*/, (m) => m + ' kg')); };
return L.length ? `<div class="ip-tbl-wrap"><table class="ip-tbl"><thead><tr><th>Exercice</th><th>Séries</th><th>Reps</th><th>Charge</th></tr></thead><tbody>${L.map((l) => `<tr><td class="ip-ex">${esc(l.name)}</td><td>${esc(l.sets == null ? '—' : String(l.sets))}</td><td>${esc(l.reps || '—')}</td><td>${kg(l.load)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty" style="margin:0">Le détail de cette séance n’a pas été renseigné.</p>';
}
function clSessTitle(x, st) { return (st.num[x.id] ? `Séance ${st.num[x.id].n} / ${st.num[x.id].of}` : 'Séance') + ' · ' + ipDay(x.session_date); }
function clCount(x) { const L = (Array.isArray(x.lines) ? x.lines : []).filter((l) => l && l.name); const ex = x.exercises_count != null ? x.exercises_count : L.length; const se = x.sets_count != null ? x.sets_count : L.reduce((a, l) => a + (Number(l.sets) || 0), 0); return [x.duration_min ? clDur(x.duration_min) : '', ex ? `${ex} exercice${ex > 1 ? 's' : ''}` : '', se ? `${se} série${se > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '); }
function clDur(m) { m = Math.round(Number(m) || 0); if (!m) return '—'; const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ' ' + pad2(r) : ''}` : `${r} min`; }
/* calcul séries / reps / tonnage à partir d'une ligne saisie en texte libre */
function clLineCalc(l) {
const sets = Math.max(0, Math.round(Number(l.sets) || 0));
const R = String(l.reps || ''); const Ld = String(l.load || '');
if (!sets || /\d\s*(s|sec|min)\b|''|"/i.test(R)) return { sets, reps: 0, ton: 0, max: null };
let rn = (R.match(/\d+/g) || []).map(Number).filter((n) => n > 0 && n < 200);
let reps;
if (rn.length === sets) reps = rn; else if (rn.length === 1) reps = Array(sets).fill(rn[0]); else if (rn.length === 2 && /^\s*\d+\s*-\s*\d+\s*$/.test(R)) reps = Array(sets).fill(Math.round((rn[0] + rn[1]) / 2)); else if (rn.length > sets) reps = rn; else if (rn.length) reps = rn.concat(Array(sets - rn.length).fill(rn[rn.length - 1])); else reps = [];
const side = /c[oô]t[ée]/i.test(Ld) ? 2 : 1;
const ln = (Ld.replace(/→/g, '/').match(/-?\d+(?:[.,]\d+)?/g) || []).map((v) => Number(v.replace(',', '.')));
const loadAt = (i) => (ln.length ? ln[Math.min(i, ln.length - 1)] : 0);
let ton = 0; reps.forEach((r, i) => { const w = loadAt(Math.min(i, sets - 1)); if (w > 0) ton += r * w * side; });
const pos = ln.filter((v) => v > 0); return { sets, reps: reps.reduce((a, b) => a + b, 0), ton, max: pos.length ? Math.max(...pos) : null };
}
function clMonday(iso) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoDay(d); }
function clWeekAgg(xs) {
const A = { n: xs.length, dur: 0, sets: 0, reps: 0, ton: 0, best: {} };
xs.forEach((x) => { A.dur += Number(x.duration_min) || 0; (Array.isArray(x.lines) ? x.lines : []).filter((l) => l && l.name).forEach((l) => { const c = clLineCalc(l); A.sets += c.sets; A.reps += c.reps; A.ton += c.ton; const k = norm(l.name); if (c.max != null && (!A.best[k] || c.max > A.best[k].v)) A.best[k] = { v: c.max, name: l.name }; }); });
return A;
}
function clWeeks(list) { const W = {}; list.forEach((x) => { const k = clMonday(x.session_date); (W[k] = W[k] || []).push(x); }); return Object.keys(W).sort().reverse().map((k) => ({ mon: k, xs: W[k].sort((a, b) => String(a.session_date).localeCompare(String(b.session_date))) })); }
function clWeekCard(weeks, i, full) {
const w = weeks[i]; const A = clWeekAgg(w.xs); const cur = w.mon === clMonday(isoDay(new Date()));
const pm = new Date(w.mon + 'T12:00:00'); pm.setDate(pm.getDate() - 7); const pw = !cur && weeks[i + 1] && weeks[i + 1].mon === isoDay(pm) ? weeks[i + 1] : null; const P = pw ? clWeekAgg(pw.xs) : null;
const end = new Date(w.mon + 'T12:00:00'); end.setDate(end.getDate() + 6);
const bwIn = (m) => { const e = new Date(m + 'T12:00:00'); e.setDate(e.getDate() + 6); const r = (S.bw || []).filter((b) => b.day >= m && b.day <= isoDay(e)); return r.length ? r.reduce((a, b) => a + Number(b.weight), 0) / r.length : null; };
const bw = bwIn(w.mon); const pbw = pw ? bwIn(pw.mon) : null;
const dl = (v, unit, dec) => (v == null || Math.abs(v) < (dec ? 0.05 : 0.5) ? '' : `<small><em class="${v > 0 ? 'up' : 'down'}">${v > 0 ? '+' : ''}${dec ? fmt(v, 1) : fmt(Math.round(v), 0)}${unit}</em></small>`);
const stat = (l, v, d) => `<div><span>${l}</span><strong>${v}</strong>${d || ''}</div>`;
const before = weeks.slice(i + 1); const prevBest = (k) => { for (const pw2 of before) { const b = clWeekAgg(pw2.xs).best[k]; if (b) return b.v; } return null; };
const ups = full ? Object.entries(A.best).map(([k, b]) => ({ b, pv: prevBest(k) })).filter((x) => x.pv != null && x.b.v > x.pv).slice(0, 4) : [];
return `<div class="card cl-week"><span class="kicker">${cur ? 'Ma semaine en cours' : 'Récap de la semaine'}</span><h2 style="margin:0">Semaine du ${dateFr(w.mon + 'T12:00:00', { day: '2-digit', month: '2-digit' })} au ${dateFr(isoDay(end) + 'T12:00:00', { day: '2-digit', month: '2-digit' })}</h2>
<div class="sd-stats">
${stat('Séances', A.n, P ? dl(A.n - P.n, '') : '')}
${stat('Durée', A.dur ? clDur(A.dur) : '—')}
${stat('Séries', A.sets || '—', P && A.sets && P.sets ? dl(A.sets - P.sets, '') : '')}
${stat('Reps', A.reps ? fmt(A.reps, 0) : '—', P && A.reps && P.reps ? dl(A.reps - P.reps, '') : '')}
${stat('Tonnage', A.ton ? fmt(Math.round(A.ton), 0) + ' kg' : '—', P && P.ton && A.ton ? dl((A.ton - P.ton) / P.ton * 100, ' %') : '')}
${bw != null ? stat('Poids moy.', fmt(bw, 1) + ' kg', pbw != null ? dl(bw - pbw, ' kg', true) : '') : ''}
</div>
${ups.length ? `<div class="col" style="gap:6px"><span class="t-13 t-strong">📈 Tes progrès</span>${ups.map((x) => `<div class="row between cl-up"><span class="t-14">${esc(x.b.name)}</span><span class="t-13"><span class="c-muted">${fmt(x.pv)} →</span> <strong>${fmt(x.b.v)} kg</strong> <em class="up">↑</em></span></div>`).join('')}</div>` : ''}
${P ? `<span class="t-12 c-muted">Comparé à la semaine du ${dateFr(pw.mon + 'T12:00:00', { day: '2-digit', month: '2-digit' })}</span>` : ''}
</div>`;
}
function clPackCard(st) {
const c = S.cl;
if (c.billing === 'pack' && st.pack) {
const p = st.pack; const pct = Math.min(100, Math.round(st.used / p.sessions_total * 100));
return `<div class="card accent"><span class="kicker">Mon pack</span><div class="row between" style="gap:8px;align-items:baseline"><span class="t-14"><strong class="ip-big">${st.used}</strong> / ${p.sessions_total} séances faites</span>${st.left ? `<span class="tag run">Il en reste ${st.left}</span>` : '<span class="tag pain">Pack terminé</span>'}</div><div class="ip-bar"><i style="width:${pct}%"></i></div>${st.left ? '' : '<span class="t-13 c-muted">Parle à Lucas pour renouveler ton pack.</span>'}</div>`;
}
return `<div class="card accent"><span class="kicker">Mon suivi</span><span class="t-14"><strong class="ip-big">${st.done.length}</strong> séance${st.done.length > 1 ? 's' : ''} faite${st.done.length > 1 ? 's' : ''} avec Lucas</span></div>`;
}
function clFeel(x, big) {
if (x.client_feel) return `<div class="row between cl-feel-done"><span class="t-13 c-muted">Ton ressenti</span><strong class="t-14">${x.client_feel} / 10</strong></div>`;
const recent = (Date.now() - new Date(x.session_date + 'T12:00:00').getTime()) < 14 * 864e5;
if (!recent && !big) return '';
return `<div class="cl-feel"><span class="t-14 t-strong">Comment tu t’es senti ?</span><span class="t-12 c-muted">1 = très facile · 10 = à fond</span><div class="cl-feel-row">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => `<button class="cl-feel-b" data-act="cl-feel" data-id="${x.id}" data-v="${v}">${v}</button>`).join('')}</div></div>`;
}
function clNextCard() {
const n = (S.clNext || [])[0]; if (!n) return '';
const today = isoDay(new Date()); const tm = new Date(); tm.setDate(tm.getDate() + 1);
const when = n.session_date === today ? 'Aujourd’hui' : n.session_date === isoDay(tm) ? 'Demain' : new Date(n.session_date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: '2-digit' }).replace(/^./, (c) => c.toUpperCase());
return `<div class="card cl-next"><span class="kicker">📅 Prochain rendez-vous</span><span class="t-17 t-strong">${esc(when)}${n.start_time ? ' · ' + ipTime(n.start_time) : ''}</span>${n.place ? `<span class="t-14 c-muted">📍 ${esc(n.place)}</span>` : ''}${S.clNext.length > 1 ? `<span class="t-12 c-muted">Puis ${S.clNext.slice(1, 3).map((x) => new Date(x.session_date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' }) + (x.start_time ? ' ' + ipTime(x.start_time) : '')).join(', ')}</span>` : ''}</div>`;
}
function clPackAlert(st) {
if (S.cl.billing !== 'pack' || !st.pack || st.left > 2 || st.left < 1) return '';
return `<div class="card cl-alert"><span class="t-15 t-strong">⏳ Plus que ${st.left} séance${st.left > 1 ? 's' : ''} sur ton pack</span><span class="t-13" style="line-height:1.5">Pense à le renouveler avec Lucas pour continuer sur ta lancée 💪</span></div>`;
}
function clExData() {
const E = {};
S.clIp.sessions.slice().sort((a, b) => String(a.session_date).localeCompare(String(b.session_date))).forEach((x) => (Array.isArray(x.lines) ? x.lines : []).filter((l) => l && l.name).forEach((l) => {
const c = clLineCalc(l); if (c.max == null) return; const k = norm(l.name);
const e = E[k] = E[k] || { k, name: l.name.trim(), pts: [] }; const last = e.pts[e.pts.length - 1];
if (last && last.d === x.session_date) last.v = Math.max(last.v, c.max); else e.pts.push({ d: x.session_date, v: c.max });
}));
const ks = Object.keys(E); ks.forEach((ka) => { const wa = ka.split(' '); const kb = ks.find((k) => k !== ka && E[k] && k.length > ka.length && k.split(' ').length === wa.length && k.split(' ').every((w, i) => w.startsWith(wa[i]))); if (!kb || !E[ka]) return;
const m = {}; E[ka].pts.concat(E[kb].pts).forEach((p) => { m[p.d] = Math.max(m[p.d] || 0, p.v); }); E[kb].pts = Object.keys(m).sort().map((d) => ({ d, v: m[d] })); delete E[ka]; });
return Object.values(E).sort((a, b) => b.pts.length - a.pts.length || a.name.localeCompare(b.name, 'fr'));
}
function clChart(pts) {
const W = 340, H = 170, pl = 36, pr = 14, pt = 16, pb = 28;
const vs = pts.map((p) => p.v); let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 4) { lo -= 2; hi += 2; } const pad = (hi - lo) * 0.12; lo = Math.max(0, lo - pad); hi += pad;
const X = (i) => pts.length === 1 ? (pl + W - pr) / 2 : pl + i * (W - pl - pr) / (pts.length - 1); const Y = (v) => pt + (hi - v) / (hi - lo) * (H - pt - pb);
const ticks = [lo, (lo + hi) / 2, hi];
const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ');
const lab = (d) => dateFr(d + 'T12:00:00', { day: '2-digit', month: '2-digit' });
return `<svg viewBox="0 0 ${W} ${H}" class="cl-chart" role="img" aria-label="Évolution de la charge">
<defs><linearGradient id="clg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B8A6FF" stop-opacity=".35"/><stop offset="1" stop-color="#B8A6FF" stop-opacity="0"/></linearGradient></defs>
${ticks.map((t) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="rgba(184,166,255,.12)"/><text x="${pl - 6}" y="${Y(t) + 4}" text-anchor="end" font-size="10" fill="#9C95B8">${fmt(Math.round(t * 2) / 2)}</text>`).join('')}
${pts.length > 1 ? `<path d="${path} L${X(pts.length - 1)},${H - pb} L${X(0)},${H - pb} Z" fill="url(#clg)"/><path d="${path}" fill="none" stroke="#B8A6FF" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
${pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.v)}" r="4" fill="#F4F2FB" stroke="#B8A6FF" stroke-width="2"/>`).join('')}
<text x="${X(0)}" y="${H - 8}" font-size="10" fill="#9C95B8" text-anchor="${pts.length > 1 ? 'start' : 'middle'}">${lab(pts[0].d)}</text>${pts.length > 1 ? `<text x="${X(pts.length - 1)}" y="${H - 8}" font-size="10" fill="#9C95B8" text-anchor="end">${lab(pts[pts.length - 1].d)}</text>` : ''}
</svg>`;
}
function viewClProgress() {
const ex = clExData();
if (!ex.length) return `<div class="screen">${brand(true)}<div class="head"><span class="kicker">Suivi</span><h1>Mes progrès</h1></div><div class="card"><p class="empty" style="margin:0">Tes courbes apparaîtront ici après tes premières séances avec charges.</p></div></div>`;
const sel = ex.find((e) => e.k === S.clEx) || ex[0];
const f = sel.pts[0], l = sel.pts[sel.pts.length - 1], d = l.v - f.v;
return `<div class="screen">${brand(true)}<div class="head"><span class="kicker">Suivi</span><h1>Mes progrès</h1><span class="sub">Touche un exercice pour voir l’évolution de ta charge.</span></div>
<div class="card cl-prog"><div class="row between" style="gap:8px;align-items:flex-start"><span class="col"><span class="kicker">${sel.pts.length} séance${sel.pts.length > 1 ? 's' : ''}</span><h2 style="margin:0">${esc(sel.name)}</h2></span><span class="col" style="align-items:flex-end"><strong class="ip-big">${fmt(l.v)} kg</strong>${sel.pts.length > 1 ? `<span class="t-13 ${d > 0 ? 'c-green' : 'c-muted'}">${d > 0 ? '+' : ''}${fmt(d)} kg depuis le ${dateFr(f.d + 'T12:00:00', { day: '2-digit', month: '2-digit' })}</span>` : ''}</span></div>${clChart(sel.pts)}</div>
<div class="cl-ex-list">${ex.map((e) => { const dd = e.pts[e.pts.length - 1].v - e.pts[0].v; return `<button class="cl-ex ${e.k === sel.k ? 'on' : ''}" data-act="cl-ex" data-k="${esc(e.k)}"><span class="t-14 t-strong">${esc(e.name)}</span><span class="t-13"><strong>${fmt(e.pts[e.pts.length - 1].v)} kg</strong>${e.pts.length > 1 && dd > 0 ? ` <em class="up">+${fmt(dd)}</em>` : ''}</span></button>`; }).join('')}</div>
</div>`;
}
function viewClient() {
const st = ipState(S.cl.id, S.clIp);
const list = st.done.slice().sort((a, b) => String(b.session_date).localeCompare(String(a.session_date)) || String(b.created_at).localeCompare(String(a.created_at)));
const first = String(S.cl.name || '').trim().split(/\s+/)[0];
let body;
if (S.screen === 'compte') body = viewCompte();
else if (S.screen === 'progres') body = viewClProgress();
else if (S.screen === 'poids') body = `<div class="screen">${brand(true)}<div class="head"><span class="kicker">Suivi</span><h1>Mon poids</h1></div>${viewMyWeight()}</div>`;
else if (S.screen === 'seances') body = `<div class="screen">${brand(true)}<div class="head"><span class="kicker">Historique</span><h1>Mes séances</h1><span class="sub">${list.length} séance${list.length > 1 ? 's' : ''} faite${list.length > 1 ? 's' : ''} avec Lucas</span></div>
${list.length ? clWeeks(list).map((w, wi, all) => clWeekCard(all, wi, true) + w.xs.slice().reverse().map((x) => `<details class="card cl-sess" ${x.id === list[0].id ? 'open' : ''}><summary class="row between" style="gap:8px;cursor:pointer;list-style:none"><span class="col"><span class="t-15 t-strong">${esc(clSessTitle(x, st))}</span><span class="t-12 c-muted">${clCount(x)}</span></span><span class="c-muted cl-chev" aria-hidden="true">›</span></summary>${clSessTable(x)}${clFeel(x, false)}</details>`).join('')).join('') : '<div class="card"><p class="empty" style="margin:0">Tes séances apparaîtront ici après chaque séance avec Lucas.</p></div>'}
</div>`;
else {
const last = list[0];
body = `<div class="screen">${brand(true)}<div class="head"><span class="kicker">Coaching en présentiel</span><h1>Salut ${esc(first)}</h1></div>
${clNextCard()}
${clPackAlert(st)}
${pushCard(true)}
${clPackCard(st)}
${list.length ? clWeekCard(clWeeks(list), 0, true) : ''}
${last ? `<div class="card"><div class="row between" style="gap:8px"><span class="col"><span class="kicker">Dernière séance</span><span class="t-15 t-strong">${esc(clSessTitle(last, st))}</span></span></div>${clSessTable(last)}${clFeel(last, true)}${list.length > 1 ? `<button class="btn dark small" data-act="go" data-to="seances" style="align-self:flex-start">Voir toutes mes séances (${list.length})</button>` : ''}</div>` : '<div class="card"><p class="empty" style="margin:0">Ta première séance apparaîtra ici dès que Lucas l’aura enregistrée.</p></div>'}
${bwHome()}
</div>`;
}
return body + nav([['accueil', 'Accueil', ICON.home], ['seances', 'Séances', ICON.lift], ['progres', 'Progrès', ICON.prog], ['poids', 'Poids', ICON.pulse]]);
}
/* ----- élève ----- */
function viewStudent() {
const unread = S.messages.filter((m) => m.author !== 'student' && m.created_at > (store.get('lac_seen_' + S.me.id, '') || '')).length;
let body = '';
switch (S.screen) {
case 'semaine': body = viewSemaine(); break;
case 'seance': body = S.preview ? viewPreview() : (S.bilan ? viewBilan() : (S.run ? viewRun() : viewIdle())); break;
case 'progres': body = viewProgres(); break;
case 'messages': body = viewMessages(); break;
case 'compte': body = viewCompte(); break;
case 'records': body = viewRecords(); break;
case 'photos': body = viewPhotos(); break;
case 'checkin': body = viewCheckin(); break;
case 'sante': body = viewSante(); break;
default: body = viewAccueil();
}
return oqBanner() + body + viewRestBar() + nav([['accueil', 'Accueil', ICON.home], ['semaine', 'Semaine', ICON.week], ['seance', 'Séance', ICON.lift], ['progres', 'Progrès', ICON.prog], ['checkin', 'Check-in', ICON.clip, ciDue() ? '!' : ''], ['messages', 'Messages', ICON.chat, unread || '']]);
}
function viewAccueil() {
const name = (S.me.first_name || S.me.nickname || '').trim();
if (!S.cur) return `<div class="screen">${brand(true)}<div class="head"><h1>Salut ${esc(name)}</h1></div>${S.next ? nextWeekCard(true) : '<div class="card"><p class="empty">Ton coach n’a pas encore publié ton programme. Tu le verras ici dès qu’il sera en ligne.</p></div>'}${photoCard()}</div>`;
const nx = nextSession();
const g = weeklyGains();
const allDone = !nx && S.sessions.length;
return `<div class="screen">${brand(true)}
<div class="head"><span class="kicker">${wkKicker(S.cur)}</span><h1>Salut ${esc(name)}</h1></div>
${S.run ? `<button class="tap card flat" data-act="go" data-to="seance"><span class="row"><span class="chrono" style="font-size:16px"><span class="dot"></span><span data-chrono>${clock((Date.now() - S.run.start) / 1000)}</span></span><span class="grow t-14 t-strong">Séance en cours : ${esc((sessById(S.run.psId) || {}).name || '')}</span><span class="c-lilac">→</span></span></button>` : ''}
${S.cur.coach_message ? `<div class="card accent"><span class="kicker">Le mot de Lucas</span><p class="pre" style="margin:0;font-size:15px;line-height:1.5">${esc(S.cur.coach_message)}</p></div>` : ''}
${g.rows.length ? `<div class="card"><h2 style="margin-bottom:6px">Tes progrès de la semaine passée</h2>${g.rows.map((r) => `<div class="list-row"><span class="up-badge">${svg('M4 17l6-6 4 4 6-7M14 8h6v6', 18, '#9FE3BC', 2.2)}</span><span class="col grow"><span class="t-14 t-strong">${esc(r.name)}</span><span class="t-12 c-muted">${esc(r.detail)}</span></span><span class="t-13 t-strong c-green">${esc(r.gain)}</span></div>`).join('')}</div>` : ''}
${todayCard(nx, allDone)}
${S.next ? nextWeekCard(true) : ''}
${allDone ? `<div class="card accent"><h2>Semaine terminée 🎉</h2><p class="empty" style="margin:0">Toutes tes séances sont faites. Repose-toi bien, Lucas prépare la suite.</p><button class="btn primary small" data-act="wr-open" style="align-self:flex-start">Voir le récap de ma semaine</button></div>` : ''}
${motivChip()}
${photoCard()}
<button class="tap card row" data-act="go" data-to="messages" style="flex-direction:row;min-height:56px">${svg(ICON.chat, 22, '#B8A6FF')}<span class="grow t-14 t-strong">Écrire à Lucas</span><span class="c-muted">→</span></button>
<button class="tap card row" data-act="go" data-to="records" style="flex-direction:row;min-height:56px">${svg('M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3', 22, '#B8A6FF')}<span class="grow t-14 t-strong">Mes records</span><span class="t-13 c-muted">${S.records.length} exercices →</span></button>
</div>`;
}
function viewSemaine() {
if (!S.cur) return `<div class="screen"><div class="head"><h1 class="lg">Ta semaine</h1></div>${S.next ? nextWeekCard(false) : '<div class="card"><p class="empty">Pas encore de programme publié.</p></div>'}</div>`;
const days = weekDays();
const st = days.map((d) => num((S.logs[d.iso] || {}).steps)).filter((v) => v != null);
const avgS = st.length ? fmt(Math.round(st.reduce((a, b) => a + b, 0) / st.length), 0) + ' pas' : '—';
return `<div class="screen">
<div class="head"><span class="kicker">${wkKicker(S.cur)}</span><h1 class="lg">Ta semaine</h1></div>
${S.cur.is_rest ? restCard(S.cur, false) : ''}
${S.sessions.map((s) => { const k = sessStats(s); const cls = k.status === 'Fait' ? 'done' : (k.status === 'En cours' ? 'run' : 'todo'); return `<button class="tap card row between" data-act="open-session" data-id="${s.id}" style="flex-direction:row;min-height:64px"><span class="col"><span class="t-15 t-strong">${esc(s.name)}</span><span class="t-12 c-muted">${s.ex.length} exercices · ${k.done}/${k.total} séries</span></span><span class="row" style="gap:10px;align-items:center">${anaMini(s)}<span class="tag ${cls}">${k.status}</span></span></button>`; }).join('')}
${S.next ? nextWeekCard(false) : ''}
<div class="card"><h2>Pas de la semaine</h2><span class="t-12 c-muted">Ton poids se note maintenant sur l’accueil (pesée à jeun du matin).</span>
${stepsSyncLine()}
<div class="log-head steps"><span>Jour</span><span>Pas</span></div>
${days.map((d) => { const r = S.logs[d.iso] || {}; return `<div class="log-row steps ${d.today ? 'today' : ''}"><span class="t-14">${d.name}</span><input class="set-input" aria-label="Nombre de pas ${d.name}" inputmode="numeric" placeholder="—" data-log="s" data-day="${d.iso}" value="${r.steps == null ? '' : esc(r.steps)}"></div>`; }).join('')}
<div class="row between" style="border-top:1px solid var(--line);padding-top:10px"><span class="t-14 c-muted">Moyenne de la semaine</span><span class="t-14 t-strong">${avgS}</span></div>
</div>
</div>`;
}
function viewPreview() {
const list = S.nextSessions || []; const sess = list.find((x) => x.id === S.preview); const n = S.next;
if (!sess || !n) { S.preview = null; return viewIdle(); }
const pos = list.indexOf(sess) + 1; const when = dateLong(n.starts_on);
const exHtml = sess.ex.map((e, i) => {
const chips = [e.variant, e.tempo ? 'Tempo ' + e.tempo : '', e.ramp ? 'Montée : ' + e.ramp : ''].filter(Boolean);
const rows = e.sets.filter((z) => !z.extra).map((z, k) => { const l = z.line || {}; const real = e.sets.filter((x) => !x.extra).length;
const lbl = l.set_type || (real > 1 ? 'Série ' + (k + 1) : 'Série');
const tgt = [l.reps ? l.reps + ' reps' : '', l.effort_target ? S.scale + ' ' + l.effort_target : ''].filter(Boolean).join(' · ');
const ld = num(l.imposed_load); const load = ld != null ? (l.is_strength ? `<span class="t-strong">${fmt(ld)} kg</span>` : `<span class="c-muted">${fmt(ld)} kg proposé</span>`) : '';
return `<div class="row between t-13" style="padding:7px 0;border-top:1px solid var(--line);gap:10px"><span class="c-muted">${esc(lbl)}</span><span class="row" style="gap:10px"><span>${esc(tgt)}</span>${load}</span></div>`; }).join('');
return `<div class="card tight" style="gap:6px"><div class="row" style="flex-direction:row;gap:10px"><span class="num-badge">${i + 1}</span><span class="col grow"><span class="t-15 t-strong">${esc(e.name)}</span><span class="t-12 c-muted">Repos ${esc(e.rest || '2 min')}${e.strength ? ' · charges imposées par ton coach' : ''}</span></span></div>${chips.length ? `<div class="chips">${chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}<div>${rows}</div>${e.video ? `<a href="${esc(e.video)}" target="_blank" rel="noopener" class="t-13 t-strong c-lilac" style="text-decoration:none">▶ Voir la vidéo de l’exercice</a>` : ''}</div>`;
}).join('');
return `<div class="screen">${brand(true)}
<button class="link-btn c-muted" data-act="go" data-to="semaine" style="align-self:flex-start">← Retour à la semaine</button>
<div class="head"><span class="kicker">Semaine suivante · ${esc(n.week_label)} · Séance ${pos} / ${list.length}</span><h1 class="lg">${esc(sess.name)}</h1><span class="sub">${sess.ex.length} exercices · ${sess.setsTotal} séries</span></div>
${list.length > 1 ? `<div class="chips">${list.map((x) => `<button class="chip" data-act="next-view" data-id="${x.id}" style="border:none;min-height:36px;${x.id === sess.id ? 'background:#B8A6FF;color:#120E24;font-weight:700' : ''}">${esc(x.name)}</button>`).join('')}</div>` : ''}
<div class="card row" style="flex-direction:row;gap:10px;align-items:center"><span style="font-size:22px">🔒</span><span class="col"><span class="t-14 t-strong">À lancer à partir de ${when}</span><span class="t-13 c-muted">Tu peux déjà tout regarder pour te préparer.</span></span></div>
${sess.warm ? `<div class="card" style="gap:4px"><span class="t-15 t-strong">${esc(sess.warm.title)}</span>${sess.warm.items.map((w) => `<div class="row between t-14" style="padding:6px 0;border-top:1px solid var(--line)"><span>${esc(w.name)}</span><span class="c-muted">${esc(w.dose)}</span></div>`).join('')}</div>` : ''}
${anaCard(sess)}
<span class="section-label">Au programme</span>
${exHtml}
</div>`;
}
function viewIdle() {
const sess = sessById(S.selSession);
if (!sess) return `<div class="screen"><div class="head"><h1>Séance</h1></div>${S.cur && S.cur.is_rest ? restCard(S.cur, false) : '<div class="card"><p class="empty">Aucune séance prévue pour l’instant.</p></div>'}</div>`;
const k = sessStats(sess);
const pos = S.sessions.indexOf(sess) + 1;
const label = k.status === 'Fait' ? 'Revoir / modifier la séance' : (k.done ? 'Reprendre la séance' : 'Lancer la séance');
return `<div class="screen">${brand(true)}
<div class="head"><span class="kicker">${wkKicker(S.cur)} · Séance ${pos} / ${S.sessions.length}</span><h1 class="lg">${esc(sess.name)}</h1><span class="sub">${sess.ex.length} exercices · ${sess.setsTotal} séries${k.done ? ` · ${k.done} déjà notée${k.done > 1 ? 's' : ''}` : ''}</span></div>
${S.sessions.length > 1 ? `<div class="chips">${S.sessions.map((s) => `<button class="chip" data-act="open-session" data-id="${s.id}" style="border:none;min-height:36px;${s.id === sess.id ? 'background:#B8A6FF;color:#120E24;font-weight:700' : ''}">${esc(s.name)}</button>`).join('')}</div>` : ''}
<button class="btn primary" data-act="start" data-id="${sess.id}"><svg width="18" height="18" viewBox="0 0 24 24" fill="#120E24" aria-hidden="true"><path d="M7 4l13 8-13 8z"></path></svg>${label}</button>
${sess.warm ? `<div class="card" style="padding:0;overflow:hidden"><button class="tap row between" data-act="warm" style="padding:14px 16px;min-height:48px"><span class="col"><span class="t-15 t-strong">${esc(sess.warm.title)}</span><span class="t-12 c-muted">${sess.warm.items.length} exercices · enchaîner sans repos</span></span><span class="t-13 c-lilac t-strong">${S.warmOpen ? 'Masquer' : 'Voir'}</span></button>${S.warmOpen ? `<div style="padding:0 16px 14px">${sess.warm.items.map((w) => `<div class="row between t-14" style="padding:8px 0;border-top:1px solid var(--line)"><span>${esc(w.name)}</span><span class="c-muted">${esc(w.dose)}</span></div>`).join('')}</div>` : ''}</div>` : ''}
${anaCard(sess)}
<span class="section-label">Au programme</span>
${sess.ex.map((e, i) => { const reps = [...new Set(e.lines.map((l) => l.reps).filter(Boolean))]; const sum = `${e.sets.filter((s) => !s.extra).length} série${e.sets.length > 1 ? 's' : ''}${reps.length ? ' · ' + reps.join(' / ') + ' reps' : ''}${e.rest ? ' · repos ' + e.rest : ''}`; return `<div class="card tight row" style="flex-direction:row"><span class="num-badge">${i + 1}</span><span class="col grow"><span class="t-15 t-strong">${esc(e.name)}</span><span class="t-12 c-muted">${esc(sum)}</span></span></div>`; }).join('')}
</div>`;
}
function viewRun() {
const sess = sessById(S.run.psId);
if (!sess) return viewIdle();
const k = sessStats(sess);
const fin = S.run.fin || {};
const sel = Math.min(S.selEx, sess.ex.length - 1);
const e = sess.ex[sel];
const ds = S.done[sess.id];
const rem = ds ? (S.remarks[ds.id] || []).find((r) => norm(r.exercise) === norm(e.name)) : null;
const draftKey = sess.id + '#' + sel;
const remTxt = S.drafts[draftKey] != null ? S.drafts[draftKey] : (rem ? rem.body : '');
const doneIn = (x) => x.sets.filter((s) => s.doneRow).length;
const isFin = !!fin[sel];
const nextTodo = sess.ex.find((x, i) => i !== sel && !fin[i]);
const allFin = sess.ex.every((x, i) => fin[i]);
const chips = [e.variant, e.tempo ? 'Tempo ' + e.tempo : '', e.ramp ? 'Montée : ' + e.ramp : ''].filter(Boolean);
return `<div class="screen">
<div class="run-top"><span class="kicker">${esc(sess.name)} · exercice ${sel + 1} / ${sess.ex.length}</span><span class="chrono"><span class="dot"></span><span data-chrono>${clock((Date.now() - S.run.start) / 1000)}</span></span></div>
<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${k.total}" aria-valuenow="${k.done}"><div style="width:${k.total ? Math.round(k.done / k.total * 100) : 0}%"></div></div>
<div class="ex-tabs" role="tablist" aria-label="Exercices de la séance">${sess.ex.map((x, i) => `<button role="tab" aria-selected="${i === sel}" class="ex-tab ${i === sel ? 'sel' : ''} ${fin[i] ? 'fin' : ''}" data-act="pick-ex" data-i="${i}"><span class="n">${i + 1} · ${esc(x.name)}</span><span class="c">${fin[i] ? 'Terminé ✓' : doneIn(x) + ' / ' + x.sets.length}</span></button>`).join('')}</div>
<div class="head" style="gap:8px"><h1 style="font-size:26px">${esc(e.name)}</h1>${chips.length ? `<div class="chips">${chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}${e.video ? `<a href="${esc(e.video)}" target="_blank" rel="noopener" class="row t-14 t-strong" style="text-decoration:none;min-height:36px;gap:8px">${svg('M10 8l6 4-6 4z M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 20, '#B8A6FF')}Voir la vidéo de l’exercice</a>` : ''}</div>
<div class="rest-hint">${svg('M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M9 2h6', 20, '#B8A6FF')}<span><span class="c-muted">Repos conseillé : </span><strong>${esc(e.rest || '2 min (par défaut)')}</strong></span></div>
${viewCalc(sess, e)}
<div class="sets">${e.sets.map((s, i) => viewSet(sess, e, s, i)).join('')}<p class="scale-help">${scaleHelp()}</p></div>
<label class="field">Remarque sur cet exercice<textarea class="textarea" rows="3" data-remark="${sel}" placeholder="Ressenti, difficulté, douleur, question pour ton coach…">${esc(remTxt)}</textarea></label>
${!isFin ? `<button class="btn ghost-green" data-act="as-planned">Tout fait comme prévu</button><button class="btn green" data-act="finish-ex">${CHECK.replace('stroke-width', 'stroke="#0F2A1C" stroke-width')}Terminer cet exercice</button>` : `<div class="fin-box"><span class="t-14 t-strong c-green">Exercice terminé ✓</span><button class="link-btn" data-act="reopen-ex">Rouvrir</button></div>${nextTodo ? `<button class="btn outline" data-act="pick-ex" data-i="${nextTodo.idx}">Passer à : ${esc(nextTodo.name)}</button>` : ''}`}
${allFin ? `<span class="t-14 c-green t-strong" style="text-align:center">Tous les exercices sont terminés. Appuie sur Terminer la séance pour voir ton bilan.</span>` : ''}
<button class="btn ${allFin ? 'primary' : 'dark'}" data-act="end">Terminer la séance</button>
</div>`;
}
function viewSet(sess, e, s, i) {
const info = setInfo(sess, e, s, i);
const v = S.vals[s.key] || {};
const done = !!s.doneRow;
const busy = S.busy[s.key];
return `<div class="set ${done ? 'done' : ''}" data-set="${esc(s.key)}">
<div class="set-head"><span class="set-label">${esc(info.label)}${done ? ' ✓' : ''}${done && S.run && S.run.prs && S.run.prs.some((p) => p.setId === s.doneRow.id) ? ' <span class="pr-tag">🏆 Record</span>' : ''}</span><span class="set-target">${esc(info.target)}</span></div>
${info.lastTxt ? `<div class="set-last-row"><span class="set-last">${info.lastLbl} : ${esc(info.lastTxt)}</span>${!done && info.imposed == null && !(v.kg || v.reps) ? `<button class="set-reuse" data-act="set-reuse" aria-label="Reprendre ${esc(info.lastTxt)}">↺ Reprendre</button>` : ''}</div>` : ''}
${info.imposed != null ? `<span class="set-imposed">Charge imposée par ton coach : ${fmt(info.imposed)} kg</span>` : ''}
${info.proposed != null ? `<span class="set-proposed">Charge proposée par ton coach : ${fmt(info.proposed)} kg</span>` : ''}
<div class="set-grid">
<label>Charge (kg)<input class="set-input${info.imposed != null || info.proposed != null || (info.last && info.last.load_kg != null) ? ' sugg' : ''}" inputmode="decimal" autocomplete="off" data-v="kg" value="${esc(v.kg || '')}" placeholder="${esc(info.kgHint)}"></label>
<label>Reps<input class="set-input${info.planReps != null || (info.last && info.last.reps != null) ? ' sugg' : ''}" inputmode="numeric" autocomplete="off" data-v="reps" value="${esc(v.reps || '')}" placeholder="${esc(info.repsHint)}"></label>
<label>${S.scale}<select class="set-input" data-v="eff"><option value="">—</option>${effortOpts().map((o) => `<option value="${o}" ${String(v.eff || '').replace('.', ',') === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
<button class="check ${busy ? 'busy' : ''}" data-act="toggle-set" aria-label="${done ? 'Annuler la série' : 'Valider la série'}" aria-pressed="${done}">${CHECK}</button>
</div>
</div>`;
}
function viewRestBar() {
if (!S.rest || S.screen !== 'seance') return '';
return `<div class="rest-bar" id="rest-bar" role="timer" aria-live="off"><span class="t" id="rest-t">--:--</span><span class="l" id="rest-l">Repos</span><button data-act="rest-add">+30 s</button><button data-act="rest-skip">Passer</button></div>`;
}
let recapPrevBusy = false;
async function genRecapPreviews() {
const b = S.bilan; if (!b || recapPrevBusy || (S.recapPrev && S.recapPrev.at === b.at)) return; recapPrevBusy = true;
try { const [c1, c2] = await Promise.all([drawRecapCard(), drawRecapBand()]); if (S.recapPrev) { URL.revokeObjectURL(S.recapPrev.card); URL.revokeObjectURL(S.recapPrev.band); } S.recapPrev = { at: b.at, card: URL.createObjectURL(c1), band: URL.createObjectURL(c2) }; if (S.bilan === b && S.screen === 'seance') render(); } catch (e) { /* aperçu HTML conservé */ }
recapPrevBusy = false;
}
function viewBilan() {
const b = S.bilan; if (!S.recapPrev || S.recapPrev.at !== b.at) setTimeout(genRecapPreviews, 0);
const ex = b.exTon || [];
const max = Math.max(1, ...ex.map((x) => x.ton));
return `<div class="screen">
${S.recapPrev && S.recapPrev.at === b.at ? `<img class="${S.recapFmt === 'band' ? 'recap-band' : 'recap-card-img'}" id="recap-img" alt="Récap de la séance ${esc(b.name)}" src="${S.recapFmt === 'band' ? S.recapPrev.band : S.recapPrev.card}">` : ''}
<div class="recap mini" id="recap" role="img" aria-label="Récap de la séance ${esc(b.name)}" ${S.recapPrev && S.recapPrev.at === b.at ? 'hidden' : ''}>
<img class="recap-bg" src="${esc(recapBgSrc())}" alt="">
<div class="recap-shade"></div>
<div class="recap-in">
<div class="recap-brand">${LA_MARK}<span class="recap-la">COACHING</span></div>
<div class="recap-grow"></div>
<h1 class="recap-title">${esc(b.name)}</h1>
<div class="recap-min">
<div><strong>${recapDur(b.duration)}</strong><span>&nbsp;</span></div>
<div><strong>${b.done}</strong><span>Séries</span></div>
<div><strong>${fmt(b.reps || 0, 0)}</strong><span>Reps</span></div>
<div><strong>${fmt(Math.round(b.tonnage || 0), 0)}<small> kg</small></strong><span>Tonnage</span></div>
</div>
</div>
</div>
<div class="seg recap-fmt" role="group" aria-label="Format du récap"><button class="${S.recapFmt === 'band' ? '' : 'on'}" data-act="recap-fmt" data-f="card">▯ Carte</button><button class="${S.recapFmt === 'band' ? 'on' : ''}" data-act="recap-fmt" data-f="band">▭ Bandeau</button></div>
<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" data-act="recap-share" style="flex:1">${svg('M12 3v12M7 8l5-5 5 5M5 14v6h14v-6', 20, '#120E24')}Partager / enregistrer</button><button class="btn dark" data-act="recap-copy" style="flex:1">📋 Copier pour une story</button></div>
<span class="t-12 c-muted" style="text-align:center">Astuce story : touche « Copier », ouvre ta story Instagram puis appuie longtemps → « Coller » : le récap s’ajoute en petit par-dessus ta photo.</span>
<div class="card" style="padding:8px 16px;gap:0">${b.recap.map((r, i) => `<div class="col" style="padding:9px 0;${i ? 'border-top:1px solid var(--line)' : ''}"><span class="t-14 t-strong">${esc(r.name)}</span><span class="t-13 c-muted">${esc(r.sets || 'Pas de série notée')}</span>${r.note ? `<span class="t-13 c-soft" style="font-style:italic">${esc(r.note)}</span>` : ''}</div>`).join('')}</div>
<label class="field">Un mot sur la séance en général<textarea class="textarea" rows="3" id="final-note" placeholder="Ex. : bonne séance, légère gêne lombaire sur le RDL">${esc(b.note || '')}</textarea></label>
<button class="btn primary" data-act="save-final">Enregistrer et revenir à l’accueil</button>
</div>`;
}
const LA_L = 'M30 26V94H64', LA_A = 'M54 94L78 26L102 94', LA_X = 'M64 72H92';
const LA_MARK = `<svg class="la-mark" viewBox="24 20 84 80" aria-label="LA Coaching"><defs><linearGradient id="la-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3A1C7A"/><stop offset="1" stop-color="#140A2E"/></linearGradient><linearGradient id="la-s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#B8A6FF"/></linearGradient></defs><path d="${LA_L}" fill="none" stroke="url(#la-s)" stroke-width="9" stroke-linecap="square"/><path d="${LA_A}" fill="none" stroke="url(#la-s)" stroke-width="9"/><path d="${LA_X}" fill="none" stroke="url(#la-s)" stroke-width="9"/></svg>`;
const recapDur = (sec) => { const m = Math.round((sec || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
function exTonnage(sess) {
return sess.ex.map((e) => ({ name: e.name, ton: e.sets.reduce((a, s) => a + (s.doneRow ? (num(s.doneRow.load_kg) || 0) * (s.doneRow.reps || 0) : 0), 0) }))
.filter((x) => x.ton > 0).sort((a, b) => b.ton - a.ton).slice(0, 5);
}
let recapBgImg = null, recapBgFor = null;
const recapBgSrc = () => (S.recapBg && S.recapBg.recap_bg_url) || 'recap-bg.jpg';
const recapBgDefault = () => !(S.recapBg && S.recapBg.recap_bg_url);
function drawStayHard(x, dx, dy, w) {
const s = w / 281; const txt = 'STAY HARD'; const cx = dx + 141 * s, base = dy + 146 * s, target = 246 * s, sag = 9 * s, cap = 29 * s;
x.save(); x.textBaseline = 'alphabetic';
const fam = 'Didot, "Bodoni 72", "Bodoni MT", "Playfair Display", "Times New Roman", Georgia, serif';
let fs = cap * 1.4; x.font = `700 ${fs}px ${fam}`;
const m = x.measureText('H'); const asc = m.actualBoundingBoxAscent || fs * 0.7; fs = fs * cap / asc; x.font = `700 ${fs}px ${fam}`;
const ws = [...txt].map((ch) => x.measureText(ch).width); const tot = ws.reduce((a, v) => a + v, 0); const sx = target / tot;
const R = target * target / (8 * sag) + sag / 2;
const gr = x.createLinearGradient(cx - target / 2, 0, cx + target / 2, 0);
gr.addColorStop(0, '#9684EC'); gr.addColorStop(0.22, '#D8D0FF'); gr.addColorStop(0.5, '#F7F5FF'); gr.addColorStop(0.78, '#D8D0FF'); gr.addColorStop(1, '#9684EC');
let px = cx - target / 2;
[...txt].forEach((ch, i) => {
const w2 = ws[i] * sx; const mid = px + w2 / 2; const ddx = mid - cx; const ang = Math.asin(Math.max(-1, Math.min(1, ddx / R))); const by = base + (R - Math.sqrt(R * R - ddx * ddx));
if (ch !== ' ') { x.save(); x.translate(mid, by); x.rotate(ang); x.scale(sx, 1); x.shadowColor = 'rgba(150,132,236,.3)'; x.shadowBlur = 14 * s;
const gl = x.createLinearGradient((cx - target / 2 - mid) / sx, 0, (cx + target / 2 - mid) / sx, 0); [[0, '#9684EC'], [0.22, '#D8D0FF'], [0.5, '#F7F5FF'], [0.78, '#D8D0FF'], [1, '#9684EC']].forEach(([o, c2]) => gl.addColorStop(o, c2));
x.fillStyle = gl; x.fillText(ch, -ws[i] / 2, 0); x.restore(); }
px += w2;
});
x.restore();
}
function drawBgImg(x, img, dx, dy, w, h) {
x.imageSmoothingQuality = 'high'; x.drawImage(img, dx, dy, w, h);
if (!recapBgDefault()) return;
const s = w / 281; x.save(); x.fillStyle = 'rgb(11,8,25)';
for (let i = 6; i >= 0; i--) { x.globalAlpha = i ? 0.22 : 1; const p = i * 3 * s; x.beginPath(); x.roundRect(dx + 8 * s - p, dy + 104 * s - p, 268 * s + 2 * p, 68 * s + 2 * p, 10 * s + p); x.fill(); }
x.restore(); drawStayHard(x, dx, dy, w);
}
function loadRecapBg() {
const src = recapBgSrc();
if (recapBgImg && recapBgFor === src) return Promise.resolve(recapBgImg);
return new Promise((res) => {
const i = new Image(); if (/^https?:/.test(src)) i.crossOrigin = 'anonymous';
i.onload = () => { recapBgImg = i; recapBgFor = src; res(i); };
i.onerror = () => { if (src !== 'recap-bg.jpg') { const j = new Image(); j.onload = () => { recapBgImg = j; recapBgFor = src; res(j); }; j.onerror = () => res(null); j.src = 'recap-bg.jpg'; } else res(null); };
i.src = src;
});
}
async function loadRecapBgSetting() { try { const { data } = await sb.from('coach_settings').select('recap_bg_url,recap_bg_path,avatar_url,avatar_path,chat_bg_url,chat_bg_path').limit(1).maybeSingle(); S.recapBg = data || null; } catch (e) { S.recapBg = null; } }
function viewRecapBgCard() {
const custom = S.recapBg && S.recapBg.recap_bg_url;
return `<div class="card"><h2>📸 Photo du récap de séance</h2>
<span class="t-13 c-muted">C’est l’image en fond du récap que tes élèves voient en fin de séance et partagent (et de leur récap du mois). Change-la quand tu veux : elle est mise à jour pour tous tes élèves.</span>
<div class="bg-prev"><img src="${esc(custom ? recapBgSrc() : 'recap-bg-hd.jpg')}" alt="Photo actuelle du récap"><span class="bg-tag">${custom ? 'Ta photo' : 'Photo d’origine'}</span></div>
<span class="t-12 c-muted">Conseil : une photo verticale, le sujet dans le haut de l’image (le bas est recouvert par les chiffres de la séance).</span>
<div class="row" style="gap:8px;flex-wrap:wrap"><label class="btn primary small" style="cursor:pointer">Changer la photo<input type="file" accept="image/*" data-bg-file hidden></label>${custom ? '<button class="btn dark small" data-act="bg-reset">Remettre la photo d’origine</button>' : ''}</div>
</div>`;
}
function viewChatBgCard() {
const u = S.recapBg && S.recapBg.chat_bg_url;
return `<div class="card"><h2>💬 Fond de la discussion</h2>
<span class="t-13 c-muted">L’image affichée derrière les messages, dans Messages chez tes élèves. Elle est assombrie pour que les messages restent lisibles.</span>
${u ? `<div class="bg-prev" style="max-width:180px"><img src="${esc(u)}" alt="Fond actuel de la discussion"></div>` : ''}
<div class="row" style="gap:8px;flex-wrap:wrap"><label class="btn primary small" style="cursor:pointer">${u ? 'Changer le fond' : 'Choisir une image'}<input type="file" accept="image/*" data-chatbg-file hidden></label>${u ? '<button class="btn dark small" data-act="chatbg-reset">Retirer le fond</button>' : ''}</div>
<span class="t-12 c-muted">Conseil : une image verticale (format téléphone).</span></div>`;
}
async function uploadChatBg(file) {
if (!file || !/^image\//.test(file.type)) { toast('Choisis une image.', true); return; }
toast('Envoi de l’image…');
try {
const bmp = await new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = rej; i.src = u; });
const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
const uid = S.user.id; const path = `${uid}/chatbg-${Date.now()}.jpg`;
const up = await sb.storage.from('branding').upload(path, blob, { contentType: 'image/jpeg', upsert: false }); if (up.error) throw up.error;
const url = sb.storage.from('branding').getPublicUrl(path).data.publicUrl;
const old = S.recapBg && S.recapBg.chat_bg_path;
await q(sb.from('coach_settings').upsert({ coach_id: uid, chat_bg_url: url, chat_bg_path: path, updated_at: new Date().toISOString() }, { onConflict: 'coach_id' }));
S.recapBg = { ...(S.recapBg || {}), chat_bg_url: url, chat_bg_path: path };
if (old && old !== path) sb.storage.from('branding').remove([old]).catch(() => null);
toast('Fond de la discussion enregistré ✓'); render();
} catch (e) { console.error(e); toast('Impossible d’envoyer l’image, réessaie.', true); }
}
document.addEventListener('change', (ev) => { const t = ev.target; if (t.matches && t.matches('[data-chatbg-file]') && t.files && t.files[0]) { uploadChatBg(t.files[0]); t.value = ''; } });
function viewAvatarCard() {
const u = S.recapBg && S.recapBg.avatar_url;
return `<div class="card"><h2>🧑 Ma photo de profil</h2>
<span class="t-13 c-muted">Elle s’affiche en haut de la conversation quand tes élèves t’écrivent dans Messages.</span>
<div class="row" style="gap:14px;align-items:center">${u ? `<img class="coach-av" src="${esc(u)}" alt="Ta photo de profil" style="width:72px;height:72px">` : '<span class="num-badge" style="width:72px;height:72px;border-radius:36px;color:#B8A6FF;font-size:22px">LA</span>'}<label class="btn primary small" style="cursor:pointer">${u ? 'Changer la photo' : 'Choisir une photo'}<input type="file" accept="image/*" data-av-file hidden></label></div>
<span class="t-12 c-muted">La photo est recadrée en carré au centre, puis affichée en rond.</span></div>`;
}
async function uploadAvatar(file) {
if (!file || !/^image\//.test(file.type)) { toast('Choisis une image.', true); return; }
toast('Envoi de la photo…');
try {
const bmp = await new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = rej; i.src = u; });
const side = Math.min(bmp.width, bmp.height); const c = document.createElement('canvas'); c.width = c.height = 320;
c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 320, 320);
const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
const uid = S.user.id; const path = `${uid}/avatar-${Date.now()}.jpg`;
const up = await sb.storage.from('branding').upload(path, blob, { contentType: 'image/jpeg', upsert: false }); if (up.error) throw up.error;
const url = sb.storage.from('branding').getPublicUrl(path).data.publicUrl;
const old = S.recapBg && S.recapBg.avatar_path;
await q(sb.from('coach_settings').upsert({ coach_id: uid, avatar_url: url, avatar_path: path, updated_at: new Date().toISOString() }, { onConflict: 'coach_id' }));
S.recapBg = { ...(S.recapBg || {}), avatar_url: url, avatar_path: path };
if (old && old !== path) sb.storage.from('branding').remove([old]).catch(() => null);
toast('Photo de profil enregistrée ✓'); render();
} catch (e) { console.error(e); toast('Impossible d’envoyer la photo, réessaie.', true); }
}
document.addEventListener('change', (ev) => { const t = ev.target; if (t.matches && t.matches('[data-av-file]') && t.files && t.files[0]) { uploadAvatar(t.files[0]); t.value = ''; } });
async function uploadRecapBg(file) {
if (!file || !/^image\//.test(file.type)) { toast('Choisis une image.', true); return; }
toast('Envoi de la photo…');
try {
const bmp = await new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = rej; i.src = u; });
const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86));
const uid = S.user.id; const path = `${uid}/recap-${Date.now()}.jpg`;
const up = await sb.storage.from('branding').upload(path, blob, { contentType: 'image/jpeg', upsert: false }); if (up.error) throw up.error;
const url = sb.storage.from('branding').getPublicUrl(path).data.publicUrl;
const old = S.recapBg && S.recapBg.recap_bg_path;
await q(sb.from('coach_settings').upsert({ coach_id: uid, recap_bg_url: url, recap_bg_path: path, updated_at: new Date().toISOString() }, { onConflict: 'coach_id' }));
S.recapBg = { ...(S.recapBg || {}), recap_bg_url: url, recap_bg_path: path }; recapBgImg = null;
if (old && old !== path) sb.storage.from('branding').remove([old]).catch(() => null);
toast('Nouvelle photo du récap enregistrée ✓'); render();
} catch (e) { console.error(e); toast('Impossible d’envoyer la photo, réessaie.', true); }
}
document.addEventListener('change', (ev) => { if (ev.target && ev.target.id === 'ipf-status' && S.coach && S.coach.ipForm) { ipReadForm(); render(); } });
document.addEventListener('change', (ev) => { const t = ev.target; if (t.matches && t.matches('[data-bg-file]') && t.files && t.files[0]) { uploadRecapBg(t.files[0]); t.value = ''; } });
async function drawRecap(fmt) { return (fmt || S.recapFmt) === 'band' ? drawRecapBand() : drawRecapCard(); }
function drawLAMark(x, lx, ly, L) {
x.save(); x.translate(lx, ly); x.scale(L / 120, L / 120);
const ls = x.createLinearGradient(0, 0, 120, 120); ls.addColorStop(0, '#FFFFFF'); ls.addColorStop(1, '#B8A6FF');
x.lineWidth = 9; x.lineJoin = 'miter'; x.strokeStyle = ls; x.lineCap = 'square'; x.stroke(new Path2D(LA_L)); x.lineCap = 'butt'; x.stroke(new Path2D(LA_A)); x.stroke(new Path2D(LA_X));
x.restore();
}
async function drawRecapBand() {
const b = S.bilan; const W = 1080, H = 560, M = 48, RAD = 40;
const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
try { await document.fonts.ready; } catch (e) { /* polices par défaut */ }
x.save(); x.beginPath(); x.roundRect(0, 0, W, H, RAD); x.clip();
x.fillStyle = '#0B0918'; x.fillRect(0, 0, W, H);
const img = await loadRecapBg();
if (img) { const r = Math.max(W / img.width, H / img.height); const w = img.width * r, h = img.height * r; const oy = Math.min(0, Math.max(H - h, 150 - h * 0.26)); drawBgImg(x, img, (W - w) / 2, oy, w, h); }
const g = x.createLinearGradient(0, 0, 0, H);
g.addColorStop(0, 'rgba(11,9,24,.3)'); g.addColorStop(0.32, 'rgba(11,9,24,.05)'); g.addColorStop(0.55, 'rgba(11,9,24,.7)'); g.addColorStop(0.75, 'rgba(11,9,24,.95)'); g.addColorStop(1, 'rgba(11,9,24,.98)');
x.fillStyle = g; x.fillRect(0, 0, W, H);
const sp = (v) => { if ('letterSpacing' in x) x.letterSpacing = v; };
x.textBaseline = 'alphabetic';
const L = 68; drawLAMark(x, M - L * 0.25, 30, L);
x.fillStyle = '#F4F2FB'; x.font = '600 19px Montserrat, Inter, sans-serif'; sp('7px'); x.fillText('COACHING', M - L * 0.25 + L * 0.9 + 14, 30 + L * 0.783); sp('0px');
const stats = [[recapDur(b.duration), ''], [String(b.done), 'SÉRIES'], [fmt(b.reps || 0, 0), 'REPS'], [fmt(Math.round(b.tonnage || 0), 0) + ' kg', 'TONNAGE']];
const colW = (W - 2 * M) / 4; const baseY = H - 78;
stats.forEach((st, i) => {
const sx = M + i * colW; let fs = 54; x.font = `700 ${fs}px "Space Grotesk", Inter, sans-serif`;
while (x.measureText(st[0]).width > colW - 16 && fs > 30) { fs -= 2; x.font = `700 ${fs}px "Space Grotesk", Inter, sans-serif`; }
x.fillStyle = '#F4F2FB'; x.fillText(st[0], sx, baseY);
x.fillStyle = 'rgba(244,242,251,.6)'; x.font = '600 18px Inter, sans-serif'; sp('4px'); x.fillText(st[1], sx, baseY + 36); sp('0px');
});
x.fillStyle = '#F4F2FB'; let fs = 74; x.font = `700 ${fs}px "Space Grotesk", Inter, sans-serif`;
while (x.measureText(b.name).width > W - 2 * M && fs > 40) { fs -= 2; x.font = `700 ${fs}px "Space Grotesk", Inter, sans-serif`; }
x.fillText(b.name, M, baseY - 92);
x.restore();
return new Promise((res) => c.toBlob(res, 'image/png'));
}
async function drawRecapCard() {
const b = S.bilan; const W = 900, H = 1200, M = 56, RAD = 46;
const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
try { await document.fonts.ready; } catch (e) { /* polices par défaut */ }
x.save(); x.beginPath(); x.roundRect(0, 0, W, H, RAD); x.clip();
x.fillStyle = '#0B0918'; x.fillRect(0, 0, W, H);
const img = await loadRecapBg();
if (img) { const r = Math.max(W / img.width, H / img.height); const w = img.width * r, h = img.height * r; drawBgImg(x, img, (W - w) / 2, (H - h) / 2 - H * 0.06, w, h); }
const g = x.createLinearGradient(0, 0, 0, H);
g.addColorStop(0, 'rgba(11,9,24,.5)'); g.addColorStop(0.16, 'rgba(11,9,24,0)'); g.addColorStop(0.5, 'rgba(11,9,24,0)'); g.addColorStop(0.74, 'rgba(11,9,24,.8)'); g.addColorStop(1, 'rgba(11,9,24,.97)');
x.fillStyle = g; x.fillRect(0, 0, W, H);
const L = 84, lx = M - L * 0.25, ly = M - 14;
drawLAMark(x, lx, ly, L);
x.textBaseline = 'alphabetic';
const sp = (v) => { if ('letterSpacing' in x) x.letterSpacing = v; };
x.fillStyle = '#F4F2FB'; x.font = '600 22px Montserrat, Inter, sans-serif'; sp('8px'); x.fillText('COACHING', lx + L * 0.9 + 16, ly + L * 0.783); sp('0px');
const stats = [[recapDur(b.duration), ''], [String(b.done), 'SÉRIES'], [fmt(b.reps || 0, 0), 'REPS'], [fmt(Math.round(b.tonnage || 0), 0) + ' kg', 'TONNAGE']];
const colW = (W - 2 * M) / 4; const baseY = H - 104;
stats.forEach((st, i) => {
const sx = M + i * colW; let fs = 54; x.font = `700 ${fs}px "Space Grotesk", Inter, sans-serif`;
while (x.measureText(st[0]).width > colW - 14 && fs > 30) { fs -= 2; x.font = `700 ${fs}px "Space Grotesk", Inter, sans-serif`; }
x.fillStyle = '#F4F2FB'; x.fillText(st[0], sx, baseY);
x.fillStyle = 'rgba(244,242,251,.6)'; x.font = '600 19px Inter, sans-serif'; sp('4px'); x.fillText(st[1], sx, baseY + 40); sp('0px');
});
let y = baseY - 96;
x.fillStyle = '#F4F2FB'; x.font = '700 76px "Space Grotesk", Inter, sans-serif';
const tl = wrapText(x, b.name, W - 2 * M).slice(0, 2); for (let i = tl.length - 1; i >= 0; i--) { x.fillText(tl[i], M, y); y -= 84; }
x.restore();
return new Promise((res) => c.toBlob(res, 'image/png'));
}
async function copyRecap(el) {
if (!S.bilan) return; el.disabled = true;
try {
if (!navigator.clipboard || !window.ClipboardItem) throw new Error('clipboard');
await navigator.clipboard.write([new ClipboardItem({ 'image/png': drawRecap() })]);
toast('Récap copié : colle-le dans ta story 📋');
} catch (e) { toast('Copie impossible ici : utilise « Partager / enregistrer ».', true); }
el.disabled = false;
}
function wrapText(x, txt, max) {
const words = String(txt || '').split(/\s+/); const lines = []; let cur = '';
words.forEach((w) => { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; });
if (cur) lines.push(cur); return lines.slice(0, 3);
}
function clip(x, txt, max) { let t = String(txt); while (t.length > 3 && x.measureText(t).width > max) t = t.slice(0, -2); return t === String(txt) ? t : t + '…'; }
async function shareRecap(el) {
if (!S.bilan) return;
el.disabled = true;
try {
const blob = await drawRecap();
const name = 'recap-' + norm(S.bilan.name).replace(/[^a-z0-9]+/g, '-') + '-' + isoDay(new Date()) + '.png';
const file = new File([blob], name, { type: 'image/png' });
if (navigator.canShare && navigator.canShare({ files: [file] })) {
try { await navigator.share({ files: [file], title: 'Ma séance : ' + S.bilan.name }); } catch (e) { /* partage annulé */ }
} else {
const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
toast('Image enregistrée');
}
} catch (e) { console.error(e); toast('Impossible de créer l’image, réessaie.', true); }
el.disabled = false;
}
/* ----- pas : synchro avec l'app Santé (raccourci iPhone) ----- */
const STEPS_FN = 'https://bqqzplmhiddceseteeud.supabase.co/functions/v1/steps';
const stepsUrl = () => (S.stepsToken ? `${STEPS_FN}?t=${S.stepsToken}&s=` : '');
function stepsSyncLine() {
const last = Object.values(S.logs || {}).map((r) => r.steps_synced_at).filter(Boolean).sort().pop();
if (last && Date.now() - new Date(last) < 3 * 864e5) return `<button class="tap row between sync-ok" data-act="go" data-to="sante"><span class="t-13">📲 Synchronisé avec Santé ✓ <span class="c-muted">· dernier envoi ${dtFr(last)}</span></span><span class="c-muted">›</span></button>`;
return `<button class="btn dark small" data-act="go" data-to="sante" style="align-self:flex-start">📲 Remplir automatiquement avec l’app Santé (iPhone)</button>`;
}
function viewSante() {
if (S.stepsToken === undefined) { S.stepsToken = null; sb.rpc('my_steps_token').then(({ data }) => { S.stepsToken = data || ''; render(); }).catch(() => { S.stepsToken = ''; render(); }); }
const url = stepsUrl();
const st = (n, t, b) => `<div class="sante-st"><span class="sante-n">${n}</span><div class="col grow"><span class="t-15 t-strong">${t}</span><span class="t-14 sante-b">${b}</span></div></div>`;
return `<div class="screen">
<button class="link-btn c-muted" data-act="go" data-to="semaine" style="align-self:flex-start">‹ Retour à ma semaine</button>
<div class="head"><span class="kicker">iPhone · 5 minutes, une seule fois</span><h1 class="lg">Tes pas depuis l’app Santé</h1><span class="sub">Un raccourci envoie chaque soir tes pas du jour à l’appli. Ensuite, tu n’as plus rien à faire.</span></div>
<div class="card"><h2>1. Ton lien personnel</h2><span class="t-13 c-muted">Il ne sert qu’à envoyer tes pas. Ne le partage pas.</span>
${url ? `<input class="input" id="sante-url" readonly value="${esc(url)}" aria-label="Ton lien personnel"><button class="btn primary" data-act="sante-copy">Copier mon lien</button>` : '<p class="empty" style="margin:0">Chargement de ton lien…</p>'}</div>
<div class="card sante"><h2>2. Crée le raccourci</h2>
${st(1, 'Ouvre l’app Raccourcis', 'Onglet <b>Raccourcis</b>, touche <b>+</b> en haut à droite. Renomme-le <b>« Pas coaching »</b>.')}
${st(2, 'Ajoute « Rechercher des échantillons de santé »', 'Touche le type et choisis <b>Steps</b> (nombre de pas). Touche <b>« est dans les derniers 7 jours »</b> et choisis <b>« est aujourd’hui »</b>. Mets <b>Grouper par</b> sur <b>Jour</b>.')}
${st(3, 'Ajoute « Calculer des statistiques »', 'Elle s’affiche « Calculer l’opération ». Choisis <b>Somme</b> de <b>Échantillons de Santé</b>.')}
${st(4, 'Ajoute « Texte »', 'Colle ton lien dans le bloc. Puis, dans la barre au-dessus du clavier, touche <b>📊 Somme</b> pour l’ajouter juste après <b>s=</b>. Ne tape pas le mot : c’est une étiquette avec une icône.')}
${st(5, 'Ajoute « Obtenir le contenu de l’URL »', 'Il se place sous « Texte » et doit afficher <b>Texte</b>.')}
${st(6, 'Teste', 'Touche <b>▶︎</b> en bas à droite et autorise l’accès à Santé. Tu dois voir « OK … pas enregistrés ✅ ».')}
</div>
<div class="card sante"><h2>3. Rends-le automatique</h2>
${st(1, 'Onglet Automatisation', 'Touche <b>+</b> (ou <b>Nouvelle automatisation</b>), puis <b>Heure de la journée</b>.')}
${st(2, 'Tous les soirs à 22 h', 'Choisis <b>22:00</b>, <b>Quotidien</b>, et coche <b>Exécuter immédiatement</b>.')}
${st(3, 'Choisis ton raccourci', 'Sélectionne <b>« Pas coaching »</b>. C’est fini !')}
</div>
<div class="card flat"><span class="t-13 c-muted" style="line-height:1.5">Bon à savoir : si ton téléphone est éteint à 22 h, les pas de ce jour-là ne partent pas. Tu peux toujours les noter à la main dans « Pas de la semaine ». Tu peux aussi lancer le raccourci toi-même à tout moment : il met à jour les pas du jour.</span></div>
</div>`;
}
/* ----- semaine suivante (publiée, disponible à partir du lundi) ----- */
const dateLong = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const REST_TXT = 'Pas d’entraînement prévu : ton corps récupère et progresse aussi pendant le repos. Dors bien, mange bien, bouge un peu (marche, mobilité). Continue ta pesée le matin et ton check-in du dimanche.';
function restCard(p, next) {
const journal = next ? '' : `<label class="field" style="margin-top:6px"><span class="t-14 t-strong">📝 Ce que tu as fait cette semaine</span><span class="t-12 c-muted">Facultatif : marche, sport, mobilité, ressenti… Lucas le voit.</span><textarea class="textarea" rows="4" data-restnote="${p.id}" placeholder="Ex. : lundi 45 min de marche, mercredi foot avec des potes, bien dormi, plus de courbatures…">${esc(S.restNote && S.restNote.pid === p.id ? S.restNote.body : '')}</textarea><span class="t-12 c-muted" id="rest-note-st" role="status"></span></label>`;
return `<div class="card rest-card" style="background:linear-gradient(135deg,rgba(111,211,160,.16),rgba(111,211,160,.04));border:1px solid rgba(111,211,160,.35)"><span class="kicker" style="color:#6FD3A0">${next ? 'Semaine suivante · ' : ''}${esc(p.week_label)}${next && p.starts_on ? ' · à partir de ' + dateLong(p.starts_on) : ''}</span><h2 style="margin:2px 0 0">🌴 Semaine de pause</h2><span class="t-14" style="line-height:1.5">${REST_TXT}</span>${journal}</div>`;
}
let restNoteT = null;
document.addEventListener('input', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-restnote]')) return;
const pid = t.dataset.restnote; const v = t.value; S.restNote = { pid, body: v };
const st = document.getElementById('rest-note-st'); if (st) st.textContent = '…';
clearTimeout(restNoteT); restNoteT = setTimeout(() => {
q(sb.from('student_week_notes').upsert({ program_id: pid, student_id: S.me.id, body: v.trim() ? v : null, updated_at: new Date().toISOString() }, { onConflict: 'program_id' }), true)
.then(() => { const e = document.getElementById('rest-note-st'); if (e) e.textContent = 'Enregistré ✓'; }).catch(() => { const e = document.getElementById('rest-note-st'); if (e) e.textContent = 'Pas enregistré (connexion ?)'; });
}, 800);
});
function nextWeekCard(compact) {
const n = S.next; if (!n) return '';
const when = dateLong(n.starts_on);
if (n.is_rest) return compact ? `<button class="tap card row next-card" data-act="go" data-to="semaine" style="flex-direction:row"><span style="font-size:24px">🌴</span><span class="col grow"><span class="t-14 t-strong">Semaine ${esc(n.week_label)} : semaine de pause</span><span class="t-13 c-muted">À partir de ${when} · récupération</span></span><span class="c-lilac">→</span></button>` : restCard(n, true);
if (compact) return `<button class="tap card row next-card" data-act="go" data-to="semaine" style="flex-direction:row"><span style="font-size:24px">📅</span><span class="col grow"><span class="t-14 t-strong">Ta semaine ${esc(n.week_label)} est prête</span><span class="t-13 c-muted">Découvre-la dès maintenant · séances à lancer à partir de ${when}</span></span><span class="c-lilac">→</span></button>`;
return `<div class="card next-card"><div class="row between" style="gap:8px;align-items:flex-start"><span class="col"><span class="kicker">Semaine suivante · ${esc(n.week_label)}${n.block_week ? ` · Semaine ${n.block_week} / ${cycLen(n)}` : ''}</span><h2 style="margin:2px 0 0">Disponible ${when}</h2></span><span class="tag todo">🔒 À partir de lundi</span></div>
<span class="t-13 c-muted">Tu peux déjà regarder ce qui t’attend. Les séances se lancent à partir de ${when}.</span>
${(S.nextSessions || []).map((x) => { const open = S.nextOpen === x.id; return `<button class="tap row between next-sess" data-act="next-open" data-id="${x.id}" aria-expanded="${open}"><span class="col"><span class="t-14 t-strong">${esc(x.name)}</span><span class="t-12 c-muted">${x.ex.length} exercice${x.ex.length > 1 ? 's' : ''} · ${x.setsTotal} série${x.setsTotal > 1 ? 's' : ''}</span></span><span class="row" style="gap:8px;align-items:center">${anaMini(x)}<span class="c-muted">${open ? '▲' : '▼'}</span></span></button>${open ? `<div class="next-ex">${x.ex.map((e) => { const l = (e.lines || [])[0] || (e.sets[0] && e.sets[0].line) || {}; return `<div class="row between"><span class="t-13">${esc(e.name)}</span><span class="t-12 c-muted">${e.sets.filter((z) => !z.extra).length} × ${esc(l.reps || '')}</span></div>`; }).join('')}<button class="btn dark small" data-act="next-view" data-id="${x.id}" style="margin-top:8px;align-self:flex-start">Voir la séance en détail →</button></div>` : ''}`; }).join('')}
</div>`;
}
/* ----- accueil : à faire aujourd'hui ----- */
function todayCard(nx, allDone) {
const it = []; const dow = (new Date().getDay() + 6) % 7; const today = isoDay(new Date());
const doneToday = S.sessions.filter((x) => { const d = S.done[x.id]; return d && d.performed_at && isoDay(new Date(d.performed_at)) === today && (d.duration_s != null || sessStats(x).status === 'Fait'); });
if (S.cur && S.cur.is_rest && !S.sessions.length) it.push({ done: !!(S.restNote && S.restNote.body && S.restNote.body.trim()), t: '🌴 Semaine de pause', sub: S.restNote && S.restNote.body && S.restNote.body.trim() ? 'Ta semaine est notée, merci 👍' : 'Note ce que tu as fait (marche, sport, ressenti)', go: 'semaine' });
else if (!S.run && doneToday.length) it.push({ done: true, t: `Séance du jour : ${doneToday.map((x) => esc(x.name)).join(' + ')}` });
else if (!S.run) {
if (nx) it.push({ done: false, t: `Séance : ${esc(nx.name)}`, sub: `${nx.ex.length} exercices · ${nx.setsTotal} séries${sessStats(nx).status === 'En cours' ? ' · à terminer' : ''}`, btn: `<button class="btn primary small" data-act="open-session" data-id="${nx.id}">${sessStats(nx).status === 'En cours' ? 'Reprendre' : 'Lancer'}</button>` });
else if (allDone) it.push({ done: true, t: 'Toutes tes séances de la semaine' });
}
if (S.bw) {
const cur = S.bw.find((x) => x.day === today);
if (cur) it.push({ done: true, t: `Pesée à jeun · ${fmt(num(cur.weight))} kg` });
else it.push({ done: false, t: 'Pesée à jeun <span class="c-muted" style="font-weight:500">· facultatif</span>', sub: 'Le matin, avant de manger', act: 'bw-open', extra: S.bwOpen ? `<form class="today-bw" data-form="bw" novalidate><input class="input grow" name="weight" inputmode="decimal" placeholder="ex. 78,4" aria-label="Poids à jeun en kg"><button class="btn primary small" type="submit">Enregistrer</button><div class="err" id="bw-err" role="alert"></div></form>` : '' });
}
if (S.ci) {
const wk = ciTarget(); const done = S.ci.some((x) => x.week_start === wk);
if (wk !== curWeek() && !done) it.push({ done: false, t: 'Check-in de la semaine dernière', sub: 'En retard, 30 secondes', go: 'checkin' });
else if (dow === 6) it.push(done ? { done: true, t: 'Check-in de la semaine' } : { done: false, t: 'Check-in de la semaine', sub: 'C’est dimanche, 30 secondes', go: 'checkin' });
}
if (S.photos && dow === 6) { const n = S.photos.filter((r) => r.week_start === curWeek()).length; it.push(n >= 6 ? { done: true, t: 'Bilan photo de la semaine' } : { done: false, t: 'Bilan photo de la semaine', sub: `${n} / 6 photos`, go: 'photos' }); }
if (S.meas && !S.meas.some((m) => m.month === curMonth())) it.push({ done: false, t: `Mensurations de ${monthFr(curMonth()).split(' ')[0]}`, sub: new Date().getDate() <= 7 ? 'C’est le début du mois : 2 minutes' : 'À faire dès que possible (prévu en début de mois)', go: 'progres' });
if (S.myAth && !S.myAth.student_filled_at) it.push({ done: false, t: 'Ta fiche athlète', sub: '1 minute, une seule fois', go: 'compte' });
const ps = S.me ? pushStatus() : 'unsupported';
if ((ps === 'off' || ps === 'ios-install') && !store.get('lac_push_hide_' + S.me.id)) it.push({ done: false, t: 'Activer les notifications', sub: ps === 'ios-install' ? 'Sur iPhone : installe d’abord l’appli' : 'Programme prêt, messages, rappels', ...(ps === 'off' ? { btn: '<button class="btn dark small" data-act="push-on">Activer</button>' } : { go: 'compte' }) });
if (!it.length) return '';
const n = it.filter((x) => x.done).length;
return `<div class="card today"><div class="row between"><h2>À faire aujourd’hui</h2><span class="t-13 c-muted">${n} / ${it.length} fait${n > 1 ? 's' : ''}</span></div>
<div class="today-bar"><i style="width:${Math.round(n / it.length * 100)}%"></i></div>
${it.map((x) => { const inner = `<span class="today-ck ${x.done ? 'on' : ''}" aria-hidden="true">${x.done ? '✓' : ''}</span><span class="col grow"><span class="t-14 ${x.done ? 'today-done' : 't-strong'}">${x.t}</span>${x.sub && !x.done ? `<span class="t-12 c-muted">${x.sub}</span>` : ''}</span>`;
if (x.done || x.btn) return `<div class="today-it">${inner}${x.btn || ''}</div>`;
return `<button class="tap today-it" ${x.act ? `data-act="${x.act}"` : `data-act="go" data-to="${x.go}"`}>${inner}<span class="c-lilac">${x.act ? (S.bwOpen ? '▲' : '+') : '→'}</span></button>${x.extra || ''}`; }).join('')}
</div>`;
}
/* ----- premier lancement guidé ----- */
function viewOnb() {
const i = S.onb || 0; const ps = pushStatus();
const P = [
{ e: '👋', t: 'Bienvenue dans ton appli', b: '<p>Ici tu retrouves ton programme chaque semaine, tu notes tes séances et tu suis tes progrès.</p><p>Lucas voit tout ce que tu notes et adapte ton suivi.</p>' },
{ e: '🏋️', t: 'Pendant la séance', b: '<ul><li>Lance ta séance depuis l’accueil</li><li>Note la charge et les répétitions de chaque série, puis valide ✓</li><li>Le chrono de repos démarre tout seul</li><li>« Disques & échauffement » t’aide à charger la barre</li></ul>' },
{ e: '🗓️', t: 'Ta routine', b: '<ul><li>⚖️ Pèse-toi le matin à jeun, le plus souvent possible</li><li>🗒️ Le dimanche : ton check-in (sommeil, stress, nutrition, énergie)</li><li>📸 Le dimanche : ton bilan photo</li><li>📏 Chaque début de mois : tes mensurations</li></ul><p>Tout est rappelé dans « À faire aujourd’hui » sur l’accueil.</p>' },
{ e: '🔔', t: 'Reste au courant', b: `<p>Active les notifications pour savoir quand ton programme est prêt, quand Lucas t’écrit, et pour le rappel du check-in.</p>${ps === 'off' ? '<button class="btn dark" data-act="push-on" style="width:100%">Activer les notifications</button>' : (ps === 'on' ? '<p class="c-lilac">Notifications activées ✓</p>' : (ps === 'ios-install' ? '<p class="t-13 c-muted">Sur iPhone : dans Safari, touche Partager puis « Sur l’écran d’accueil », et ouvre l’appli depuis l’icône.</p>' : ''))}` }
];
const p = P[i];
return `<div class="onb" role="dialog" aria-modal="true" aria-label="Découverte de l’appli">
<div class="onb-top"><span>${i + 1} / 4</span>${i < 3 ? '<button class="link-btn c-muted" data-act="onb-done">Passer</button>' : ''}</div>
<div class="onb-e" aria-hidden="true">${p.e}</div><h1 class="onb-t">${p.t}</h1><div class="onb-b">${p.b}</div>
<div class="onb-dots">${P.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
<div class="row" style="gap:10px">${i ? '<button class="btn dark" data-act="onb-prev" style="flex:1">Retour</button>' : ''}<button class="btn primary" data-act="${i < 3 ? 'onb-next' : 'onb-done'}" style="flex:2">${i < 3 ? 'Suivant' : 'C’est parti 💪'}</button></div>
</div>`;
}
/* ----- coach : invitation & à surveiller ----- */
async function loadAuth() { const { data } = await sb.rpc('coach_students_auth'); S.coach.auth = {}; (data || []).forEach((r) => { S.coach.auth[r.student_id] = r; }); }
function inviteCard(stu) {
const a = (S.coach.auth || {})[stu.id]; if (!a) { if (!S.coach.auth) loadAuth().then(render).catch(() => {}); return ''; }
const never = !a.last_sign_in_at;
return `<div class="card row between" style="flex-direction:row;gap:12px;flex-wrap:wrap;align-items:center"><span class="col"><span class="t-14 t-strong">${esc(a.email || 'Pas d’adresse e-mail')}</span><span class="t-12" style="color:${never ? '#F0997B' : '#A9A3C4'}">${never ? 'Jamais connecté' : 'Dernière connexion : ' + dtFr(a.last_sign_in_at)}</span></span>${a.email ? `<button class="btn ${never ? 'primary' : 'dark'} small" data-act="invite" data-stu="${stu.id}">📩 ${never ? 'Envoyer l’invitation' : 'Renvoyer un lien de connexion'}</button>` : ''}</div>`;
}
async function loadWatch() {
const C = S.coach; const ids = C.students.map((s) => s.id); if (!ids.length) { C.watch = []; return; }
const since7 = new Date(Date.now() - 7 * 864e5).toISOString(); const since14 = isoDay(new Date(Date.now() - 14 * 864e5));
const [, dss, cis, pains, progs] = await Promise.all([
loadAuth().catch(() => { C.auth = C.auth || {}; }),
q(sb.from('done_sessions').select('student_id,performed_at,duration_s').in('student_id', ids).not('duration_s', 'is', null).order('performed_at', { ascending: false }).limit(500), true).catch(() => []),
q(sb.from('checkins').select('*').in('student_id', ids).gte('week_start', since14).order('week_start', { ascending: false }), true).catch(() => []),
q(sb.from('remarks').select('id,done_session_id,exercise,body,created_at').eq('is_pain', true).gte('created_at', since7).order('created_at', { ascending: false }), true).catch(() => []),
q(sb.from('programs').select('student_id,status,publish_at').in('student_id', ids).eq('archived', false), true).catch(() => [])
]);
if (!C.pay) { try { const [plans, pays] = await Promise.all([q(sb.from('billing_plans').select('*'), true), q(sb.from('payments').select('*'), true)]); C.pay = { plans: plans || [], pays: (pays || []).filter((p) => p.month) }; } catch (e) { /* sans paiements */ } }
const pIds = [...new Set((pains || []).map((r) => r.done_session_id))];
const pDs = pIds.length ? (await q(sb.from('done_sessions').select('id,student_id').in('id', pIds), true).catch(() => [])) || [] : [];
const W = []; const nick = (id) => esc((C.students.find((s) => s.id === id) || {}).nickname || '');
const now = Date.now(); const dom = new Date().getDate();
(pains || []).forEach((r) => { const d = pDs.find((x) => x.id === r.done_session_id); if (!d) return; W.push({ k: 'pain', ic: '⚠️', tone: 'red', stu: d.student_id, t: `${nick(d.student_id)} · douleur signalée`, sub: `${esc(r.exercise || '')}${r.exercise ? ' : ' : ''}${esc(String(r.body || '').slice(0, 90))} · ${dtFr(r.created_at)}`, btn: 'Voir la séance', ds: r.done_session_id }); });
C.students.forEach((s) => {
const a = (C.auth || {})[s.id]; const hasProg = (progs || []).some((p) => p.student_id === s.id && weekStatus(p).key === 'pub');
if (a && !a.last_sign_in_at) { W.push({ k: 'never', ic: '😴', tone: 'lilac', stu: s.id, t: `${nick(s.id)} · jamais connecté`, sub: 'Il n’a pas encore créé son mot de passe.', btn: 'Envoyer l’invitation', invite: true }); return; }
const last = (dss || []).find((d) => d.student_id === s.id);
if (hasProg) { const days = last ? Math.floor((now - new Date(last.performed_at)) / 864e5) : null; if (!last || days >= 5) W.push({ k: 'idle', ic: '⏸️', tone: 'lilac', stu: s.id, t: `${nick(s.id)} · ${last ? `aucune séance depuis ${days} jours` : 'aucune séance notée'}`, sub: last ? `Dernière séance le ${dtFr(last.performed_at)}` : 'Son programme est en ligne.', btn: 'Écrire', to: 'cmessages' }); }
const ci = (cis || []).find((c) => c.student_id === s.id);
if (ci) { const low = CI.filter(([k]) => ci[k] != null && ci[k] <= 3); if (low.length) W.push({ k: 'ci', ic: '🗒️', tone: 'amber', stu: s.id, t: `${nick(s.id)} · check-in difficile`, sub: low.map(([k, l]) => `${l} ${ci[k]}/10`).join(' · ') + (ci.comment ? ' · « ' + esc(String(ci.comment).slice(0, 60)) + ' »' : ''), btn: 'Voir', to: 'eleves' }); }
if (C.pay && dom >= 6) { const p = payState(s.id, curMonth()); if (p.st === 'due' || p.st === 'part') W.push({ k: 'pay', ic: '💶', tone: 'amber', stu: s.id, t: `${nick(s.id)} · ${monthFr(curMonth()).split(' ')[0]} ${p.st === 'part' ? 'pas entièrement réglé' : 'non réglé'}`, sub: `${eur(p.paid)} / ${eur(p.price)}`, btn: 'Paiements', to: 'paiements' }); }
});
C.watch = W; render();
}
function viewWatch() {
const W = S.coach.watch; if (!W) return '';
if (!W.length) return '<div class="card watch ok"><span class="t-14">✅ <strong>À surveiller</strong> : rien à signaler, tout le monde est sur les rails.</span></div>';
const bg = { red: 'rgba(240,149,123,.18)', lilac: 'rgba(184,166,255,.15)', amber: 'rgba(255,214,102,.16)' };
return `<div class="card watch"><div class="row between"><h2>🚨 À surveiller</h2><span class="t-13 c-muted">${W.length} alerte${W.length > 1 ? 's' : ''}</span></div>
${W.map((w) => `<div class="watch-it"><span class="watch-ic" style="background:${bg[w.tone]}" aria-hidden="true">${w.ic}</span><span class="col grow"><span class="t-14 t-strong">${w.t}</span><span class="t-12 c-muted">${w.sub}</span></span>${w.invite ? `<button class="btn dark small" data-act="invite" data-stu="${w.stu}">${w.btn}</button>` : `<button class="btn dark small" data-act="todo-go" data-stu="${w.stu}" ${w.ds ? `data-ds="${w.ds}"` : `data-to="${w.to}"`}>${w.btn}</button>`}</div>`).join('')}
<span class="t-12 c-muted">Les alertes disparaissent toutes seules quand c’est réglé.</span></div>`;
}
/* ----- planche anatomique ----- */
const MUS = { pecs: 'Pectoraux', epaules: 'Épaules', biceps: 'Biceps', triceps: 'Triceps', avbras: 'Avant-bras', abdos: 'Abdos', obliques: 'Obliques', trapezes: 'Trapèzes', dorsaux: 'Dorsaux', lombaires: 'Lombaires', fessiers: 'Fessiers', quadris: 'Quadriceps', ischios: 'Ischios', adducteurs: 'Adducteurs', mollets: 'Mollets' };
const MUS_RULES = [
[/leg ?curl|curl jambe|nordic/, ['ischios'], ['mollets']],
[/leg ?ext|extension jambe|sissy/, ['quadris'], []],
[/face ?pull|oiseau|rear ?delt|reverse fly|arriere d.epaule/, ['epaules'], ['trapezes']],
[/tirage menton|upright/, ['epaules', 'trapezes'], ['biceps']],
[/shrug|haussement/, ['trapezes'], ['avbras']],
[/pull ?over/, ['dorsaux'], ['pecs', 'triceps']],
[/tirage vert|traction|pull ?up|chin ?up|pull ?down|lat ?pull/, ['dorsaux'], ['biceps', 'avbras']],
[/tirage hor|row|rowing|tirage poitrine|tirage assis/, ['dorsaux', 'trapezes'], ['biceps', 'epaules']],
[/e\.? ?lat|elevation.? lat|lateral raise/, ['epaules'], ['trapezes']],
[/e\.? ?front|elevation.? front|front raise/, ['epaules'], []],
[/ohp|militaire|overhead|shoulder press|developpe epaule|developpe assis|push press|arnold/, ['epaules'], ['triceps', 'trapezes']],
[/fly|ecarte|pec ?deck|butterfly|cable cross/, ['pecs'], ['epaules']],
[/bench|developpe couche|developpe incline|developpe decline|incline bp|chest ?press|pompe|push.?up|dips|floor press/, ['pecs'], ['epaules', 'triceps']],
[/curl/, ['biceps'], ['avbras']],
[/ext.{0,3} ?triceps|katana|carter|skull|barre front|kick ?back|triceps|pushdown|jm press/, ['triceps'], []],
[/hip ?thrust|pont fessier|glute bridge|kickback fessier/, ['fessiers'], ['ischios']],
[/rdl|sldl|jambes tendues|good ?morning|roumain/, ['ischios', 'fessiers'], ['lombaires']],
[/deadlift|souleve de terre|sumo|\bdl\b/, ['fessiers', 'ischios', 'lombaires'], ['quadris', 'trapezes', 'avbras']],
[/fente|bulgare|lunge|step ?up/, ['quadris', 'fessiers'], ['ischios', 'adducteurs']],
[/squat|presse|leg press|hack|belt/, ['quadris', 'fessiers'], ['adducteurs', 'lombaires']],
[/adducteur|adductor/, ['adducteurs'], []],
[/abducteur|abductor/, ['fessiers'], []],
[/mollet|calf|calves/, ['mollets'], []],
[/back ?ext|hyperext|lombaire|banc a lombaire/, ['lombaires'], ['fessiers', 'ischios']],
[/crunch|abdo|gainage|planche|plank|releve de jambe|leg raise|ab ?wheel|hollow|russian|pallof|woodchop/, ['abdos'], ['obliques']],
[/oblique/, ['obliques'], ['abdos']],
[/farmer|poignet|wrist|grip/, ['avbras'], ['trapezes']]
];
function musOf(name) {
const k = norm(name || '');
const lib = S.role === 'coach' ? (S.coach.lib || []).find((x) => norm(x.name) === k) : null;
const ov = lib ? lib.muscles : (S.exMus || {})[k];
if (ov && (ov.p || ov.s)) return { p: (ov.p || []).slice(), s: (ov.s || []).slice(), auto: false };
for (const [re, p, sc] of MUS_RULES) if (re.test(k)) return { p: p.slice(), s: sc.slice(), auto: true };
return { p: [], s: [], auto: true };
}
function musCount(items) {
const out = {};
items.forEach(({ name, n }) => { const m = musOf(name); m.p.forEach((x) => { const o = out[x] = out[x] || { p: 0, s: 0, ex: [] }; o.p += n; if (!o.ex.includes(name)) o.ex.push(name); }); m.s.forEach((x) => { const o = out[x] = out[x] || { p: 0, s: 0, ex: [] }; o.s += n; if (!o.ex.includes(name)) o.ex.push(name); }); });
return out;
}
const ANA_F = [['b', '<ellipse cx="60" cy="17" rx="10" ry="12"/>'], ['b', '<rect x="55" y="27" width="10" height="9" rx="3"/>'],
['trapezes', '<path d="M55 33 L43 42 L57 40Z"/>'], ['trapezes', '<path d="M65 33 L77 42 L63 40Z"/>'],
['epaules', '<ellipse cx="38" cy="48" rx="8.5" ry="9"/>'], ['epaules', '<ellipse cx="82" cy="48" rx="8.5" ry="9"/>'],
['pecs', '<path d="M59 42 L46 43 Q40 52 45 61 Q52 66 59 62Z"/>'], ['pecs', '<path d="M61 42 L74 43 Q80 52 75 61 Q68 66 61 62Z"/>'],
['biceps', '<ellipse cx="34" cy="67" rx="5.5" ry="11"/>'], ['biceps', '<ellipse cx="86" cy="67" rx="5.5" ry="11"/>'],
['avbras', '<path d="M29.5 80 Q25 93 26 108 L32 108 Q35 93 38 80Z"/>'], ['avbras', '<path d="M90.5 80 Q95 93 94 108 L88 108 Q85 93 82 80Z"/>'],
['b', '<ellipse cx="29" cy="114" rx="4" ry="6"/>'], ['b', '<ellipse cx="91" cy="114" rx="4" ry="6"/>'],
['abdos', '<rect x="52" y="65" width="16" height="39" rx="5"/>'],
['obliques', '<path d="M50.5 65 Q43 71 44.5 86 Q46 98 50.5 104Z"/>'], ['obliques', '<path d="M69.5 65 Q77 71 75.5 86 Q74 98 69.5 104Z"/>'],
['b', '<path d="M45 105 L75 105 L72 118 L60 123 L48 118Z"/>'],
['quadris', '<path d="M45.5 113 Q39 136 43.5 166 Q49 172 55 166 Q56 141 56.5 121Z"/>'], ['quadris', '<path d="M74.5 113 Q81 136 76.5 166 Q71 172 65 166 Q64 141 63.5 121Z"/>'],
['adducteurs', '<path d="M57.5 122 Q58.5 137 57.5 154 L59.6 154 L59.6 123Z"/>'], ['adducteurs', '<path d="M62.5 122 Q61.5 137 62.5 154 L60.4 154 L60.4 123Z"/>'],
['b', '<ellipse cx="50" cy="175" rx="5" ry="5"/>'], ['b', '<ellipse cx="70" cy="175" rx="5" ry="5"/>'],
['mollets', '<path d="M45 182 Q42 201 46 226 L52 226 Q55 201 55 182Z"/>'], ['mollets', '<path d="M75 182 Q78 201 74 226 L68 226 Q65 201 65 182Z"/>'],
['b', '<ellipse cx="49" cy="232" rx="5.5" ry="4"/>'], ['b', '<ellipse cx="71" cy="232" rx="5.5" ry="4"/>']];
const ANA_B = [['b', '<ellipse cx="60" cy="17" rx="10" ry="12"/>'], ['b', '<rect x="55" y="27" width="10" height="9" rx="3"/>'],
['dorsaux', '<path d="M46.5 50 Q40 65 45.5 86 L58.5 98 L58.5 72Z"/>'], ['dorsaux', '<path d="M73.5 50 Q80 65 74.5 86 L61.5 98 L61.5 72Z"/>'],
['trapezes', '<path d="M60 30 L43 43 L60 73 L77 43Z"/>'],
['epaules', '<ellipse cx="38" cy="48" rx="8.5" ry="9"/>'], ['epaules', '<ellipse cx="82" cy="48" rx="8.5" ry="9"/>'],
['triceps', '<ellipse cx="34" cy="67" rx="5.5" ry="11"/>'], ['triceps', '<ellipse cx="86" cy="67" rx="5.5" ry="11"/>'],
['avbras', '<path d="M29.5 80 Q25 93 26 108 L32 108 Q35 93 38 80Z"/>'], ['avbras', '<path d="M90.5 80 Q95 93 94 108 L88 108 Q85 93 82 80Z"/>'],
['b', '<ellipse cx="29" cy="114" rx="4" ry="6"/>'], ['b', '<ellipse cx="91" cy="114" rx="4" ry="6"/>'],
['lombaires', '<rect x="51.5" y="88" width="17" height="16" rx="4"/>'],
['fessiers', '<ellipse cx="51" cy="115" rx="9" ry="10"/>'], ['fessiers', '<ellipse cx="69" cy="115" rx="9" ry="10"/>'],
['ischios', '<path d="M43.5 126 Q40.5 146 44.5 168 L55 168 Q57 146 58.5 127Z"/>'], ['ischios', '<path d="M76.5 126 Q79.5 146 75.5 168 L65 168 Q63 146 61.5 127Z"/>'],
['b', '<ellipse cx="50" cy="175" rx="5" ry="4.5"/>'], ['b', '<ellipse cx="70" cy="175" rx="5" ry="4.5"/>'],
['mollets', '<path d="M45 181 Q39.5 194 44.5 210 Q47.5 226 50.5 226 L53 226 Q56 205 55 181Z"/>'], ['mollets', '<path d="M75 181 Q80.5 194 75.5 210 Q72.5 226 69.5 226 L67 226 Q64 205 65 181Z"/>'],
['b', '<ellipse cx="49" cy="232" rx="5.5" ry="4"/>'], ['b', '<ellipse cx="71" cy="232" rx="5.5" ry="4"/>']];
const ANA_COL = ['rgba(244,242,251,.13)', 'rgba(184,166,255,.42)', 'rgba(184,166,255,.72)', '#B8A6FF'];
function anaSvg(lv, o) {
o = o || {};
const zone = ([m, el], side) => {
if (m === 'b') return el.replace('/>', ' fill="rgba(244,242,251,.07)"/>');
const l = lv[m] || 0; const sel = o.sel === m;
const attrs = ` fill="${ANA_COL[l]}"${sel ? ' stroke="#F4F2FB" stroke-width="1.4"' : ''}${o.mini ? '' : ` data-act="ana-sel" data-m="${m}" class="ana-z"`}><title>${MUS[m]}</title></`;
return el.replace(/\/>$/, attrs + el.match(/^<(\w+)/)[1] + '>');
};
const abs = '<g stroke="rgba(11,9,24,.55)" stroke-width="0.9"><line x1="52" x2="68" y1="78" y2="78"/><line x1="52" x2="68" y1="91" y2="91"/><line x1="60" x2="60" y1="65" y2="104"/></g>';
return `<svg class="ana-svg${o.mini ? ' mini' : ''}" viewBox="0 0 250 240" role="img" aria-label="Muscles travaillés, vue de face et de dos">
<g>${ANA_F.map((z) => zone(z)).join('')}${abs}</g><g transform="translate(130 0)">${ANA_B.map((z) => zone(z)).join('')}</g>
${o.mini ? '' : '<text x="60" y="239" text-anchor="middle" class="ana-lbl">Face</text><text x="190" y="239" text-anchor="middle" class="ana-lbl">Dos</text>'}</svg>`;
}
function sessItems(sess) { return sess.ex.map((e) => ({ name: e.name, n: e.sets.filter((x) => !x.extra).length || 1 })); }
function levelsSess(cnt) { const lv = {}; Object.keys(cnt).forEach((m) => { lv[m] = cnt[m].p > 0 ? 3 : 1; }); return lv; }
function anaMini(sess) { const cnt = musCount(sessItems(sess)); if (!Object.keys(cnt).length) return ''; return `<span class="ana-mini" aria-hidden="true">${anaSvg(levelsSess(cnt), { mini: true })}</span>`; }
function anaLegend(cnt, heat) {
const ms = Object.keys(cnt).sort((a, b) => cnt[b].p - cnt[a].p || cnt[b].s - cnt[a].s);
const lvOf = (m) => (heat ? heat[m] : (cnt[m].p > 0 ? 3 : 1));
return `<div class="ana-leg">${ms.map((m) => { const c = cnt[m]; const sel = S.anaSel === m; const sets = (v) => `${fmt(Math.round(v * 10) / 10)} série${v > 1 ? 's' : ''}`;
return `<button class="ana-row ${sel ? 'on' : ''}" data-act="ana-sel" data-m="${m}" aria-expanded="${sel}"><span class="ana-dot" style="background:${ANA_COL[lvOf(m)]}"></span><span class="grow">${MUS[m]}</span><span class="c-muted">${c.p ? sets(c.p) + (c.s ? ` <small>(+${sets(c.s)} en soutien)</small>` : '') : 'en soutien'}</span></button>${sel ? `<div class="ana-ex">${c.ex.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>` : ''}`; }).join('')}</div>`;
}
function anaCard(sess) {
const cnt = musCount(sessItems(sess)); if (!Object.keys(cnt).length) return '';
return `<div class="card ana"><div class="row between"><h2>💪 Muscles travaillés</h2><span class="t-12 c-muted">Touche un muscle</span></div>
${anaSvg(levelsSess(cnt), { sel: S.anaSel })}
<div class="ana-key"><span><i style="background:${ANA_COL[3]}"></i>Travail principal</span><span><i style="background:${ANA_COL[1]}"></i>En soutien</span></div>
${anaLegend(cnt)}</div>`;
}
function anaWeek(D, W) {
let items = W.sets.filter((x) => !x.failed).map((x) => ({ name: x.exercise || '', n: 1 }));
let planned = false;
if (!items.length) { const ids = new Set(W.ps.map((p) => p.id)); items = (D.lines || []).filter((l) => ids.has(l.planned_session_id)).map((l) => ({ name: l.exercise, n: parseInt(l.sets, 10) || 1 })); planned = true; }
const cnt = musCount(items); if (!Object.keys(cnt).length) return '';
const heat = {}; Object.keys(cnt).forEach((m) => { const v = cnt[m].p + cnt[m].s / 2; heat[m] = cnt[m].p >= 10 ? 3 : (cnt[m].p >= 5 ? 2 : (v > 0 ? 1 : 0)); });
const missing = ['pecs', 'dorsaux', 'epaules', 'quadris', 'ischios', 'fessiers'].filter((m) => !cnt[m] || !cnt[m].p);
return `<div class="sd-line ana"><span class="t-14 t-strong">💪 Volume par muscle ${planned ? '(prévu)' : '(séries faites)'}</span>
<div class="ana-week">${anaSvg(heat, { sel: S.anaSel })}<div class="grow">${anaLegend(cnt, heat)}</div></div>
<span class="t-12 c-muted">Couleur : 10 séries ou plus en principal = foncé · 5 à 9 = moyen · moins = clair.${missing.length ? ` Pas de travail principal cette semaine pour : ${missing.map((m) => MUS[m].toLowerCase()).join(', ')}.` : ''}</span></div>`;
}
function musSummary(x) {
const m = musOf(x.name); if (!m.p.length && !m.s.length) return '<span class="c-muted">à définir</span>';
return `${m.p.map((v) => `<b>${MUS[v]}</b>`).join(', ')}${m.s.length ? `<span class="c-muted">${m.p.length ? ' · ' : ''}${m.s.map((v) => MUS[v]).join(', ')}</span>` : ''}${m.auto ? ' <span class="mus-auto">auto</span>' : ''}`;
}
function musEditor(x) {
const m = musOf(x.name);
return `<div class="mus-ed"><span class="t-12 c-muted">Clique sur un muscle pour passer de « — » à « en soutien » puis « principal ».</span><div class="mus-grid">${Object.keys(MUS).map((k) => { const st = m.p.includes(k) ? 2 : (m.s.includes(k) ? 1 : 0); return `<button class="mus-b s${st}" data-act="lib-mus" data-id="${x.id}" data-m="${k}">${MUS[k]}<small>${['—', 'soutien', 'principal'][st]}</small></button>`; }).join('')}</div>${m.auto ? '' : `<button class="link-btn" data-act="lib-mus-auto" data-id="${x.id}">Revenir au réglage automatique</button>`}</div>`;
}
/* ----- notifications sur le téléphone ----- */
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const pushSupport = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function pushStatus() { if (!pushSupport()) return isIOS && !standalone() ? 'ios-install' : 'unsupported'; if (Notification.permission === 'denied') return 'denied'; return S.pushOn ? 'on' : 'off'; }
const b64u = (s) => { const raw = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))); };
async function pushSave(sub) { const j = sub.toJSON(); await q(sb.from('push_subs').upsert({ ...(S.role === 'coach' ? { coach_id: S.user.id, student_id: null } : S.role === 'client' ? { client_id: S.cl.id, student_id: null } : { student_id: S.me.id }), endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' }), true).catch(() => null); }
async function pushCheck() {
if (!pushSupport() || (S.role !== 'coach' && S.role !== 'client' && !S.me)) return;
try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); S.pushOn = !!sub && Notification.permission === 'granted'; if (S.pushOn) await pushSave(sub); render(); } catch (e) { /* pas de push */ }
}
async function pushEnable(el) {
if (el) el.disabled = true;
try {
const perm = await Notification.requestPermission();
if (perm !== 'granted') { toast('Notifications refusées. Tu peux les autoriser dans les réglages de ton téléphone.', true); return; }
const key = await q(sb.rpc('push_public_key'));
const reg = await navigator.serviceWorker.ready;
let sub = await reg.pushManager.getSubscription();
if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
await pushSave(sub); S.pushOn = true; toast('Notifications activées 🔔');
} catch (e) { console.error(e); toast('Impossible d’activer les notifications sur ce téléphone.', true); } finally { if (el) el.disabled = false; render(); }
}
async function pushDisable() {
try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) { await sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); } } catch (e) { /* ignore */ }
S.pushOn = false; render(); toast('Notifications désactivées');
}
function pushCard(home) {
if (S.role === 'coach') return pushCardCoach();
const isCl = S.role === 'client'; const pid = isCl ? S.cl && S.cl.id : S.me && S.me.id;
if (!pid) return ''; const st = pushStatus();
if (home && (st === 'on' || st === 'unsupported' || st === 'denied' || store.get('lac_push_hide_' + pid))) return '';
const later = home ? '<button class="link-btn c-muted" data-act="push-later">Plus tard</button>' : '';
if (st === 'on') return `<div class="card row between" style="flex-direction:row;gap:10px"><span class="col"><span class="t-14 t-strong">🔔 Notifications activées</span><span class="t-13 c-muted">${isCl ? 'Séance disponible, fin de pack.' : 'Programme prêt, messages de Lucas, rappels du dimanche.'}</span></span><button class="btn dark small" data-act="push-off">Désactiver</button></div>`;
if (st === 'ios-install') return `<div class="card push-card"><span class="t-14 t-strong">🔔 Reçois les notifications sur ton iPhone</span><span class="t-13" style="line-height:1.5">Sur iPhone, il faut d’abord installer l’appli : dans Safari, touche <strong>Partager</strong> (le carré avec la flèche ⬆️), puis <strong>« Sur l’écran d’accueil »</strong>. Ouvre ensuite l’appli depuis sa nouvelle icône et reviens ici.</span>${later}</div>`;
if (st === 'denied') return '<div class="card"><span class="t-14 t-strong">🔕 Notifications bloquées</span><span class="t-13 c-muted">Pour les recevoir, autorise-les pour cette appli dans les réglages de ton téléphone.</span></div>';
if (st === 'unsupported') return home ? '' : '<div class="card"><span class="t-14 t-strong">🔕 Notifications indisponibles</span><span class="t-13 c-muted">Ce navigateur ne gère pas les notifications. Sur Android, utilise Chrome ; sur iPhone, installe l’appli sur l’écran d’accueil.</span></div>';
return `<div class="card push-card"><span class="t-14 t-strong">🔔 Active les notifications</span><span class="t-13 c-muted" style="line-height:1.5">${isCl ? 'Pour être prévenu dès que ta séance avec Lucas est disponible dans l’appli, et quand ton pack arrive à sa fin.' : 'Pour savoir quand ton programme est prêt, quand Lucas t’écrit, et pour les rappels du dimanche (séances, check-in, bilan photo).'}</span><div class="row" style="gap:10px;align-items:center"><button class="btn primary small" data-act="push-on">Activer les notifications</button>${later}</div></div>`;
}
function pushCardCoach() {
const st = pushStatus();
if (st === 'on') return '<div class="card row between" style="flex-direction:row;gap:10px"><span class="col"><span class="t-14 t-strong">🔔 Notifications coach activées sur cet appareil</span><span class="t-13 c-muted">Messages d’élèves, douleurs signalées, semaines terminées, bilan du lundi matin.</span></span><button class="btn dark small" data-act="push-off">Désactiver</button></div>';
if (st === 'denied') return '<div class="card"><h2>🔕 Notifications bloquées</h2><span class="t-13 c-muted">Autorise les notifications pour ce site dans les réglages du navigateur.</span></div>';
if (st !== 'off') return '<div class="card"><h2>🔔 Notifications coach</h2><span class="t-13 c-muted">Ce navigateur ne gère pas les notifications. Utilise Chrome ou Safari sur ton ordinateur.</span></div>';
return '<div class="card push-card"><h2>🔔 Notifications coach</h2><span class="t-13 c-muted" style="line-height:1.5">Sois prévenu sur cet appareil quand un élève t’écrit, signale une douleur ou termine sa semaine, et reçois le bilan de la semaine le lundi matin.</span><div class="row"><button class="btn primary small" data-act="push-on">Activer sur cet appareil</button></div></div>';
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
const d = e.data || {}; if (!d.nav) return;
if (S.role === 'coach') { const t = ['activite', 'cmessages', 'eleves'].includes(d.nav) ? d.nav : 'activite'; ACT.go({ dataset: { to: t } }); return; }
if (S.role !== 'student') return;
S.screen = d.nav; render(); window.scrollTo(0, 0);
if (d.nav === 'messages') q(sb.from('messages').select('id,author,body,created_at').eq('student_id', S.me.id).order('created_at', { ascending: true }).limit(300), true).then((m) => { S.messages = m || S.messages; render(); }).catch(() => null);
});
/* ----- motivation : série, badges, récap du mois ----- */
async function loadMotiv(after) {
try {
const progs = (await q(sb.from('programs').select('id,week_label,week_order,starts_on,is_rest').eq('student_id', S.me.id).eq('archived', false).or('status.eq.published,publish_at.lte.' + new Date().toISOString()).order('week_order', { ascending: false }).limit(200), true)) || [];
const tdy = isoDay(new Date()); progs.splice(0, progs.length, ...progs.filter((p) => !p.starts_on || p.starts_on <= tdy)); const ids = progs.map((p) => p.id);
const pss = ids.length ? (await q(sb.from('planned_sessions').select('id,program_id').in('program_id', ids), true)) || [] : [];
const psIds = pss.map((p) => p.id);
const dss = psIds.length ? (await q(sb.from('done_sessions').select('id,planned_session_id,performed_at,duration_s,tonnage_kg').in('planned_session_id', psIds), true)) || [] : [];
S.motiv = { progs, pss, dss: dss.filter((d) => d.duration_s != null || num(d.tonnage_kg) > 0) };
const got = badges().filter((b) => b.ok).map((b) => b.id); const seen = store.get('lac_badges_' + S.me.id, null);
if (seen && after) { const nw = badges().filter((b) => b.ok && !seen.includes(b.id)); if (nw.length) setTimeout(() => toast(`🎖️ Nouveau badge : ${nw[0].e} ${nw[0].t} !`, false, 'pr', 5000), 4800); }
store.set('lac_badges_' + S.me.id, got);
render();
} catch (e) { console.error(e); }
}
function streaks() {
const M = S.motiv; if (!M) return { cur: 0, best: 0 };
const doneSet = new Set(M.dss.map((d) => d.planned_session_id));
const full = M.progs.filter((p) => !p.is_rest).map((p) => { const ps = M.pss.filter((x) => x.program_id === p.id); return ps.length > 0 && ps.every((x) => doneSet.has(x.id)); });
let i = 0; if (full.length && !full[0]) i = 1; let cur = 0; while (i < full.length && full[i]) { cur++; i++; }
let best = 0, run = 0; for (let j = full.length - 1; j >= 0; j--) { run = full[j] ? run + 1 : 0; best = Math.max(best, run); }
return { cur, best, curFull: !!full[0] };
}
function prCount() {
const by = {}; S.best.slice().sort((a, b) => a.week_order - b.week_order).forEach((b) => (by[norm(b.exercise)] = by[norm(b.exercise)] || []).push(num(b.best_load_kg) || 0));
let n = 0; Object.values(by).forEach((arr) => { let m = arr[0]; for (let i = 1; i < arr.length; i++) if (arr[i] > m + 0.01) { n++; m = arr[i]; } });
return n;
}
function badges() {
const M = S.motiv; if (!M) return [];
const n = M.dss.length; const st = streaks(); const ton = M.dss.reduce((a, d) => a + (num(d.tonnage_kg) || 0), 0) / 1000; const pr = prCount();
const B = (id, e, t, v, goal, unit) => ({ id, e, t, ok: v >= goal, v: Math.min(v, goal), goal, unit: unit || '' });
return [
B('s1', '🎯', 'Première séance', n, 1), B('s10', '🔟', '10 séances', n, 10), B('s25', '💪', '25 séances', n, 25), B('s50', '🏅', '50 séances', n, 50), B('s100', '👑', '100 séances', n, 100),
B('w4', '🔥', '4 semaines d’affilée', st.best, 4), B('w8', '🔥', '8 semaines d’affilée', st.best, 8), B('w12', '🌋', '12 semaines d’affilée', st.best, 12),
B('pr1', '🏆', 'Premier record', pr, 1), B('pr10', '⚡', '10 records battus', pr, 10), B('pr25', '🚀', '25 records battus', pr, 25),
B('t10', '🏋️', '10 tonnes soulevées', Math.floor(ton), 10, ' t'), B('t50', '🦍', '50 tonnes soulevées', Math.floor(ton), 50, ' t'), B('t100', '🐘', '100 tonnes soulevées', Math.floor(ton), 100, ' t'),
B('ci4', '🗒️', '4 check-ins', (S.ci || []).length, 4), B('bw20', '⚖️', '20 pesées', (S.bw || []).length, 20), B('me3', '📏', '3 mois de mensurations', (S.meas || []).length, 3)
];
}
const monthKey = (d) => d.slice(0, 7);
function monthStats(m) {
const M = S.motiv; const ds = M ? M.dss.filter((d) => d.performed_at && monthKey(isoDay(new Date(d.performed_at))) === m) : [];
return { n: ds.length, ton: ds.reduce((a, d) => a + (num(d.tonnage_kg) || 0), 0), dur: ds.reduce((a, d) => a + (d.duration_s || 0), 0), pr: S.records.filter((r) => r.best_date && String(r.best_date).slice(0, 7) === m).length, ds };
}
const monthName = (m) => { const t = new Date(m + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };
function motivChip() {
if (!S.motiv) return ''; const st = streaks(); if (st.cur < 1) return '';
return `<button class="tap card row motiv-chip" data-act="go" data-to="progres" style="flex-direction:row"><span class="motiv-fire">🔥</span><span class="col grow"><span class="t-14 t-strong">${st.cur} semaine${st.cur > 1 ? 's' : ''} complète${st.cur > 1 ? 's' : ''} d’affilée</span><span class="t-13 c-muted">${st.curFull ? 'Semaine en cours terminée, bravo !' : 'Termine toutes tes séances de la semaine pour continuer la série.'}</span></span><span class="c-lilac">→</span></button>`;
}
function viewMotiv() {
if (!S.motiv) return '';
const st = streaks(); const bs = badges(); const ok = bs.filter((b) => b.ok).length;
const m = isoDay(new Date()).slice(0, 7); const pd = new Date(); pd.setDate(1); pd.setMonth(pd.getMonth() - 1); const pm = isoDay(pd).slice(0, 7);
const ms = monthStats(m);
return `<div class="card motiv">
<div class="row between" style="align-items:flex-start;gap:12px"><div class="col"><span class="kicker">Série en cours</span><span class="motiv-big">🔥 ${st.cur} <small>semaine${st.cur > 1 ? 's' : ''} complète${st.cur > 1 ? 's' : ''} d’affilée</small></span><span class="t-13 c-muted">Ton record : ${st.best} semaine${st.best > 1 ? 's' : ''} · une semaine compte quand toutes ses séances sont faites.</span></div></div>
<div class="sd-stats"><div><span>Séances ce mois</span><strong>${ms.n}</strong></div><div><span>Tonnage ce mois</span><strong>${fmt(Math.round(ms.ton / 100) / 10, 1)} t</strong></div><div><span>Records ce mois</span><strong>${ms.pr}</strong></div></div>
<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary small" data-act="month-share" data-m="${m}">📸 Partager mon récap de ${monthName(m).split(' ')[0].toLowerCase()}</button>${monthStats(pm).n ? `<button class="btn dark small" data-act="month-share" data-m="${pm}">Récap de ${monthName(pm).split(' ')[0].toLowerCase()}</button>` : ''}</div>
<div class="row between"><h2 style="margin:0">🎖️ Badges</h2><span class="t-13 c-muted">${ok} / ${bs.length}</span></div>
<div class="badges">${bs.map((b) => `<div class="badge ${b.ok ? 'on' : ''}" title="${esc(b.t)}"><span class="badge-e">${b.e}</span><span class="badge-t">${esc(b.t)}</span>${b.ok ? '' : `<span class="badge-p"><i style="width:${Math.round(b.v / b.goal * 100)}%"></i></span><span class="badge-v">${b.v}${b.unit} / ${b.goal}${b.unit}</span>`}</div>`).join('')}</div>
</div>`;
}
async function recapBase() {
const W = 1080, H = 1920, M = 72;
const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
try { await document.fonts.ready; } catch (e) { /* polices par défaut */ }
x.fillStyle = '#0B0918'; x.fillRect(0, 0, W, H);
const img = await loadRecapBg();
if (img) { const r = Math.max(W / img.width, H / img.height); const w = img.width * r, h = img.height * r; drawBgImg(x, img, (W - w) / 2, (H - h) / 2 - H * 0.12, w, h); }
const g = x.createLinearGradient(0, 0, 0, H);
g.addColorStop(0, 'rgba(18,14,36,.35)'); g.addColorStop(0.32, 'rgba(18,14,36,0)'); g.addColorStop(0.47, 'rgba(18,14,36,.6)'); g.addColorStop(0.6, 'rgba(11,9,24,.95)'); g.addColorStop(1, 'rgba(11,9,24,1)');
x.fillStyle = g; x.fillRect(0, 0, W, H);
const L = 96, lx = M, ly = 84;
const lg = x.createLinearGradient(lx, ly, lx + L, ly + L); lg.addColorStop(0, '#3A1C7A'); lg.addColorStop(1, '#1A0B38');
x.fillStyle = lg; x.beginPath(); x.roundRect(lx, ly, L, L, L * 27 / 120); x.fill();
x.save(); x.translate(lx + L / 2, ly + L / 2); x.scale(L / 120 * 0.72, L / 120 * 0.72); x.translate(-60, -60);
const R = (X, Y, w2, h2, rr, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X, Y, w2, h2, rr); x.fill(); };
R(18, 57, 84, 6, 3, '#B8A6FF'); [[15, 43, 8, 34, 4], [26, 31, 11, 58, 5.5], [40, 53, 4, 14, 2], [76, 53, 4, 14, 2], [83, 31, 11, 58, 5.5], [97, 43, 8, 34, 4]].forEach((a) => R(...a, '#F4F2FB'));
x.restore(); x.textBaseline = 'alphabetic';
const sp = (v) => { if ('letterSpacing' in x) x.letterSpacing = v; };
x.fillStyle = '#F4F2FB'; x.font = '600 34px Montserrat, Inter, sans-serif'; sp('8px'); x.fillText('LUCAS AMARDEIL', lx + L + 28, ly + 48);
x.fillStyle = '#B8A6FF'; x.font = '500 20px Montserrat, Inter, sans-serif'; sp('14px'); x.fillText('COACHING', lx + L + 28, ly + 84); sp('0px');
return { c, x, W, H, M, sp };
}
async function drawMonth(m) {
const { c, x, W, H, M, sp } = await recapBase(); const ms = monthStats(m); const st = streaks();
let y = H - 110;
const got = badges().filter((b) => b.ok);
if (got.length) { x.font = '56px sans-serif'; const show = got.slice(-8); show.forEach((b, i) => x.fillText(b.e, M + i * 84, y)); x.fillStyle = '#A9A3C4'; x.font = '600 28px Inter, sans-serif'; x.fillText(got.length + ' badge' + (got.length > 1 ? 's' : '') + ' débloqué' + (got.length > 1 ? 's' : ''), M, y - 82); y -= 150; }
const wk = {}; ms.ds.forEach((d) => { const t = new Date(d.performed_at); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); const k = isoDay(t); wk[k] = (wk[k] || 0) + (num(d.tonnage_kg) || 0); });
const ks = Object.keys(wk).sort();
if (ks.length) {
const max = Math.max(1, ...ks.map((k) => wk[k])); const rowH = 66; const boxH = 84 + ks.length * rowH + 16; const top = y - boxH;
x.fillStyle = 'rgba(29,24,56,.82)'; x.beginPath(); x.roundRect(M, top, W - 2 * M, boxH, 30); x.fill();
x.fillStyle = '#A9A3C4'; x.font = '600 28px Inter, sans-serif'; x.fillText('Tonnage par semaine', M + 36, top + 56);
const nameW = 230, valW = 190, barX = M + 36 + nameW + 16, barW = W - 2 * M - 72 - nameW - 16 - valW - 16;
ks.forEach((k, i) => {
const ry = top + 84 + i * rowH;
x.fillStyle = '#D9D3F2'; x.font = '500 30px Inter, sans-serif'; x.fillText('Sem. du ' + dayShort(k), M + 36, ry + 40);
x.fillStyle = 'rgba(184,166,255,.16)'; x.beginPath(); x.roundRect(barX, ry + 14, barW, 32, 16); x.fill();
const bw = Math.max(32, barW * wk[k] / max); const bg = x.createLinearGradient(barX, 0, barX + bw, 0); bg.addColorStop(0, '#7A68C8'); bg.addColorStop(1, '#B8A6FF');
x.fillStyle = bg; x.beginPath(); x.roundRect(barX, ry + 14, bw, 32, 16); x.fill();
x.fillStyle = '#F4F2FB'; x.font = '700 32px "Space Grotesk", Inter, sans-serif'; const t = fmt(Math.round(wk[k]), 0) + ' kg'; x.fillText(t, W - M - 36 - x.measureText(t).width, ry + 41);
});
y = top - 24;
}
const stats = [['Séances', String(ms.n)], ['Tonnage', fmt(Math.round(ms.ton / 100) / 10, 1) + ' t'], ['Temps', Math.floor(ms.dur / 3600) + ' h ' + pad2(Math.round(ms.dur % 3600 / 60))], ['Records', String(ms.pr)]];
const gap = 20, cw = (W - 2 * M - gap) / 2, ch = 130;
for (let r = 1; r >= 0; r--) { const by = y - ch; stats.slice(r * 2, r * 2 + 2).forEach((s, i) => { const bx = M + i * (cw + gap); const hi = r === 0 && i === 1; x.fillStyle = hi ? '#B8A6FF' : 'rgba(29,24,56,.88)'; x.beginPath(); x.roundRect(bx, by, cw, ch, 28); x.fill(); x.fillStyle = hi ? '#120E24' : '#A9A3C4'; x.font = '600 26px Inter, sans-serif'; x.fillText(s[0], bx + 28, by + 46); x.fillStyle = hi ? '#120E24' : '#F4F2FB'; x.font = '700 52px "Space Grotesk", Inter, sans-serif'; x.fillText(s[1], bx + 28, by + 106); }); y = by - gap; }
y -= 20;
if (st.best) { const t = '🔥 ' + st.cur + ' semaine' + (st.cur > 1 ? 's' : '') + ' complète' + (st.cur > 1 ? 's' : '') + ' d’affilée'; x.font = '700 34px Inter, sans-serif'; const tw = Math.min(W - 2 * M, x.measureText(t).width + 56); x.fillStyle = 'rgba(255,214,102,.18)'; x.beginPath(); x.roundRect(M, y - 58, tw, 58, 29); x.fill(); x.fillStyle = '#FFD666'; x.fillText(t, M + 28, y - 17); y -= 90; }
x.fillStyle = '#F4F2FB'; x.font = '700 92px "Space Grotesk", Inter, sans-serif'; x.fillText(monthName(m), M, y);
x.fillStyle = '#B8A6FF'; x.font = '700 30px Inter, sans-serif'; sp('3px'); x.fillText('MON MOIS D’ENTRAÎNEMENT', M, y - 110); sp('0px');
return new Promise((res) => c.toBlob(res, 'image/png'));
}
async function shareMonth(el, m) {
el.disabled = true;
try {
const blob = await drawMonth(m); const name = 'recap-' + m + '.png'; const file = new File([blob], name, { type: 'image/png' });
if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Mon mois : ' + monthName(m) }); } catch (e) { /* partage annulé */ } }
else { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); toast('Image enregistrée'); }
} catch (e) { console.error(e); toast('Impossible de créer l’image, réessaie.', true); }
el.disabled = false;
}
/* ----- hors connexion : file d'attente locale ----- */
let OQ = store.get('lac_oq', []) || [];
const isNet = (err) => !navigator.onLine || /fetch|network|load failed|timeout|offline|abort/i.test(String((err && (err.message || err.details)) || err || ''));
const tmpId = () => 'tmp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const isTmp = (id) => typeof id === 'string' && id.startsWith('tmp-');
function oqSave() { store.set('lac_oq', OQ); }
async function tryDb(p) { try { const { data, error } = await p; return error ? { error } : { data }; } catch (e) { return { error: e }; } }
async function dbDelSet(id) {
if (isTmp(id)) { OQ = OQ.filter((o) => !(o.k === 'set' && o.tmp === id)); oqSave(); return; }
const r = navigator.onLine ? await tryDb(sb.from('done_sets').delete().eq('id', id)) : { error: 'offline' };
if (r.error) { if (!isNet(r.error)) { toast('Problème de connexion, réessaie.', true); throw r.error; } OQ.push({ k: 'del', id }); oqSave(); }
}
async function dbUpdate(t, id, patch) {
if (isTmp(id)) {
const o = OQ.find((x) => (t === 'done_sets' ? x.k === 'set' : x.k === 'start') && x.tmp === id);
if (o) { if (t === 'done_sets') Object.assign(o.row, patch); else o.patch = { ...(o.patch || {}), ...patch }; oqSave(); }
return true;
}
const r = navigator.onLine ? await tryDb(sb.from(t).update(patch).eq('id', id)) : { error: 'offline' };
if (r.error) { if (!isNet(r.error)) { toast('Problème de connexion, réessaie.', true); throw r.error; } OQ.push({ k: 'upd', t, id, patch }); oqSave(); return true; }
return false;
}
function oqRemap(tmp, real) {
OQ.forEach((o) => { if (o.row && o.row.done_session_id === tmp) o.row.done_session_id = real; if (o.id === tmp) o.id = real; });
Object.values(S.done || {}).forEach((d) => { if (d.id === tmp) d.id = real; });
if (S.sets && S.sets[tmp]) { S.sets[real] = S.sets[tmp]; delete S.sets[tmp]; }
if (S.remarks && S.remarks[tmp]) { S.remarks[real] = S.remarks[tmp]; delete S.remarks[tmp]; }
Object.values(S.sets || {}).forEach((arr) => arr.forEach((x) => { if (x.id === tmp) x.id = real; if (x.done_session_id === tmp) x.done_session_id = real; }));
if (S.run && S.run.dsId === tmp) { S.run.dsId = real; store.set('lac_run', S.run); }
const sr = store.get('lac_run'); if (sr && sr.dsId === tmp) { sr.dsId = real; store.set('lac_run', sr); }
if (S.bilan && S.bilan.dsId === tmp) S.bilan.dsId = real;
if (S.run && S.run.prs) S.run.prs.forEach((p) => { if (p.setId === tmp) p.setId = real; });
}
let oqBusy = false;
async function oqFlush(quiet) {
if (oqBusy || !OQ.length || !navigator.onLine) return; oqBusy = true; let sent = 0;
try {
while (OQ.length) {
const o = OQ[0]; let r;
if (o.k === 'start') {
r = await tryDb(sb.rpc('start_session', { p_planned_session: o.ps })); if (r.error) { if (isNet(r.error)) break; }
else { const real = r.data; oqRemap(o.tmp, real); if (o.patch) OQ.splice(1, 0, { k: 'upd', t: 'done_sessions', id: real, patch: o.patch }); }
} else if (o.k === 'set') {
if (isTmp(o.row.done_session_id)) { OQ.shift(); continue; }
r = await tryDb(sb.from('done_sets').insert(o.row).select('id').single()); if (r.error) { if (isNet(r.error)) break; } else oqRemap(o.tmp, r.data.id);
} else if (o.k === 'del') { r = await tryDb(sb.from('done_sets').delete().eq('id', o.id)); if (r.error && isNet(r.error)) break; }
else if (o.k === 'upd') { r = await tryDb(sb.from(o.t).update(o.patch).eq('id', o.id)); if (r.error && isNet(r.error)) break; }
OQ.shift(); oqSave(); sent++;
}
} finally { oqBusy = false; }
if (sent && !OQ.length && !quiet) toast('Connexion revenue : tout est bien envoyé ✓');
if (sent && S.role === 'student' && !quiet) render();
}
function oqBanner() {
if (S.role !== 'student') return '';
if (OQ.length) return `<div class="oq-banner" role="status">📶 ${navigator.onLine ? 'Envoi en cours…' : 'Hors connexion'} · ${OQ.length} enregistrement${OQ.length > 1 ? 's' : ''} gardé${OQ.length > 1 ? 's' : ''} dans ton téléphone, envoi automatique dès que le réseau revient.</div>`;
if (!navigator.onLine) return '<div class="oq-banner" role="status">📶 Hors connexion · continue ta séance, tes séries sont gardées dans ton téléphone.</div>';
return '';
}
window.addEventListener('online', () => { if (S.role === 'student') render(); oqFlush(); });
window.addEventListener('offline', () => { if (S.role === 'student') render(); });
setInterval(() => { if (OQ.length) oqFlush(); }, 15000);
/* ----- poids de corps ----- */
const dayShort = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
function bwStats(rows) {
const r = rows.slice().sort((a, b) => a.day.localeCompare(b.day)); if (!r.length) return null;
const last = r[r.length - 1]; const t = new Date(last.day + 'T12:00:00');
const inWin = (end, days) => r.filter((x) => { const d = (end - new Date(x.day + 'T12:00:00')) / 864e5; return d >= 0 && d < days; });
const avg = (xs) => (xs.length ? xs.reduce((a, x) => a + num(x.weight), 0) / xs.length : null);
const a7 = avg(inWin(t, 7)); const p = new Date(t); p.setDate(p.getDate() - 7); const a7p = avg(inWin(p, 7));
return { last, a7, d7: a7 != null && a7p != null ? a7 - a7p : null, first: r[0] };
}
function bwChart(rows) {
const r = rows.slice().sort((a, b) => a.day.localeCompare(b.day)).slice(-90); if (!r.length) return '';
const W = 360, H = 170, pl = 34, pr = 14, pt = 16, pb = 24;
const t0 = new Date(r[0].day + 'T12:00:00'), t1 = new Date(r[r.length - 1].day + 'T12:00:00'); const span = Math.max(1, (t1 - t0) / 864e5);
const ma = r.map((x) => { const d = new Date(x.day + 'T12:00:00'); const w = r.filter((y) => { const k = (d - new Date(y.day + 'T12:00:00')) / 864e5; return k >= 0 && k < 7; }); return w.reduce((a, y) => a + num(y.weight), 0) / w.length; });
const vs = r.map((x) => num(x.weight)); let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 1.5) { lo -= 0.75; hi += 0.75; } const pd = (hi - lo) * 0.12; lo -= pd; hi += pd;
const X = (x) => pl + ((new Date(x.day + 'T12:00:00') - t0) / 864e5) / span * (W - pl - pr) * (r.length > 1 ? 1 : 0) + (r.length > 1 ? 0 : (W - pl - pr) / 2);
const Y = (v) => pt + (hi - v) / (hi - lo) * (H - pt - pb);
const ticks = [lo + (hi - lo) * 0.2, (lo + hi) / 2, hi - (hi - lo) * 0.2];
return `<svg class="meas-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de poids">
${ticks.map((t) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="mg"/><text x="${pl - 5}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end" class="mt">${fmt(Math.round(t * 2) / 2)}</text>`).join('')}
${r.length > 1 ? `<path d="${r.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(ma[i]).toFixed(1)}`).join(' ')}" class="ml"/>` : ''}
${r.map((x) => `<circle cx="${X(x).toFixed(1)}" cy="${Y(num(x.weight)).toFixed(1)}" r="3" class="bw-d"/>`).join('')}
<text x="${pl}" y="${H - 5}" class="mt">${dayShort(r[0].day)}</text>${r.length > 1 ? `<text x="${W - pr}" y="${H - 5}" text-anchor="end" class="mt">${dayShort(r[r.length - 1].day)}</text>` : ''}
</svg><span class="t-12 c-muted">Points : chaque pesée · Ligne : moyenne sur 7 jours</span>`;
}
function bwSummary(rows) {
const st = bwStats(rows); if (!st) return '';
return `<div class="sd-stats"><div><span>Dernière pesée</span><strong>${fmt(num(st.last.weight))} kg</strong><small class="c-muted">${dayShort(st.last.day)}</small></div><div><span>Moyenne 7 j</span><strong>${fmt(st.a7, 1)} kg</strong>${st.d7 != null ? `<small class="c-lilac">${st.d7 > 0 ? '+' : ''}${fmt(st.d7, 1)} kg / sem.</small>` : ''}</div><div><span>Depuis le début</span><strong>${(num(st.last.weight) - num(st.first.weight)) > 0 ? '+' : ''}${fmt(num(st.last.weight) - num(st.first.weight), 1)} kg</strong><small class="c-muted">${dayShort(st.first.day)}</small></div></div>`;
}
function bwWeekAvg(rows, monIso) {
const end = new Date(monIso + 'T12:00:00'); end.setDate(end.getDate() + 6); const endIso = isoDay(end);
const xs = (rows || []).filter((x) => x.day >= monIso && x.day <= endIso).map((x) => num(x.weight)).filter((v) => v > 0);
return xs.length ? { avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length } : null;
}
function bwHome() {
if (!S.bw) return '';
const today = isoDay(new Date()); const cur = S.bw.find((x) => x.day === today);
const wk = bwWeekAvg(S.bw, curWeek()); const pw = bwWeekAvg(S.bw, prevWeekIso());
const avgTxt = wk ? `Moyenne de la semaine : <strong>${fmt(wk.avg, 1)} kg</strong> (${wk.n} pesée${wk.n > 1 ? 's' : ''})${pw ? ` · <span class="c-lilac">${wk.avg - pw.avg > 0 ? '+' : ''}${fmt(wk.avg - pw.avg, 1)} kg</span> vs sem. dernière` : ''}` : 'Pas encore de pesée cette semaine. Pas obligatoire (mais fais-le 😉) : la moyenne se fait sur les jours où tu te pèses.';
return `<form class="card bw-home" data-form="bw" novalidate>
<div class="row between"><span class="t-14 t-strong">⚖️ Poids à jeun ce matin <span class="t-12 c-muted" style="font-weight:500">· facultatif</span></span>${cur ? `<span class="tag done">${fmt(num(cur.weight))} kg ✓</span>` : ''}</div>
${cur ? '' : `<div class="row" style="gap:8px;align-items:flex-end"><input class="input grow" name="weight" inputmode="decimal" placeholder="ex. 78,4" aria-label="Poids à jeun en kg"><button class="btn primary small" type="submit" style="height:46px">Enregistrer</button></div><div class="err" id="bw-err" role="alert"></div>`}
<span class="t-13 c-muted">${avgTxt}</span>
</form>`;
}
function viewMyWeight() {
const today = isoDay(new Date()); const cur = S.bw.find((x) => x.day === today);
return `<form class="card" data-form="bw" novalidate><div class="row between"><h2>⚖️ Poids de corps</h2>${cur ? '<span class="tag done">Pesé aujourd’hui</span>' : ''}</div>
<span class="t-13 c-muted">Idéalement le matin, à jeun, après être passé aux toilettes. Une pesée par jour ou par semaine, c’est toi qui vois.</span>
<div class="row" style="gap:8px;align-items:flex-end"><label class="field grow">Poids du jour (kg)<input class="input" name="weight" inputmode="decimal" placeholder="ex. 78,4" value="${cur ? fmt(num(cur.weight)) : ''}"></label><button class="btn primary small" type="submit" style="height:46px">${cur ? 'Mettre à jour' : 'Enregistrer'}</button></div>
<div class="err" id="bw-err" role="alert"></div>
${S.bw.length ? bwSummary(S.bw) + bwChart(S.bw) : ''}
</form>`;
}
async function loadCoachX(table, id, order) {
const C = S.coach; C.x = C.x || {}; const k = table + ':' + id; C.x[k] = 'loading';
try { C.x[k] = (await q(sb.from(table).select('*').eq('student_id', id).order(order, { ascending: table !== 'checkins' }).limit(table === 'checkins' ? 12 : 400))) || []; } catch (e) { C.x[k] = []; }
render();
}
function coachX(table, id, order) { const C = S.coach; C.x = C.x || {}; const v = C.x[table + ':' + id]; if (v === undefined) { loadCoachX(table, id, order); return null; } return v === 'loading' ? null : v; }
function viewCoachWeight(id, nick) {
const rows = coachX('bodyweights', id, 'day'); if (!rows) return '';
return `<div class="card"><h2>⚖️ Poids de corps</h2>${rows.length ? bwSummary(rows) + bwChart(rows) : `<p class="empty" style="margin:0">${esc(nick)} n’a pas encore noté de pesée.</p>`}</div>`;
}
/* ----- check-in de la semaine ----- */
const CI = [['sleep', 'Sommeil', '1 = très mauvais · 10 = excellent'], ['stress', 'Stress', '1 = très stressé · 10 = très serein'], ['nutrition', 'Nutrition', '1 = pas du tout respectée · 10 = parfaite'], ['energy', 'Énergie', '1 = épuisé · 10 = au top']];
function viewCheckinForm(wk) {
const c = S.ci.find((x) => x.week_start === wk) || {};
return `<form class="card" data-form="checkin" data-wk="${wk}" novalidate><div class="row between"><h2>${wk === curWeek() ? 'Ma semaine' : 'Semaine dernière'}</h2>${c.week_start ? '<span class="tag done">Validé ✓</span>' : '<span class="tag todo">À valider</span>'}</div>
<span class="t-13 c-muted">Note ta semaine de 1 à 10. Ça aide Lucas à ajuster ton programme.</span>
${CI.map(([k, l, h]) => `<div class="ci-row"><span class="col"><span class="t-14 t-strong">${l}</span><span class="t-12 c-muted">${h}</span></span><div class="ci-grid">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<label class="ci-n"><input type="radio" name="${k}" value="${n}" ${Number(c[k]) === n ? 'checked' : ''}><span style="--h:${Math.round((n - 1) * 13)}">${n}</span></label>`).join('')}</div></div>`).join('')}
<label class="field">Un commentaire sur ta semaine ?<textarea class="textarea" rows="2" name="comment" placeholder="Fatigue, travail, alimentation, motivation…">${esc(c.comment || '')}</textarea></label>
<div class="err" id="ci-err" role="alert"></div>
<button class="btn primary" type="submit">${c.week_start ? 'Modifier mon check-in' : 'Valider mon check-in'}</button>
</form>`;
}
function prevWeekIso() { const d = new Date(curWeek() + 'T12:00:00'); d.setDate(d.getDate() - 7); return isoDay(d); }
function ciTarget() {
const dow = (new Date().getDay() + 6) % 7; // 0 = lundi
if (dow <= 1 && S.ci && !S.ci.some((x) => x.week_start === prevWeekIso())) return prevWeekIso();
return curWeek();
}
function ciDue() {
if (!S.ci) return false; const dow = (new Date().getDay() + 6) % 7; const wk = ciTarget();
return !S.ci.some((x) => x.week_start === wk) && (wk !== curWeek() || dow === 6);
}
function ciCard(onlyDue) {
if (!S.ci) return ''; const due = ciDue(); if (onlyDue && !due) return '';
const done = S.ci.some((x) => x.week_start === ciTarget());
return `<button class="tap card row ${due ? 'ci-due' : ''}" data-act="go" data-to="checkin" style="flex-direction:row;min-height:56px">${svg(ICON.clip, 22, due ? '#FFD666' : '#B8A6FF')}<span class="col grow"><span class="t-14 t-strong">Check-in de la semaine</span><span class="t-13 c-muted">${done ? 'Validé ✓' : (due ? (ciTarget() !== curWeek() ? 'En retard : valide celui de la semaine dernière' : 'C’est dimanche, à valider') : 'À valider le dimanche')}</span></span><span class="c-lilac">→</span></button>`;
}
function viewCheckin() {
if (!S.ci) return '<div class="screen"><p class="empty">Chargement…</p></div>';
const wk = ciTarget(); const dow = (new Date().getDay() + 6) % 7;
const c = S.ci.find((x) => x.week_start === wk); const hist = S.ci.filter((x) => x.week_start !== wk).slice(0, 6);
return `<div class="screen">
<div class="head"><span class="kicker">Check-in</span><h1 class="lg">Check-in de la semaine</h1><span class="sub">${weekLabel(wk)}</span></div>
${!c ? `<div class="card flat ${ciDue() ? 'ci-due' : ''}"><span class="t-14" style="line-height:1.5">${wk !== curWeek() ? '⏰ Tu n’as pas validé le check-in de la semaine dernière. Fais-le maintenant, ça prend 30 secondes.' : (dow === 6 ? '🗓️ C’est dimanche : prends 30 secondes pour faire le point et valider ton check-in.' : '🗓️ À valider le dimanche. Tu peux déjà le remplir si tu veux.')}</span></div>` : ''}
${viewCheckinForm(wk)}
${hist.length ? `<div class="card"><h2>Mes check-ins précédents</h2>${hist.map((r) => `<div class="ci-hist"><span class="t-13 t-strong">${dayShort(r.week_start)}</span><span class="ci-pills">${CI.map(([k, l]) => `<span class="ci-pill" style="--h:${Math.round(((r[k] || 1) - 1) * 13)}">${l} ${r[k] || '—'}</span>`).join('')}</span>${r.comment ? `<span class="t-12 c-muted">${esc(r.comment)}</span>` : ''}</div>`).join('')}</div>` : ''}
</div>`;
}
function viewCoachCheckins(id, nick) {
const rows = coachX('checkins', id, 'week_start'); if (!rows) return '';
const cell = (v) => (v ? `<td class="ci-c" style="--h:${Math.round((v - 1) * 13)}">${v}</td>` : '<td class="c-muted">—</td>');
return `<div class="card"><h2>🗒️ Check-ins de la semaine</h2>${rows.length ? `<div class="ed-table-wrap"><table class="pay-hist"><thead><tr><th>Semaine du</th>${CI.map(([, l]) => `<th>${l}</th>`).join('')}<th>Commentaire</th></tr></thead><tbody>${rows.slice(0, 8).map((r) => `<tr><td>${dayShort(r.week_start)}</td>${CI.map(([k]) => cell(r[k])).join('')}<td class="ci-com">${esc(r.comment || '')}</td></tr>`).join('')}</tbody></table></div>` : `<p class="empty" style="margin:0">${esc(nick)} n’a pas encore rempli de check-in.</p>`}</div>`;
}
/* ----- calculateur de disques & échauffement ----- */
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
function platesFor(total, bar) {
let side = (total - bar) / 2; if (side < 0) return null; const out = [];
for (const p of PLATES) { while (side >= p - 1e-6) { out.push(p); side -= p; } }
return { out, rest: Math.round(side * 2 * 100) / 100 };
}
const r25 = (v) => Math.round(v / 2.5) * 2.5;
function calcBody(load, bar) {
if (!(load > 0)) return '<span class="t-13 c-muted">Indique une charge pour voir les disques.</span>';
const pl = (t) => { const p = platesFor(t, bar); if (!p) return '<span class="c-muted">barre seule</span>'; return p.out.length ? p.out.map((x) => `<span class="plate p${String(x).replace('.', '_')}">${fmt(x)}</span>`).join('') + (p.rest ? `<span class="t-12 c-muted"> (+${fmt(p.rest)} kg à ajuster)</span>` : '') : '<span class="c-muted">barre seule</span>'; };
const warm = [];
if (load >= 40) {
[[0.42, 8], [0.7, 3], [0.9, 1]].forEach(([k, reps]) => { const t = Math.max(bar, r25(load * k)); if ((k < 0.9 || load >= 80) && !warm.some((w) => w[0] === t) && t < load) warm.push([t, reps]); });
}
return `<div class="calc-main"><span class="t-13 c-muted">Par côté pour <strong class="c-lilac">${fmt(load)} kg</strong>${bar ? ` (barre ${bar} kg)` : ''} :</span><div class="plates">${bar ? pl(load) : '<span class="t-13 c-muted">Sans barre : charge totale à répartir.</span>'}</div></div>
${warm.length ? `<div class="calc-warm"><span class="t-13 t-strong">Échauffement proposé</span>${warm.map(([t, reps]) => `<div class="row between warm-row"><span class="t-14"><strong>${fmt(t)} kg</strong> × ${reps}</span><span class="plates sm">${bar ? pl(t) : ''}</span></div>`).join('')}<span class="t-12 c-muted">Repos court (1 min) entre les séries d’échauffement. Ne les note pas dans l’appli.</span></div>` : ''}`;
}
function viewCalc(sess, e) {
const k = 'calc:' + e.key; const open = S.calcOpen === k;
const first = e.sets.find((s) => !s.doneRow) || e.sets[0]; const info = first ? setInfo(sess, e, first, e.sets.indexOf(first)) : {};
const v = first ? (S.vals[first.key] || {}) : {};
const load = num(S.calcLoad && S.calcLoad[k]) || num(v.kg) || (info.imposed != null ? info.imposed : (info.proposed != null ? info.proposed : (info.last ? num(info.last.load_kg) : null))) || null;
const bar = S.calcBar != null ? S.calcBar : 20;
return `<div class="calc ${open ? 'open' : ''}"><button class="calc-btn" data-act="calc-toggle" data-k="${k}">🏋️ Disques & échauffement <span class="c-muted">${open ? '▲' : '▼'}</span></button>
${open ? `<div class="calc-in"><div class="row" style="gap:8px;align-items:flex-end;flex-wrap:wrap"><label class="field" style="flex:1;min-width:110px">Charge visée (kg)<input class="input" inputmode="decimal" data-calc-load="${k}" value="${load ? fmt(load) : ''}"></label><label class="field" style="flex:1;min-width:110px">Barre<select class="input" data-calc-bar="1">${[[20, 'Olympique 20 kg'], [15, 'Femme 15 kg'], [10, 'EZ / courte 10 kg'], [0, 'Sans barre']].map(([b, l]) => `<option value="${b}" ${b === bar ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div><div id="calc-body">${calcBody(load, bar)}</div></div>` : ''}</div>`;
}
document.addEventListener('input', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-calc-load]')) return;
S.calcLoad = S.calcLoad || {}; S.calcLoad[t.dataset.calcLoad] = t.value;
const b = document.getElementById('calc-body'); if (b) b.innerHTML = calcBody(num(t.value), S.calcBar != null ? S.calcBar : 20);
});
document.addEventListener('change', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-calc-bar]')) return;
S.calcBar = Number(t.value); const li = document.querySelector('[data-calc-load]'); const b = document.getElementById('calc-body'); if (b) b.innerHTML = calcBody(num(li && li.value), S.calcBar);
});
/* ----- records en séance ----- */
function checkPR(name, row) {
if (!row || row.failed || !(row.reps > 0) || !(num(row.load_kg) > 0) || row.reps > 15) return;
const load = num(row.load_kg); const e1 = e1rm(load, row.reps);
const rec = S.records.find((r) => norm(r.exercise) === norm(name));
if (!rec) { S.records.push({ exercise: name, best_load: load, best_reps: row.reps, best_e1rm: Math.round(e1 * 10) / 10 }); return; }
const prevE = num(rec.best_e1rm) || 0, prevL = num(rec.best_load) || 0;
const isE = e1 > prevE + 0.05, isL = load > prevL + 0.01; if (!isE && !isL) return;
S.run.prs = S.run.prs || []; S.run.prs.push({ name, setId: row.id, load, reps: row.reps, e1: Math.round(e1 * 10) / 10, prevE, prevL });
toast(isL ? `🏆 Nouveau record sur ${name} : ${fmt(load)} kg (avant ${fmt(prevL)} kg) !` : `🏆 Nouveau record sur ${name} : 1RM estimé ${fmt(e1, 1)} kg (avant ${fmt(prevE, 1)}) !`, false, 'pr', 4500);
if (navigator.vibrate) try { navigator.vibrate([80, 60, 80]); } catch (e) { /* ignore */ }
rec.best_e1rm = Math.max(prevE, e1); rec.best_load = Math.max(prevL, load); if (isL) rec.best_reps = row.reps;
}
/* ----- mensurations mensuelles ----- */
const MEAS = [['chest', 'Poitrine', 'Poitrine'], ['waist', 'Taille', 'Taille'], ['shoulders', 'Épaules', 'Épaules'], ['arm_relaxed', 'Bras à froid', 'Bras froid'], ['arm_flexed', 'Bras contracté', 'Bras contracté'], ['thigh_knee', 'Cuisse (au-dessus du genou)', 'Cuisse genou'], ['thigh_adductor', 'Cuisse adducteurs (endroit le plus gros)', 'Cuisse adduct.'], ['calf', 'Mollet', 'Mollet']];
const curMonth = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' })); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-01'; };
const monthFr = (m) => new Date(m + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
const monthShort = (m) => new Date(m + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
const lastDayFr = () => { const m = curMonth(); const d = new Date(m + 'T12:00:00'); return new Date(d.getFullYear(), d.getMonth() + 1, 0).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); };
function measChart(rows, key) {
const pts = rows.filter((r) => num(r[key]) > 0).map((r) => ({ m: r.month, v: num(r[key]) }));
if (!pts.length) return '<p class="empty" style="margin:0">Pas encore de valeur pour cette mesure.</p>';
const W = 360, H = 180, pl = 34, pr = 26, pt = 22, pb = 26;
const vs = pts.map((p) => p.v); let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 2) { lo -= 1; hi += 1; } const pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
const x = (i) => pts.length === 1 ? (pl + (W - pl - pr) / 2) : pl + i * (W - pl - pr) / (pts.length - 1);
const y = (v) => pt + (hi - v) / (hi - lo) * (H - pt - pb);
const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
const d = pts.length > 1 ? pts[pts.length - 1].v - pts[0].v : null;
return `<svg class="meas-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution">
${ticks.map((t) => `<line x1="${pl}" x2="${W - pr}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" class="mg"/><text x="${pl - 6}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end" class="mt">${fmt(Math.round(t * 2) / 2)}</text>`).join('')}
<path d="${path}" class="ml"/>
${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4.5" class="md"/><text x="${x(i).toFixed(1)}" y="${(y(p.v) - 10).toFixed(1)}" text-anchor="middle" class="mv">${fmt(p.v)}</text><text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${pts.length > 1 && i === pts.length - 1 ? 'end' : (pts.length > 1 && i === 0 ? 'start' : 'middle')}" class="mt">${monthShort(p.m)}</text>`).join('')}
</svg>${d != null ? `<span class="t-13 c-lilac">${d > 0 ? '+' : ''}${fmt(d, 1)} cm depuis ${monthFr(pts[0].m)}</span>` : ''}`;
}
function measBlock(rows, selKey, actKey) {
const sel = selKey || 'arm_flexed';
return `<div class="seg meas-seg" role="tablist">${MEAS.map(([k, , sh]) => `<button role="tab" class="${k === sel ? 'on' : ''}" data-act="${actKey}" data-v="${k}">${sh}</button>`).join('')}</div>
${measChart(rows, sel)}
<details class="meas-tbl"><summary class="t-13 c-lilac">Voir le tableau mois par mois</summary><div class="ed-table-wrap"><table class="ed-table"><thead><tr><th>Mois</th>${MEAS.map(([, , sh]) => `<th>${sh}</th>`).join('')}</tr></thead><tbody>${rows.slice().reverse().map((r) => `<tr><td>${monthShort(r.month)}</td>${MEAS.map(([k]) => `<td>${num(r[k]) > 0 ? fmt(num(r[k])) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
function viewMyMeasures() {
const cm = curMonth(); const cur = S.meas.find((m) => m.month === cm) || {};
return `<form class="card" data-form="meas" novalidate><div class="row between"><h2>📏 Mensurations · ${monthFr(cm)}</h2>${cur.id ? '<span class="tag done">Remplies</span>' : '<span class="tag todo">À faire</span>'}</div>
<span class="t-13 c-muted">En centimètres, à prendre au même moment de la journée (idéalement le matin à jeun). Modifiable jusqu’au ${lastDayFr()} ; le formulaire repart à zéro le mois suivant.</span>
<div class="ath-grid">${MEAS.map(([k, l]) => `<label class="field">${l}<input class="input" name="${k}" inputmode="decimal" placeholder="cm" value="${num(cur[k]) > 0 ? fmt(num(cur[k])) : ''}"></label>`).join('')}</div>
<div class="err" id="ms-err" role="alert"></div>
<button class="btn primary" type="submit">${cur.id ? 'Mettre à jour' : 'Enregistrer mes mensurations'}</button>
</form>
${S.meas.length ? `<div class="card"><h2>Évolution de tes mensurations</h2>${measBlock(S.meas, S.measSel, 'meas-sel')}</div>` : ''}`;
}
async function loadCoachMeas(id) {
const C = S.coach; C.meas = C.meas || {}; C.meas[id] = 'loading';
try { C.meas[id] = (await q(sb.from('measurements').select('*').eq('student_id', id).order('month'))) || []; } catch (e) { C.meas[id] = []; }
render();
}
function viewCoachMeas(id, nick) {
const C = S.coach; C.meas = C.meas || {}; const rows = C.meas[id];
if (rows === undefined) { loadCoachMeas(id); return ''; }
if (rows === 'loading') return '';
const filled = rows.some((r) => r.month === curMonth());
return `<div class="card"><div class="row between"><h2>📏 Mensurations</h2><span class="tag ${filled ? 'done' : 'run'}">${monthFr(curMonth())} : ${filled ? 'remplies' : 'pas encore remplies'}</span></div>
${rows.length ? measBlock(rows, C.measSel, 'cmeas-sel') : `<p class="empty" style="margin:0">${esc(nick)} n’a pas encore rentré de mensurations.</p>`}</div>`;
}
function viewProgres() {
const orms = S.records.filter((r) => r.best_e1rm != null).sort((a, b) => b.best_e1rm - a.best_e1rm).slice(0, 5);
const weeks = [...new Set(S.best.map((b) => b.week_order))].sort((a, b) => b - a);
let lifts = [], wNow = '', wPrev = '';
if (weeks.length >= 2) {
const now = S.best.filter((b) => b.week_order === weeks[0]); const pr = S.best.filter((b) => b.week_order === weeks[1]);
wNow = now[0] ? now[0].week_label : ''; wPrev = pr[0] ? pr[0].week_label : '';
now.forEach((b) => { const p = pr.find((x) => norm(x.exercise) === norm(b.exercise)); if (p && b.best_load_kg != null && p.best_load_kg != null) lifts.push({ name: b.exercise, prev: p.best_load_kg, now: b.best_load_kg, d: b.best_load_kg - p.best_load_kg }); });
lifts.sort((a, b) => b.now - a.now); lifts = lifts.slice(0, 8);
}
return `<div class="screen">
<div class="head"><span class="kicker">Progression</span><h1 class="lg">Tes progrès</h1></div>
${viewMotiv()}
${S.bw ? viewMyWeight() : ''}
${S.meas ? viewMyMeasures() : ''}
${S.oneRm.length ? `<div class="card accent"><div class="row between" style="margin-bottom:6px"><h2>Tes 1RM testés</h2><span class="t-12 c-muted">notés par Lucas</span></div>${oneRmGroups(S.oneRm).map((x) => `<div class="list-row" style="justify-content:space-between"><span class="col"><span class="t-14 t-strong">${esc(x.name)}</span><span class="t-12 c-muted">${dShort(x.last.tested_on)}${x.prev ? ' · avant : ' + fmt(x.prev.load_kg) + ' kg' : ''}${x.last.note ? ' · ' + esc(x.last.note) : ''}</span></span><span class="row" style="gap:10px">${oneRmDelta(x)}<span class="mid-num">${fmt(x.last.load_kg)} kg</span></span></div>`).join('')}</div>` : ''}
<div class="card"><div class="row between" style="margin-bottom:6px"><h2>1RM estimés</h2><span class="t-12 c-muted">d’après ta meilleure série</span></div>
${orms.length ? orms.map((o) => `<div class="list-row" style="justify-content:space-between"><span class="col"><span class="t-14 t-strong">${esc(o.exercise)}</span><span class="t-12 c-muted">${fmt(o.best_load)} kg × ${o.best_reps}</span></span><span class="mid-num">${fmt(o.best_e1rm, 1)} kg</span></div>`).join('') : '<p class="empty">Note tes premières séries pour voir apparaître tes 1RM estimés.</p>'}
</div>
${lifts.length ? `<div class="card"><h2 style="margin-bottom:6px">Charges clés (meilleure série)</h2>
<div class="grid-head"><span>Exercice</span><span>${esc(wPrev)}</span><span>${esc(wNow)}</span><span>Δ</span></div>
${lifts.map((l) => `<div class="grid-row"><span>${esc(l.name)}</span><span class="c-muted">${fmt(l.prev)}</span><span class="t-strong">${fmt(l.now)}</span><span class="t-strong ${l.d > 0 ? 'c-green' : (l.d < 0 ? 'c-red' : 'c-muted')}">${l.d > 0 ? '+' : ''}${fmt(l.d)}</span></div>`).join('')}
</div>` : ''}
<button class="btn dark" data-act="go" data-to="records">Voir tous mes records</button>
</div>`;
}
function viewPhotos() {
const wk = curWeek();
const weeks = photoWeeks(S.photos); if (!weeks.includes(wk)) weeks.unshift(wk);
const sel = S.photoWeek && weeks.includes(S.photoWeek) ? S.photoWeek : wk;
const rows = S.photos.filter((r) => r.week_start === sel);
const editable = sel === wk;
return `<div class="screen">
<button class="link-btn" data-act="go" data-to="accueil" style="align-self:flex-start;text-decoration:none;padding:0">← Accueil</button>
<div class="head"><span class="kicker">Bilan photo</span><h1 class="lg">${editable ? 'Tes photos de la semaine' : 'Bilan précédent'}</h1><span class="sub">${weekLabel(sel)} · ${rows.length}/6 photos</span></div>
${editable ? `<div class="card flat"><span class="t-14" style="line-height:1.5">Une photo à froid et une en pose pour chaque côté. Pour les poses, choisis celle que tu veux et note-la si tu le souhaites. Même endroit et même lumière chaque semaine pour bien voir l’évolution.</span><span class="t-12 c-muted">Tes photos ne sont visibles que par toi et Lucas.</span></div>` : ''}
${editable ? ciCard() : ''}
${photoWeekPicker(weeks, sel)}
${photoGrid(rows, editable)}
${editable && rows.length === 6 ? '<span class="t-14 c-green t-strong" style="text-align:center">Bilan photo complet ✓ Lucas le reçoit automatiquement.</span>' : ''}
</div>`;
}
function photoCard() {
const n = S.photos.filter((r) => r.week_start === curWeek()).length;
return `<button class="tap card row" data-act="go" data-to="photos" style="flex-direction:row;min-height:56px">${svg(CAMERA, 22, '#B8A6FF')}<span class="col grow"><span class="t-14 t-strong">Bilan photo de la semaine</span><span class="t-12 c-muted">${n === 6 ? 'Complet' : n + ' / 6 photos'}</span></span><span class="tag ${n === 6 ? 'done' : (n ? 'run' : 'todo')}">${n === 6 ? 'Fait' : (n ? 'En cours' : 'À faire')}</span></button>`;
}
function viewRecords() {
const rows = S.records.slice().sort((a, b) => (b.best_load || 0) - (a.best_load || 0));
return `<div class="screen">
<div class="head"><span class="kicker">Records</span><h1 class="lg">Mes records</h1><span class="sub">Ta meilleure charge par exercice, calculée à partir de tes séries.</span></div>
${rows.length ? `<div class="card" style="gap:0">${rows.map((r) => `<div class="list-row" style="justify-content:space-between"><span class="col"><span class="t-14 t-strong">${esc(r.exercise)}</span><span class="t-12 c-muted">1RM estimé ${fmt(r.best_e1rm, 1)} kg</span></span><span class="t-15 t-strong">${fmt(r.best_load)} kg × ${r.best_reps}</span></div>`).join('')}</div>` : '<div class="card"><p class="empty">Pas encore de record : ils apparaissent dès que tu notes tes séries.</p></div>'}
</div>`;
}
function viewMessages() {
store.set('lac_seen_' + S.me.id, new Date().toISOString());
const wall = S.recapBg && S.recapBg.chat_bg_url;
return `${wall ? `<div class="chat-wall" style="background-image:linear-gradient(180deg,rgba(12,8,26,.5),rgba(12,8,26,.32) 40%,rgba(12,8,26,.62)),url('${esc(wall)}')"></div>` : ''}<div class="screen${wall ? ' has-wall' : ''}" style="padding-bottom:calc(170px + var(--safe-b))">
<div class="row chat-head" style="padding:4px 4px 10px;border-bottom:1px solid var(--line)">${S.recapBg && S.recapBg.avatar_url ? `<img class="coach-av" src="${esc(S.recapBg.avatar_url)}" alt="Lucas Amardeil" width="44" height="44">` : '<span class="num-badge" style="width:44px;height:44px;border-radius:22px;color:#B8A6FF">LA</span>'}<span class="col"><span class="t-15 t-strong">Lucas Amardeil</span><span class="t-12 c-muted">Ton coach · répond sous 24 h en semaine</span></span></div>
<div class="chat">${S.messages.length ? S.messages.map((m) => `<div class="bubble-wrap ${m.author === 'student' ? 'me' : 'them'} ${m.author === 'auto' ? 'auto' : ''}"><span class="bubble-meta">${m.author === 'auto' ? 'Réponse automatique · ' : ''}${dateFr(m.created_at, { weekday: 'short', day: '2-digit', month: '2-digit' })} ${timeFr(m.created_at)}</span><span class="bubble">${esc(m.body)}</span></div>`).join('') : '<p class="empty">Pose ta question, signale une douleur ou raconte ta séance : Lucas te répond ici.</p>'}<span id="chat-end"></span></div>
</div>
<form class="composer" data-form="msg"><label class="sr-only" for="msg-in">Écrire un message</label><input id="msg-in" class="input" name="body" autocomplete="off" placeholder="Écris à ton coach…"><button class="send" type="submit" aria-label="Envoyer">${svg('M5 12h14M13 6l6 6-6 6', 20, '#120E24', 2.2)}</button></form>`;
}
function viewMyAthlete() {
const a = S.myAth || {};
if (a.student_filled_at) return `<div class="card"><h2>📝 Ma fiche athlète</h2><span class="t-13 c-muted">✅ Envoyée à Lucas le ${dtFr(a.student_filled_at)}. Merci ! Si quelque chose change (blessure, poids…), préviens-le dans Messages.</span></div>`; const v = (f) => esc(a[f] == null ? '' : (['height_cm', 'start_weight', 'target_weight'].includes(f) ? fmt(num(a[f])) : String(a[f])));
return `<form class="card" data-form="myath" novalidate id="myath"><h2>📝 Ma fiche athlète</h2><span class="t-13 c-muted">Ces infos sont envoyées uniquement à Lucas, pour adapter ton programme. Tu ne la remplis qu’une fois : vérifie bien avant d’envoyer.</span>
<div class="ath-grid">
<label class="field">Date de naissance<input class="input" type="date" name="birth_date" value="${v('birth_date')}"></label>
<label class="field">Sexe<select class="input" name="sex"><option value="">—</option>${['Homme', 'Femme'].map((o) => `<option ${a.sex === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
<label class="field">Taille (cm)<input class="input" name="height_cm" inputmode="decimal" placeholder="ex. 178" value="${v('height_cm')}"></label>
<label class="field">Poids actuel (kg)<input class="input" name="start_weight" inputmode="decimal" placeholder="ex. 75,5" value="${v('start_weight')}"></label>
<label class="field">Poids visé (kg)<input class="input" name="target_weight" inputmode="decimal" value="${v('target_weight')}"></label>
<label class="field">Niveau<select class="input" name="level"><option value="">—</option>${['Débutant (moins d’1 an)', 'Intermédiaire (1 à 3 ans)', 'Confirmé (plus de 3 ans)'].map((o) => `<option ${a.level === o ? 'selected' : ''}>${o}</option>`).join('')}${a.level && !['Débutant (moins d’1 an)', 'Intermédiaire (1 à 3 ans)', 'Confirmé (plus de 3 ans)'].includes(a.level) ? `<option selected>${esc(a.level)}</option>` : ''}</select></label>
<label class="field">Téléphone<input class="input" type="tel" name="phone" value="${v('phone')}"></label>
<label class="field ath-wide">Ton objectif<textarea class="textarea" rows="2" name="goal" placeholder="ex. prendre du muscle, perdre 5 kg, préparer une compétition…">${v('goal')}</textarea></label>
<label class="field ath-wide">Blessures, douleurs ou antécédents<textarea class="textarea" rows="2" name="injuries" placeholder="Rien à signaler ? Écris « aucune ».">${v('injuries')}</textarea></label>
</div>
<div class="err" id="ma-err" role="alert"></div>
<button class="btn primary" type="submit">Envoyer ma fiche à Lucas</button>
</form>`;
}
function viewCompte() {
return `<div class="screen">${brand(false)}
<div class="head"><span class="kicker">Mon compte</span><h1>${esc(S.role === 'coach' ? 'Lucas' : S.role === 'client' ? ((S.cl && S.cl.name) || '') : (S.me && (S.me.first_name || S.me.nickname)) || '')}</h1><span class="sub">${esc(S.user.email)}</span></div>
${pushCard(false)}
${S.role === 'student' && S.myAth ? viewMyAthlete() : ''}
<form class="card" data-form="chpass" novalidate><h2>Changer mon mot de passe</h2>
<label class="field">Nouveau mot de passe<input class="input" type="password" name="p1" autocomplete="new-password" minlength="8" required></label>
<label class="field">Confirme-le<input class="input" type="password" name="p2" autocomplete="new-password" minlength="8" required></label>
<div class="err" id="cp-err" role="alert"></div>
<button class="btn primary" type="submit">Enregistrer</button>
</form>
${S.role === 'coach' ? viewAvatarCard() + viewChatBgCard() + viewRecapBgCard() : ''}
${S.role === 'coach' ? `<div class="card"><h2>Progression des charges</h2><p class="empty" style="margin:0">Dans l’éditeur, la charge proposée augmente de ce pas quand l’élève a fait le haut de la fourchette sur toutes ses séries, sans échec et sans dépasser l’effort prévu. Sinon, elle reste identique.</p><label class="field">Pas de progression<select class="input" data-step="1">${[1, 1.25, 2, 2.5, 5].map((v) => `<option value="${v}" ${Number(S.coach.me && S.coach.me.load_step) === v ? 'selected' : ''}>${fmt(v)} kg</option>`).join('')}</select></label></div>` : ''}
<p class="t-12 c-muted" style="text-align:center;margin:0">Version de l’app : ${APP_VERSION}</p>
<div class="card"><h2>Installer l’app sur ton téléphone</h2><p class="empty" style="margin:0">iPhone : dans Safari, touche Partager puis « Sur l’écran d’accueil ».<br>Android : dans Chrome, menu ⋮ puis « Installer l’application ».</p></div>
<button class="btn dark" data-act="logout">Se déconnecter</button>
</div>`;
}
/* ----- coach ----- */
function viewCoach() {
const C = S.coach;
const unread = Object.values(C.threads).reduce((a, t) => a + t.filter((m) => m.author === 'student' && !m.read_at).length, 0);
let body = '';
if (S.screen === 'eleves') body = viewCoachEleves();
else if (S.screen === 'cmessages') body = viewCoachMessages();
else if (S.screen === 'compte') body = viewCompte();
else if (S.screen === 'programmes') body = viewEditor();
else if (S.screen === 'presentiel') body = viewPresentiel();
else if (S.screen === 'paiements') body = viewPayments();
else body = viewCoachActivite();
const wdn = C.todo ? C.todo.items.filter((i) => i.type === 'weekdone' && i.fresh).length : 0;
return body + nav([['activite', 'Activité', ICON.pulse, wdn || ''], ['eleves', 'Élèves', ICON.group], ['programmes', 'Programmes', ICON.week], ['presentiel', 'Présentiel', ICON.lift], ['paiements', 'Paiements', ICON.euro], ['cmessages', 'Messages', ICON.chat, unread || ''], ['compte', 'Compte', ICON.user]]);
}
function studentPick() {
const C = S.coach;
return `<div class="student-pick" role="tablist" aria-label="Élève">${C.students.map((s) => { const un = (C.threads[s.id] || []).filter((m) => m.author === 'student' && !m.read_at).length; return `<button role="tab" aria-selected="${C.stu === s.id}" class="${C.stu === s.id ? 'on' : ''}" data-act="pick-stu" data-id="${s.id}">${esc(s.nickname)}${un && S.screen === 'cmessages' ? '<span class="dot-new"></span>' : ''}</button>`; }).join('')}</div>`;
}
function viewCoachActivite() {
const C = S.coach;
return `<div class="screen">${brand(false)}
<div class="head"><span class="kicker">Espace coach</span><h1>Activité</h1></div>
${viewWatch()}
${viewTodo()}
<div class="seg" role="tablist"><button role="tab" class="${C.act === 'remarques' ? 'on' : ''}" data-act="seg" data-v="remarques">Remarques</button><button role="tab" class="${C.act === 'seances' ? 'on' : ''}" data-act="seg" data-v="seances">Séances</button></div>
${C.act === 'remarques'
? (C.remarks.length ? C.remarks.map((r) => `<div class="card tight"><span class="t-13 t-strong">${esc(r.header)}</span><span class="t-14 c-soft">${esc(r.body_text)}</span></div>`).join('') : '<div class="card"><p class="empty">Aucune remarque pour l’instant.</p></div>')
: (C.sessions.length ? C.sessions.map((r) => `<button class="card tight tap sd-link" data-act="sd-open" data-ds="${r.id}"><span class="row between" style="gap:8px"><span class="t-13 t-strong">${esc(r.header)}</span><span class="t-12 c-lilac" style="white-space:nowrap">Voir le détail ›</span></span><span class="t-13 c-muted pre" style="line-height:1.5">${esc(r.detail)}</span></button>`).join('') : '<div class="card"><p class="empty">Aucune séance notée pour l’instant.</p></div>')}
</div>`;
}
function viewCoachEleves() {
const C = S.coach; const d = C.detail;
const stu = C.students.find((s) => s.id === C.stu);
return `<div class="screen">
<div class="head"><span class="kicker">Espace coach</span><h1>Élèves</h1></div>
${studentPick()}
${!stu ? '' : !d ? '<div class="boot" style="min-height:120px"><div class="spinner"></div></div>' : `
${inviteCard(stu)}
${viewAthlete('stu', stu.id, stu.nickname)}
${viewCoachWeight(stu.id, stu.nickname)}
${viewCoachCheckins(stu.id, stu.nickname)}
${viewCoachMeas(stu.id, stu.nickname)}
<div class="card"><div class="row between"><span class="col"><span class="t-12 c-muted">Programme en ligne</span><span class="t-17 t-strong">${d.prog ? 'Semaine ' + esc(d.prog.week_label) : 'Aucun programme'}${d.prog ? blockPill(d.prog) : ''}</span></span>${d.prog ? statusTag(d.prog) : ''}</div>
<span class="t-13 c-muted">Échelle d’effort : ${esc(stu.effort_scale || 'RIR')}${d.avgW ? ' · poids moyen 7 j : ' + d.avgW : ''}</span></div>
${d.prog ? `<form class="card" data-form="coachmsg"><h2>Le mot de la semaine</h2><textarea class="textarea" rows="4" name="msg" placeholder="Message affiché sur l’accueil de ${esc(stu.nickname)}">${esc(d.prog.coach_message || '')}</textarea><button class="btn primary small" type="submit" style="align-self:flex-start">Enregistrer</button></form>` : ''}
${(() => { const weeks = photoWeeks(d.photos); const sel = C.photoWeek && weeks.includes(C.photoWeek) ? C.photoWeek : weeks[0]; const rows = d.photos.filter((r) => r.week_start === sel); return `<div class="card"><div class="row between"><h2>Bilans photo</h2>${sel ? `<span class="t-12 c-muted">${rows.length}/6 photos</span>` : ''}</div>${sel ? `<span class="t-13 c-muted">${weekLabel(sel)}${sel === curWeek() ? ' (cette semaine)' : ''}</span>${photoWeekPicker(weeks, sel)}${photoGrid(rows, false)}` : `<p class="empty">${esc(stu.nickname)} n’a pas encore envoyé de bilan photo.</p>`}</div>`; })()}
<div class="card" style="gap:0"><div class="row between" style="margin-bottom:6px;gap:8px"><h2>Séances de la semaine</h2>${d.prog && d.summary.some((s) => s.lines_done) ? `<button class="btn dark small" data-act="wr-open" data-stu="${C.stu}" data-prog="${d.prog.id}">Récap de la semaine</button>` : ''}</div>${d.summary.length ? d.summary.map((s, i) => `<button class="list-row tap sd-row" data-act="sd-open" data-ps="${s.planned_session_id}" style="${i ? '' : 'border-top:none'}"><span class="col grow"><span class="t-14 t-strong">${esc(s.session_name)}${s.has_pain ? ' <span class="c-red t-12">· douleur signalée</span>' : ''}</span><span class="t-12 c-muted">${s.lines_done}/${s.lines_total} lignes · ${fmt(Math.round(s.tonnage_kg || 0), 0)} kg${s.readiness ? ` · <span class="c-lilac">forme ${s.readiness}/10</span>` : ''}${s.difficulty ? ` · <span class="c-lilac">difficulté ${s.difficulty}/10</span>` : ''}</span></span><span class="tag ${s.lines_done >= s.lines_total && s.lines_total ? 'done' : (s.lines_done ? 'run' : 'todo')}">${s.lines_done >= s.lines_total && s.lines_total ? 'Fait' : (s.lines_done ? 'En cours' : 'À faire')}</span><span class="c-muted" aria-hidden="true">›</span></button>`).join('') : '<p class="empty">Pas de séance cette semaine.</p>'}</div>
${d.weeks && d.weeks.length ? `<div class="card"><div class="row between" style="gap:8px"><h2>📊 Récaps des semaines</h2><span class="t-12 c-muted">Clique sur une semaine pour ouvrir son récap</span></div><div class="wk-recaps">${d.weeks.map((w) => `<button class="wk-rc ${d.prog && w.id === d.prog.id ? 'cur' : ''}" data-act="wr-open" data-stu="${C.stu}" data-prog="${w.id}"><strong>${esc(w.week_label)}</strong>${w.block_week ? `<small>Sem. ${w.block_week}/${w.cycle_len || 4}</small>` : ''}${w.status !== 'published' ? '<small class="c-muted">brouillon</small>' : ''}</button>`).join('')}</div></div>` : ''}
${viewOneRmCoach(d, stu)}
<div class="card" style="gap:0"><h2 style="margin-bottom:6px">Meilleures charges</h2>${d.records.length ? d.records.map((r, i) => `<div class="list-row" style="justify-content:space-between;${i ? '' : 'border-top:none'}"><span class="t-14">${esc(r.exercise)}</span><span class="t-14 t-strong">${fmt(r.best_load)} kg × ${r.best_reps}</span></div>`).join('') : '<p class="empty">Pas encore de records.</p>'}</div>`}
</div>`;
}
function viewCoachMessages() {
const C = S.coach; const stu = C.students.find((s) => s.id === C.stu);
const th = C.threads[C.stu] || [];
return `<div class="screen" style="padding-bottom:calc(170px + var(--safe-b))">
<div class="head"><span class="kicker">Espace coach</span><h1>Messages</h1></div>
${studentPick()}
<div class="chat">${th.length ? th.map((m) => `<div class="bubble-wrap ${m.author === 'coach' ? 'me' : 'them'} ${m.author === 'auto' ? 'auto' : ''}"><span class="bubble-meta">${m.author === 'student' ? esc(stu ? stu.nickname : '') + ' · ' : (m.author === 'auto' ? 'Auto · ' : '')}${dateFr(m.created_at, { weekday: 'short', day: '2-digit', month: '2-digit' })} ${timeFr(m.created_at)}</span><span class="bubble">${esc(m.body)}</span></div>`).join('') : `<p class="empty">Aucun message avec ${esc(stu ? stu.nickname : 'cet élève')} pour l’instant.</p>`}<span id="chat-end"></span></div>
</div>
<form class="composer qr-composer" data-form="cmsg"><div class="qr-row">${(C.qr || []).map((r) => `<span class="qr-chip"><button type="button" data-act="qr-use" data-id="${r.id}" title="${esc(r.body)}">${esc(r.body.length > 42 ? r.body.slice(0, 40) + '…' : r.body)}</button><button type="button" class="qr-x" data-act="qr-del" data-id="${r.id}" aria-label="Supprimer cette réponse rapide">✕</button></span>`).join('')}<button type="button" class="qr-add" data-act="qr-save" title="Garder le texte écrit comme réponse rapide">☆ Garder ce texte</button></div><label class="sr-only" for="cmsg-in">Répondre</label><input id="cmsg-in" class="input" name="body" autocomplete="off" placeholder="Répondre à ${esc(stu ? stu.nickname : '')}…"><button class="send" type="submit" aria-label="Envoyer">${svg('M5 12h14M13 6l6 6-6 6', 20, '#120E24', 2.2)}</button></form>`;
}
/* ---------- éditeur de programmes (coach) ---------- */
const LINE_COLS = [
['exercise', 'Exercice', 'text', 'Nom de l’exercice'],
['set_type', 'Type de série', 'text', ''],
['sets', 'Séries', 'num', ''],
['reps', 'Reps', 'text', ''],
['effort_target', 'Effort', 'text', ''],
['rest', 'Repos', 'text', ''],
['imposed_load', 'Charge', 'text', ''],
['load_inc', '+ kg / sem.', 'sel', ''],
['tempo', 'Tempo', 'text', ''],
['variant', 'Variante', 'text', ''],
['ramp', 'Montée', 'text', ''],
['video_url', 'Vidéo', 'text', 'lien']
];
const nextLabel = (lbl) => { const m = String(lbl || '').match(/^(.*?)(\d+)(\D*)$/); return m ? m[1] + (parseInt(m[2], 10) + 1) + m[3] : (lbl ? lbl + ' (2)' : 'W1'); };
const warmToText = (w) => {
if (!w) return '';
try {
const v = typeof w === 'string' ? JSON.parse(w) : w;
const items = Array.isArray(v) ? v : (v.items || []);
return items.map((it) => Array.isArray(it) ? (it[1] ? it[0] + ' — ' + it[1] : it[0]) : ((it.name || it.exercise || '') + ((it.dose || it.reps) ? ' — ' + (it.dose || it.reps) : ''))).join('\n');
} catch (e) { return ''; }
};
const textToWarm = (txt) => {
const items = String(txt || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
const m = l.match(/^(.*?)\s+[—–-]\s+(.*)$/) || l.match(/^(.*?)\s*:\s+(.*)$/);
return m ? [m[1].trim(), m[2].trim()] : [l, ''];
});
return items.length ? items : null;
};
function edSaved(ok) {
const el = document.getElementById('ed-status');
if (el) { el.textContent = ok ? 'Enregistré ✓' : 'Erreur d’enregistrement'; el.className = 't-13 ' + (ok ? 'c-green' : 'c-red'); }
}
async function loadEditor(pid) {
const C = S.coach; const stu = C.stu; if (!stu) return;
const keep = C.ed && C.ed.stu === stu ? C.ed : null;
C.ed = { stu, progs: keep ? keep.progs : null, pid: pid || (keep && keep.pid) || null, sessions: null };
render();
try {
const progs = await q(sb.from('programs').select('id,week_label,week_order,block_week,cycle_len,status,coach_message,published_at,publish_at,archived,starts_on,is_rest').eq('student_id', stu).order('week_order', { ascending: false }));
if (C.stu !== stu) return;
C.ed.progs = progs || []; C.ed.showHidden = keep ? keep.showHidden : false;
if (!C.ed.pid || !C.ed.progs.some((p) => p.id === C.ed.pid && (!p.archived || C.ed.showHidden))) { const v = C.ed.progs.find((p) => !p.archived); C.ed.pid = v ? v.id : null; }
await loadEditorWeek();
} catch (e) { /* toast */ }
render();
}
async function loadEditorWeek() {
const ed = S.coach.ed; if (!ed || !ed.pid) { if (ed) ed.sessions = []; return; }
const pid = ed.pid;
const ss = await q(sb.from('planned_sessions').select('id,program_id,name,position,warmup').eq('program_id', pid).order('position'));
const ids = ss.map((s) => s.id);
const lines = ids.length ? await q(sb.from('planned_lines').select('*').in('session_id', ids).order('position')) : [];
const done = ids.length ? await q(sb.from('done_sessions').select('planned_session_id').in('planned_session_id', ids), true).catch(() => []) : [];
const nt = ed.tpl ? null : await q(sb.from('coach_week_notes').select('body').eq('program_id', pid).maybeSingle(), true).catch(() => null);
const sn = ed.tpl ? null : await q(sb.from('student_week_notes').select('body,updated_at').eq('program_id', pid).maybeSingle(), true).catch(() => null);
if (ed.pid !== pid) return;
ed.note = nt ? (nt.body || '') : ''; ed.stuNote = sn || null;
ed.sessions = ss.sort((a, b) => a.position - b.position).map((s) => ({ ...s, done: done.some((d) => d.planned_session_id === s.id), lines: lines.filter((l) => l.session_id === s.id).sort((a, b) => a.position - b.position) }));
if (ed.tpl) { ed.prev = null; return; }
await loadPrevPerf().catch((e) => { console.error(e); ed.prev = null; });
}
function viewEditor() {
const C = S.coach; const ed = C.ed; const stu = C.students.find((s) => s.id === C.stu);
const tabs = `<div class="seg" role="tablist" style="max-width:640px">${[['weeks', 'Semaines'], ['progs', 'Programmes types'], ['lib', 'Bibliothèque'], ['tpl', 'Modèles']].map(([k, l]) => `<button role="tab" class="${(C.edTab || 'weeks') === k ? 'on' : ''}" data-act="ed-tab" data-v="${k}">${l}</button>`).join('')}</div>`;
if (C.edTab === 'progs') return `<div class="screen ed"><div class="head"><span class="kicker">Espace coach</span><h1>Programmes</h1></div>${tabs}${C.ed && C.ed.tpl ? viewTplEditor() : viewProgTemplates()}</div>`;
if (C.edTab === 'lib') return `<div class="screen ed"><div class="head"><span class="kicker">Espace coach</span><h1>Programmes</h1></div>${tabs}${viewLibrary()}</div>`;
if (C.edTab === 'tpl') return `<div class="screen ed"><div class="head"><span class="kicker">Espace coach</span><h1>Programmes</h1></div>${tabs}${viewTemplates()}</div>`;
const head = `<div class="head"><span class="kicker">Espace coach</span><h1>Programmes</h1></div>${tabs}<div class="row" style="flex-wrap:wrap;gap:10px">${studentPick()}<button class="btn dark small" data-act="ed-new-all">+ Nouvelle semaine pour tous les élèves</button></div>`;
if (!stu) return `<div class="screen">${head}</div>`;
if (!ed || !ed.progs || !ed.sessions) return `<div class="screen">${head}<div class="boot" style="min-height:160px"><div class="spinner"></div></div></div>`;
const p = ed.progs.find((x) => x.id === ed.pid);
const nHid = ed.progs.filter((w) => w.archived).length;
const SEL = ed.sel; const selBar = SEL ? (() => { const n = SEL.length; const allIds = ed.progs.map((w) => w.id); const hidIds = ed.progs.filter((w) => w.archived).map((w) => w.id); const all = n === allIds.length && n > 0; const selW = ed.progs.filter((w) => SEL.includes(w.id)); const anyVis = selW.some((w) => !w.archived), anyHid = selW.some((w) => w.archived);
return `<div class="ed-selbar"><span class="t-14 t-strong">${n ? `${n} semaine${n > 1 ? 's' : ''} sélectionnée${n > 1 ? 's' : ''}` : 'Touche les semaines à sélectionner'}</span><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn dark small" data-act="ed-sel-all">${all ? '☐ Tout désélectionner' : '☑ Tout sélectionner'}</button>${hidIds.length ? `<button class="btn dark small" data-act="ed-sel-hidden">🙈 Les masquées (${hidIds.length})</button>` : ''}${anyVis ? `<button class="btn dark small" data-act="ed-sel-hide" data-v="1">🙈 Masquer</button>` : ''}${anyHid ? `<button class="btn dark small" data-act="ed-sel-hide" data-v="0">👁 Réafficher</button>` : ''}${n ? `<button class="btn small ed-sel-del" data-act="ed-sel-del">🗑 Supprimer (${n})</button>` : ''}<button class="btn dark small" data-act="ed-sel-off">Terminer</button></div></div>`; })() : '';
const weeks = selBar + `<div class="ed-weeks">${ed.progs.filter((w) => SEL || !w.archived || ed.showHidden || w.id === ed.pid).map((w) => SEL ? `<button class="ed-week ${SEL.includes(w.id) ? 'sel' : ''} ${w.archived ? 'hid' : ''}" data-act="ed-sel-toggle" data-id="${w.id}"><span class="t-14 t-strong">${SEL.includes(w.id) ? '☑' : '☐'} ${esc(w.week_label)}${w.block_week ? ` <span class="c-lilac t-12">· S${w.block_week}</span>` : ''}</span>${w.archived ? '<span class="tag todo">Masquée</span>' : statusTag(w)}</button>` : `<button class="ed-week ${w.id === ed.pid ? 'on' : ''} ${w.archived ? 'hid' : ''}" data-act="ed-pick" data-id="${w.id}"><span class="t-14 t-strong">${esc(w.week_label)}${w.block_week ? ` <span class="c-lilac t-12">· S${w.block_week}</span>` : ''}</span>${w.archived ? '<span class="tag todo">Masquée</span>' : statusTag(w)}<span class="wk-eye" role="button" tabindex="0" data-act="ed-quick-hide" data-id="${w.id}" title="${w.archived ? 'Réafficher' : 'Masquer'} ${esc(w.week_label)}" aria-label="${w.archived ? 'Réafficher' : 'Masquer'} ${esc(w.week_label)}">${w.archived ? '👁' : '🙈'}</span></button>`).join('')}${!SEL && ed.progs.length > 1 ? `<button class="ed-week ed-hidtoggle" data-act="ed-sel-on"><span class="t-13">☑ Sélectionner plusieurs</span></button>` : ''}${nHid && !SEL ? `<button class="ed-week ed-hidtoggle" data-act="ed-toggle-hidden"><span class="t-13">${ed.showHidden ? '🙈 Cacher les semaines masquées' : `👁 Voir les semaines masquées (${nHid})`}</span></button>` : ''}</div>`;
const clip = edClip();
const toolbar = `<div class="row" style="flex-wrap:wrap;gap:8px">${clip ? `<button class="btn green small" data-act="ed-paste">📥 Coller ${esc(clip.label)}${clip.nick ? ' (' + esc(clip.nick) + ')' : ''}</button>` : ''}<button class="btn primary small" data-act="ed-new">+ Nouvelle semaine${p ? ' (copie de ' + esc(p.week_label) + ')' : ''}</button>${p ? `<button class="btn dark small" data-act="ed-new-empty">+ Semaine vide</button><select class="input" data-cycle-new="1" style="height:40px;width:auto" aria-label="Créer un cycle"><option value="">+ Cycle de plusieurs semaines…</option>${[4, 8, 12].map((n) => `<option value="${n}">${n} semaines (copies de ${esc(p.week_label)})</option>`).join('')}</select><button class="btn dark small" data-act="ed-export" data-scope="week">⬇ Télécharger ${esc(p.week_label)} (Excel)</button><button class="btn dark small" data-act="ed-export" data-scope="all">⬇ Tout l’historique (Excel)</button>` : ''}</div>`;
if (!p) return `<div class="screen">${head}${ed.progs.length ? `<div class="ed-top">${weeks}${toolbar}</div>` : toolbar}<div class="card"><p class="empty">${nHid && nHid === ed.progs.length ? `Toutes les semaines de ${esc(stu.nickname)} sont masquées. Clique sur « Voir les semaines masquées » pour les retrouver, ou crée une nouvelle semaine.` : `Aucun programme pour ${esc(stu.nickname)}. Crée sa première semaine.`}</p></div></div>`;
const ws = weekStatus(p); const pub = ws.key === 'pub';
const scale = stu.effort_scale === 'RPE' ? 'RPE' : 'RIR'; const step = Number(C.me && C.me.load_step) || 2.5;
const sugN = ed.prev ? allSuggestions().length : 0;
return `<div class="screen ed">
${head}
<div class="ed-top">${weeks}${toolbar}</div>
<div class="card ed-weekcard">
<div class="row between" style="flex-wrap:wrap;gap:10px">
<label class="field" style="flex:0 0 180px">Nom de la semaine<input class="input" data-ed="prog" data-id="${p.id}" data-f="week_label" value="${esc(p.week_label)}"></label>
<label class="field" style="flex:0 0 172px">Semaine du cycle<select class="input" data-ed="prog" data-id="${p.id}" data-f="block_week"><option value="">Aucune</option>${Array.from({ length: cycLen(p) }, (_, i) => i + 1).map((n) => `<option value="${n}" ${Number(p.block_week) === n ? 'selected' : ''}>Semaine ${n} / ${cycLen(p)}</option>`).join('')}</select></label>
<label class="field" style="flex:0 0 130px">Durée du cycle<select class="input" data-ed="prog" data-id="${p.id}" data-f="cycle_len">${[4, 8, 12].map((n) => `<option value="${n}" ${cycLen(p) === n ? 'selected' : ''}>${n} semaines</option>`).join('')}</select></label>
<label class="row rest-toggle" style="gap:8px;align-items:center;flex:0 0 auto;padding:10px 12px;border-radius:12px;background:${p.is_rest ? 'rgba(111,211,160,.14)' : 'rgba(255,255,255,.04)'}"><input type="checkbox" data-ed="prog" data-id="${p.id}" data-f="is_rest" ${p.is_rest ? 'checked' : ''}> <span class="t-14 t-strong">🌴 Semaine de pause</span></label>
<span class="col grow" style="min-width:200px"><span class="t-14 t-strong">${p.archived ? 'Masquée : ' + esc(stu.nickname) + ' ne la voit pas' : pub ? 'Publiée : ' + esc(stu.nickname) + ' la voit dans son app' : (ws.key === 'sched' ? 'Programmée : visible par ' + esc(stu.nickname) + ' le ' + dtFr(p.publish_at) : 'Brouillon : ' + esc(stu.nickname) + ' ne la voit pas encore')}</span><span class="t-12 c-muted">${pub ? (p.starts_on && p.starts_on > isoDay(new Date()) ? `Visible dès maintenant · séances lançables à partir du ${dateLong(p.starts_on)}.` : 'Tes modifications sont visibles tout de suite.') : 'Publie-la maintenant ou programme sa publication.'}</span>${pub || ws.key === 'sched' ? `<label class="t-12 c-muted" style="display:flex;gap:6px;align-items:center;margin-top:4px">Séances lançables à partir du <input type="date" class="input" style="height:32px;width:auto;padding:0 8px" data-ed="prog" data-id="${p.id}" data-f="starts_on" value="${esc(p.starts_on || '')}"></label>` : ''}</span>
<span id="ed-status" class="t-13 c-muted" role="status"></span>
<button class="btn dark small" data-act="wr-open" data-stu="${stu.id}" data-prog="${p.id}">📊 Récap de la semaine</button>
<button class="btn dark small" data-act="ed-copy">📋 Copier cette semaine</button>
${p.archived ? '' : (pub ? `<button class="btn dark small" data-act="ed-unpublish">Repasser en brouillon</button>` : `<button class="btn green small" data-act="ed-publish">Publier maintenant</button>`)}
<button class="link-btn c-red" data-act="ed-del-week">🗑 Supprimer cette semaine</button>
${p.archived ? '' : `<button class="link-btn" data-act="ed-hide-week">🙈 Masquer cette semaine</button>`}
</div>
${p.archived ? `<div class="row sched-row hid-banner"><span class="t-13 grow">🙈 <strong>Semaine masquée</strong> : ${esc(stu.nickname)} ne la voit plus dans son app et elle ne compte plus dans ses courbes. Tu peux toujours la consulter et la modifier ici.</span><button class="btn primary small" data-act="ed-unhide-week">Réafficher</button></div>` : ''}
${!pub ? `<div class="row sched-row">${ws.key === 'sched' ? `<span class="t-13">🗓️ Publication automatique le <strong>${dtFr(p.publish_at)}</strong></span><button class="link-btn" data-act="ed-unschedule">Annuler la programmation</button>` : `<label class="field" style="flex:0 0 auto">Programmer la publication<input class="input" type="datetime-local" id="ed-sched" style="height:42px"></label><button class="btn dark small" data-act="ed-schedule">Programmer</button>`}</div>` : ''}
${ed.prev ? `<div class="row sched-row"><span class="t-13 c-muted grow">Sous chaque ligne : ce que ${esc(stu.nickname)} a fait en ${esc(ed.prev.label)}, et la charge proposée (pas : ${fmt(step)} kg, modifiable dans Compte).</span>${sugN ? `<button class="btn primary small" data-act="ed-apply-all">Appliquer les ${sugN} charge${sugN > 1 ? 's' : ''} proposée${sugN > 1 ? 's' : ''}</button>` : ''}</div>` : ''}
<label class="field">Le mot de la semaine<textarea class="textarea" rows="2" data-ed="prog" data-id="${p.id}" data-f="coach_message" placeholder="Message affiché sur l’accueil de ${esc(stu.nickname)}">${esc(p.coach_message || '')}</textarea></label>
${p.is_rest || (ed.stuNote && ed.stuNote.body) ? `<div class="card" style="gap:6px;background:rgba(111,211,160,.08);border:1px solid rgba(111,211,160,.3)"><span class="t-14 t-strong">📝 Ce que ${esc(stu.nickname)} a fait cette semaine</span>${ed.stuNote && ed.stuNote.body ? `<span class="t-14" style="white-space:pre-wrap;line-height:1.5">${esc(ed.stuNote.body)}</span><span class="t-12 c-muted">Mis à jour ${dtFr(ed.stuNote.updated_at)}</span>` : `<span class="t-13 c-muted">${esc(stu.nickname)} n’a encore rien écrit.</span>`}</div>` : ''}
<label class="field wnote"><span>🔒 Mes notes privées sur ${esc(stu.nickname)} · ${esc(p.week_label)} <span class="t-12 c-muted">(visibles uniquement par toi)</span></span><textarea class="textarea" rows="3" data-wnote="${p.id}" placeholder="Ressenti, fatigue, blessures, idées pour la suite, points à surveiller…">${esc(C.ed.note || '')}</textarea></label>
</div>
${ed.sessions.map((s, si) => viewEdSession(s, si, ed.sessions.length, scale, step)).join('')}
<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn outline" data-act="ed-add-sess" style="flex:1;min-width:220px">+ Ajouter une séance vide</button>${(C.tpls || []).length ? `<select class="input" data-tpl-apply="1" style="flex:1;min-width:220px;height:52px"><option value="">+ Ajouter depuis un modèle…</option>${C.tpls.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>` : ''}</div>
<datalist id="dl-lib">${(C.lib || []).map((x) => `<option value="${esc(x.name)}"></option>`).join('')}</datalist>
</div>`;
}
function viewEdSession(s, si, n, scale, step) {
const cell = (l, [f, , type, ph]) => ED_CHOICES[f] ? `<td>${edSelect(l, f)}</td>` : `<td><input class="ed-in ${f === 'exercise' ? 'ed-ex' : ''}" ${type === 'num' ? 'inputmode="numeric"' : ''} data-ed="line" data-id="${l.id}" data-f="${f}" ${f === 'exercise' ? 'list="dl-lib"' : ''} value="${esc(l[f] == null ? '' : l[f])}" placeholder="${esc(ph)}" aria-label="${esc(f)}"></td>`;
return `<div class="card ed-sess">
<div class="row between" style="gap:10px;flex-wrap:wrap">
<span class="num-badge">${si + 1}</span>
<input class="input grow ed-sname" data-ed="sess" data-id="${s.id}" data-f="name" value="${esc(s.name)}" aria-label="Nom de la séance">
${s.done ? '<span class="tag done">Déjà faite</span>' : ''}
<span class="row" style="gap:4px">
<button class="icon-btn" data-act="ed-move-sess" data-id="${s.id}" data-d="-1" ${si === 0 ? 'disabled' : ''} aria-label="Monter la séance">↑</button>
<button class="icon-btn" data-act="ed-move-sess" data-id="${s.id}" data-d="1" ${si === n - 1 ? 'disabled' : ''} aria-label="Descendre la séance">↓</button>
<button class="btn dark small" data-act="tpl-save" data-id="${s.id}" title="Enregistrer cette séance comme modèle réutilisable">★ Modèle</button>
<button class="icon-btn" data-act="ed-del-sess" data-id="${s.id}" aria-label="Supprimer la séance">✕</button>
</span>
</div>
<label class="field">Échauffement <span class="t-12 c-muted" style="font-weight:400">— un exercice par ligne, ex. « Rotation int/ext — 3 × 10 »</span><textarea class="textarea" rows="${Math.max(2, warmToText(s.warmup).split('\n').length)}" data-ed="sess" data-id="${s.id}" data-f="warmup">${esc(warmToText(s.warmup))}</textarea></label>
<div class="ed-table-wrap"><table class="ed-table">
<thead><tr>${LINE_COLS.map((c) => `<th>${c[1]}</th>`).join('')}<th title="Exercice de force (compte pour les records)">Force</th><th></th></tr></thead>
<tbody>${s.lines.map((l, li) => `<tr>${LINE_COLS.map((c) => cell(l, c)).join('')}
<td style="text-align:center"><input type="checkbox" data-ed="line" data-id="${l.id}" data-f="is_strength" ${l.is_strength ? 'checked' : ''} aria-label="Exercice de force"></td>
<td class="ed-acts"><button data-act="ed-move-line" data-id="${l.id}" data-d="-1" ${li === 0 ? 'disabled' : ''} aria-label="Monter">↑</button><button data-act="ed-move-line" data-id="${l.id}" data-d="1" ${li === s.lines.length - 1 ? 'disabled' : ''} aria-label="Descendre">↓</button><button data-act="ed-dup-line" data-id="${l.id}" aria-label="Dupliquer la ligne">⧉</button><button data-act="ed-del-line" data-id="${l.id}" aria-label="Supprimer la ligne">✕</button></td></tr>${prevRow(s, l, scale, step)}`).join('')}</tbody>
</table></div>
<button class="btn dark small" data-act="ed-add-line" data-id="${s.id}" style="align-self:flex-start">+ Ajouter une ligne</button>
</div>`;
}
const ED_CHOICES = {
sets: { list: ['1', '2', '3', '4', '5'], other: false },
reps: { list: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '3-5', '4-6', '5-7', '6-8', '7-9', '8-10', '9-11', '10-12', '11-13', '12-14', '13-15', '10-15', '12-15'], other: true, ask: 'Répétitions (ex. 4-6, 8, AMRAP) :' },
rest: { list: ['1 min', '2 min', '2-3 min', '3-4 min', '3-5 min'], other: true, ask: 'Repos (ex. 90 s, 4 min) :' },
tempo: { list: ['3-1-X-0'], other: true, ask: 'Tempo (ex. 2-0-1-0) :' },
load_inc: { list: ['2.5', '5', '7.5', '10'], other: true, ask: 'Kilos à ajouter chaque semaine (ex. 1,25) :', label: (v) => '+' + fmt(Number(v)) + ' kg' }
};
function edSelect(l, f, kind = 'line') {
const c = ED_CHOICES[f]; const cur = l[f] == null ? '' : String(l[f]);
const opts = c.list.slice(); if (cur && !opts.includes(cur)) opts.push(cur);
return `<select class="ed-in ed-sel ${f === 'load_inc' && cur ? 'inc-on' : ''}" data-ed="${kind}" data-id="${l.id}" data-f="${f}" aria-label="${esc(f)}" ${f === 'load_inc' ? 'title="Kilos ajoutés automatiquement à la charge quand tu dupliques la semaine"' : ''}><option value="">—</option>${opts.map((o) => `<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${esc(c.label ? c.label(o) : o)}</option>`).join('')}${c.other ? '<option value="__other">Autre…</option>' : ''}</select>`;
}
const edSess = (id) => S.coach.ed.sessions.find((s) => s.id === id);
const edLine = (id) => { for (const s of S.coach.ed.sessions) { const l = s.lines.find((x) => x.id === id); if (l) return { s, l }; } return null; };
async function edField(el) {
const ed = S.coach.ed || {};
const kind = el.dataset.ed, id = el.dataset.id, f = el.dataset.f;
const rowOf = () => kind === 'lib' ? (S.coach.lib || []).find((x) => x.id === id) : (kind === 'tpl' ? (S.coach.tpls || []).find((x) => x.id === id) : null);
if (el.tagName === 'SELECT' && el.value === '__other') {
const x = kind === 'line' ? edLine(id) : { l: rowOf() }; const typed = prompt(ED_CHOICES[f].ask, x && x.l && x.l[f] ? x.l[f] : '');
if (typed == null || !typed.trim()) { render(); return; }
const o = document.createElement('option'); o.value = typed.trim(); el.appendChild(o); el.value = typed.trim();
}
let v = el.type === 'checkbox' ? el.checked : el.value.trim();
if (f === 'sets' || f === 'block_week' || f === 'cycle_len') v = v === '' ? null : (parseInt(v, 10) || null);
else if (f === 'load_inc') { v = v === '' ? null : num(String(v).replace('+', '').replace(/kg/i, '')); if (v != null && !(v > 0)) { toast('Indique un nombre de kilos positif.', true); render(); return; } }
else if (f === 'warmup') v = textToWarm(v);
else if (typeof v === 'string' && v === '' && f !== 'exercise' && f !== 'name' && f !== 'week_label') v = null;
if ((f === 'exercise' || f === 'name' || f === 'week_label') && !v) { toast('Ce champ ne peut pas être vide.', true); return; }
const table = { line: 'planned_lines', sess: 'planned_sessions', prog: 'programs', lib: 'exercises', tpl: 'session_templates' }[kind];
try {
await q(sb.from(table).update({ [f]: v }).eq('id', id));
if (kind === 'lib' || kind === 'tpl') { const r = rowOf(); if (r) r[f] = v; if (el.tagName === 'SELECT') render(); edSaved(true); return; }
if (kind === 'line') {
const x = edLine(id); if (x) x.l[f] = v;
const lib = f === 'exercise' && x ? libFind(v) : null;
if (lib) {
const patch = {}; if (lib.name !== v) patch.exercise = lib.name; ['tempo', 'rest', 'video_url', 'set_type'].forEach((k) => { if ((x.l[k] == null || x.l[k] === '') && lib[k]) patch[k] = lib[k]; }); if (lib.is_strength && !x.l.is_strength) patch.is_strength = true;
if (Object.keys(patch).length) { await q(sb.from('planned_lines').update(patch).eq('id', id)); Object.assign(x.l, patch); render(); toast('Réglages de la bibliothèque appliqués'); }
}
if (el.tagName === 'SELECT' || f === 'exercise') render();
}
else if (kind === 'sess') { const s = edSess(id); if (s) s[f] = v; }
else { const p = ed.progs.find((x) => x.id === id); if (p) p[f] = v; if (f === 'is_rest') { render(); toast(v ? 'Semaine de pause : l’élève verra une semaine de repos' : 'Semaine normale'); } if (f === 'cycle_len' && p && v && p.block_week > v) { p.block_week = v; await q(sb.from('programs').update({ block_week: v }).eq('id', id)); } if (f === 'week_label' || f === 'block_week' || f === 'cycle_len') render(); }
edSaved(true);
} catch (e) { edSaved(false); }
}
async function edRenumber(rows, table) {
const upd = [];
rows.forEach((r, i) => { if (r.position !== i + 1) { r.position = i + 1; upd.push(q(sb.from(table).update({ position: i + 1 }).eq('id', r.id))); } });
await Promise.all(upd);
}
function lineCopy(l, sessionId, pos) {
const o = { session_id: sessionId, position: pos };
['exercise', 'set_type', 'variant', 'ramp', 'tempo', 'sets', 'reps', 'effort_target', 'rest', 'imposed_load', 'load_inc', 'video_url', 'is_strength'].forEach((k) => { o[k] = l[k] == null ? (k === 'is_strength' ? false : null) : l[k]; });
return o;
}
function edClip() { try { return JSON.parse(localStorage.getItem('lac_week_clip') || 'null'); } catch (e) { return null; } }
async function edPasteWeek() {
const C = S.coach; const ed = C.ed; const clip = edClip(); if (!clip || !ed) return;
const maxOrder = ed.progs.reduce((a, p) => Math.max(a, p.week_order || 0), 0);
const label = (prompt(`Coller la semaine ${clip.label}${clip.nick ? ' de ' + clip.nick : ''}.\nNom de la nouvelle semaine :`, nextLabel(ed.progs[0] ? ed.progs[0].week_label : '')) || '').trim();
if (!label) return;
if (ed.progs.some((p) => norm(p.week_label) === norm(label))) { toast('Une semaine porte déjà ce nom.', true); return; }
try {
const lastV = ed.progs.find((x) => !x.archived) || ed.progs[0];
const prog = await copyProgram(C.stu, { id: clip.id }, label, maxOrder + 1, lastV ? nextBlock(lastV) : null, lastV ? cycLen(lastV) : 4, null, false);
toast(`Semaine ${label} collée à partir de ${clip.label} (brouillon)`); await loadEditor(prog.id);
} catch (e) { toast('Impossible de coller cette semaine.', true); await loadEditor(); }
}
async function edCreateWeek(copy) {
const C = S.coach; const ed = C.ed; const src = ed.progs.find((x) => x.id === ed.pid);
const maxOrder = ed.progs.reduce((a, p) => Math.max(a, p.week_order || 0), 0);
const proposal = nextLabel(ed.progs[0] ? ed.progs[0].week_label : '');
const label = (prompt('Nom de la nouvelle semaine :', proposal) || '').trim();
if (!label) return;
if (ed.progs.some((p) => norm(p.week_label) === norm(label))) { toast('Une semaine porte déjà ce nom.', true); return; }
try {
const lastV = ed.progs.find((x) => !x.archived) || ed.progs[0]; const prog = await copyProgram(C.stu, copy ? src : null, label, maxOrder + 1, nextBlock(lastV), cycLen(lastV), null, true);
toast(copy && src ? `Semaine ${label} créée à partir de ${src.week_label} (brouillon)` : `Semaine ${label} créée (brouillon)`);
await loadEditor(prog.id);
} catch (e) { await loadEditor(); }
}
/* ----- export Excel (CSV) ----- */
const csvCell = (v) => { const s = v == null ? '' : (typeof v === 'number' ? String(v).replace('.', ',') : String(v)); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csvRow = (a) => a.map(csvCell).join(';');
const dayFr = (d) => d ? new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
async function buildExport(stuId, progs) {
const pids = progs.map((p) => p.id);
const ss = pids.length ? await q(sb.from('planned_sessions').select('id,program_id,name,position').in('program_id', pids)) : [];
const sids = ss.map((s) => s.id);
const lines = sids.length ? await q(sb.from('planned_lines').select('*').in('session_id', sids)) : [];
const dss = sids.length ? await q(sb.from('done_sessions').select('id,planned_session_id,performed_at,duration_s,tonnage_kg,final_note,readiness,difficulty').in('planned_session_id', sids)) : [];
const dids = dss.map((d) => d.id);
const sets = dids.length ? await q(sb.from('done_sets').select('*').in('done_session_id', dids)) : [];
const rems = dids.length ? await q(sb.from('remarks').select('*').in('done_session_id', dids)) : [];
const dates = dss.map((d) => d.performed_at).filter(Boolean).sort();
let logs = [];
if (dates.length) {
const first = new Date(dates[0]); const mon = new Date(first.getFullYear(), first.getMonth(), first.getDate() - ((first.getDay() + 6) % 7));
const last = new Date(dates[dates.length - 1]); const sun = new Date(last.getFullYear(), last.getMonth(), last.getDate() + (7 - ((last.getDay() + 6) % 7)) - 1);
logs = await q(sb.from('daily_logs').select('log_date,fasting_weight,steps').eq('student_id', stuId).gte('log_date', isoDay(mon)).lte('log_date', isoDay(sun)).order('log_date'), true).catch(() => []);
}
const stu = S.coach.students.find((s) => s.id === stuId) || {};
const scale = stu.effort_scale || 'RIR';
const out = [csvRow(['Lucas Amardeil Coaching', 'Élève : ' + (stu.nickname || ''), 'Export du ' + new Date().toLocaleDateString('fr-FR')]), ''];
out.push(csvRow(['SÉANCES ET SÉRIES']));
out.push(csvRow(['Semaine', 'Séance', 'Faite le', 'Durée (min)', 'Exercice', 'Type de série', 'Prévu', 'Série n°', 'Charge (kg)', 'Reps', scale, 'Échec', 'Tonnage série (kg)', 'Remarque de l’élève']));
const ordered = progs.slice().sort((a, b) => (a.week_order || 0) - (b.week_order || 0));
ordered.forEach((p) => {
ss.filter((s) => s.program_id === p.id).sort((a, b) => a.position - b.position).forEach((s) => {
const ds = dss.find((d) => d.planned_session_id === s.id);
const sl = lines.filter((l) => l.session_id === s.id).sort((a, b) => a.position - b.position);
const done = ds ? sets.filter((x) => x.done_session_id === ds.id) : [];
const used = new Set();
sl.forEach((l) => {
const prev = [l.sets ? l.sets + ' × ' + (l.reps || '?') : (l.reps ? l.reps + ' reps' : ''), l.effort_target ? scale + ' ' + l.effort_target : '', l.imposed_load ? l.imposed_load + ' kg imposés' : '', l.rest ? 'repos ' + l.rest : ''].filter(Boolean).join(' · ');
const rem = ds ? (rems.find((r) => r.done_session_id === ds.id && norm(r.exercise) === norm(l.exercise)) || {}).body || '' : '';
const mine = done.filter((x) => x.planned_line_id === l.id).sort((a, b) => (a.set_number || 0) - (b.set_number || 0));
mine.forEach((x) => used.add(x.id));
const base = [p.week_label, s.name, ds ? dayFr(ds.performed_at) : 'Pas faite', ds && ds.duration_s ? Math.round(ds.duration_s / 60) : '', l.exercise, l.set_type || '', prev];
if (!mine.length) out.push(csvRow(base.concat(['', '', '', '', '', '', rem])));
mine.forEach((x, i) => out.push(csvRow(base.concat([x.set_number || i + 1, x.load_kg == null ? '' : Number(x.load_kg), x.reps == null ? '' : x.reps, x.effort || '', x.failed ? 'oui' : '', x.load_kg != null && x.reps != null ? Math.round(Number(x.load_kg) * x.reps * 10) / 10 : '', i === 0 ? rem : '']))));
});
done.filter((x) => !used.has(x.id)).forEach((x) => out.push(csvRow([p.week_label, s.name, ds ? dayFr(ds.performed_at) : '', '', x.exercise, '(série hors programme)', '', x.set_number || '', x.load_kg == null ? '' : Number(x.load_kg), x.reps == null ? '' : x.reps, x.effort || '', x.failed ? 'oui' : '', '', ''])));
if (ds && ds.final_note) out.push(csvRow([p.week_label, s.name, dayFr(ds.performed_at), '', 'Mot de fin de séance', '', '', '', '', '', '', '', '', ds.final_note]));
});
});
out.push('', csvRow(['BILAN PAR SÉANCE']), csvRow(['Semaine', 'Séance', 'Faite le', 'État de forme (1-10)', 'Difficulté (1-10)', 'Durée (min)', 'Tonnage total (kg)', 'Séries notées']));
ordered.forEach((p) => ss.filter((s) => s.program_id === p.id).sort((a, b) => a.position - b.position).forEach((s) => {
const ds = dss.find((d) => d.planned_session_id === s.id);
out.push(csvRow([p.week_label, s.name, ds ? dayFr(ds.performed_at) : 'Pas faite', ds && ds.readiness ? ds.readiness : '', ds && ds.difficulty ? ds.difficulty : '', ds && ds.duration_s ? Math.round(ds.duration_s / 60) : '', ds && ds.tonnage_kg != null ? Number(ds.tonnage_kg) : '', ds ? sets.filter((x) => x.done_session_id === ds.id).length : 0]));
}));
const orm = await q(sb.from('one_rm').select('*').eq('student_id', stuId).order('exercise').order('tested_on'), true).catch(() => []);
out.push('', csvRow(['1RM TESTÉS']), csvRow(['Exercice', 'Date du test', '1RM (kg)', 'Note']));
if (orm && orm.length) orm.forEach((r) => out.push(csvRow([r.exercise, dayFr(r.tested_on + 'T12:00:00'), Number(r.load_kg), r.note || ''])));
else out.push(csvRow(['Aucun 1RM enregistré']));
out.push('', csvRow(['POIDS À JEUN ET PAS']), csvRow(['Date', 'Poids à jeun (kg)', 'Pas']));
if (logs.length) logs.forEach((r) => out.push(csvRow([dayFr(r.log_date + 'T12:00:00'), r.fasting_weight == null ? '' : Number(r.fasting_weight), r.steps == null ? '' : r.steps])));
else out.push(csvRow(['Aucune donnée sur cette période']));
return String.fromCharCode(0xFEFF) + out.join('\r\n');
}
function downloadText(name, text) {
const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const ED_ACT = {
async 'ed-export'(el) {
const ed = S.coach.ed; const stu = S.coach.students.find((s) => s.id === S.coach.stu) || {};
const all = el.dataset.scope === 'all';
const progs = all ? ed.progs : ed.progs.filter((p) => p.id === ed.pid);
if (!progs.length) return;
el.disabled = true; const label = el.textContent; el.textContent = 'Préparation…';
try {
const txt = await buildExport(S.coach.stu, progs);
const slug = norm(stu.nickname || 'eleve').replace(/[^a-z0-9]+/g, '-');
downloadText(all ? `${slug}_historique_${isoDay(new Date())}.csv` : `${slug}_${norm(progs[0].week_label).replace(/[^a-z0-9]+/g, '-')}.csv`, txt);
toast('Fichier téléchargé');
} catch (e) { toast('Export impossible, réessaie.', true); }
el.disabled = false; el.textContent = label;
},
'ed-toggle-hidden'() { const ed = S.coach.ed; ed.showHidden = !ed.showHidden; if (!ed.showHidden) { const cur = ed.progs.find((x) => x.id === ed.pid); if (cur && cur.archived) { const v = ed.progs.find((x) => !x.archived); ed.pid = v ? v.id : null; ed.sessions = null; render(); loadEditorWeek().then(render); return; } } render(); },
'ed-sel-on'() { S.coach.ed.sel = []; render(); },
'ed-sel-off'() { S.coach.ed.sel = null; render(); },
'ed-sel-toggle'(el) { const ed = S.coach.ed; const id = el.dataset.id; ed.sel = ed.sel.includes(id) ? ed.sel.filter((x) => x !== id) : ed.sel.concat([id]); render(); },
'ed-sel-all'() { const ed = S.coach.ed; ed.sel = ed.sel.length === ed.progs.length ? [] : ed.progs.map((w) => w.id); render(); },
'ed-sel-hidden'() { const ed = S.coach.ed; ed.sel = ed.progs.filter((w) => w.archived).map((w) => w.id); render(); },
async 'ed-sel-hide'(el) {
const ed = S.coach.ed; const v = el.dataset.v === '1'; const ids = ed.progs.filter((w) => ed.sel.includes(w.id) && !!w.archived !== v).map((w) => w.id); if (!ids.length) return;
try { await q(sb.from('programs').update({ archived: v }).in('id', ids)); ed.progs.forEach((w) => { if (ids.includes(w.id)) w.archived = v; }); toast(`${ids.length} semaine${ids.length > 1 ? 's' : ''} ${v ? 'masquée' : 'réaffichée'}${ids.length > 1 ? 's' : ''}`); if (v && ids.includes(ed.pid) && !ed.showHidden) { const n = ed.progs.find((x) => !x.archived); ed.pid = n ? n.id : null; ed.sessions = null; } render(); if (!ed.sessions) await loadEditorWeek(); } catch (e) { /* toast */ }
},
async 'ed-sel-del'(el) {
const C = S.coach; const ed = C.ed; const W = ed.progs.filter((w) => ed.sel.includes(w.id)); if (!W.length) return; const stu = C.students.find((s) => s.id === C.stu) || {};
el.disabled = true;
let nDone = 0, nSess = 0;
try { const ps = (await q(sb.from('planned_sessions').select('id').in('program_id', W.map((w) => w.id)), true)) || []; nSess = ps.length; if (ps.length) nDone = ((await q(sb.from('done_sessions').select('id').in('planned_session_id', ps.map((x) => x.id)), true)) || []).length; } catch (e) { /* */ }
el.disabled = false;
const nVis = W.filter((w) => !w.archived && weekStatus(w).key === 'pub').length;
let msg = `Supprimer définitivement ${W.length} semaine${W.length > 1 ? 's' : ''} de ${stu.nickname || 'l’élève'} ?\n\n${W.map((w) => w.week_label).join(', ')}\n\n${nSess} séance${nSess > 1 ? 's' : ''} programmée${nSess > 1 ? 's' : ''} seront effacées, sans retour possible.`;
if (nVis) msg += `\n\n${nVis} de ces semaines ${nVis > 1 ? 'sont visibles' : 'est visible'} dans son app : ${nVis > 1 ? 'elles disparaîtront' : 'elle disparaîtra'}.`;
if (nDone) msg += `\n\n⚠️ ${stu.nickname || 'L’élève'} a déjà fait ${nDone} séance${nDone > 1 ? 's' : ''} dans ces semaines : tout ce qu’il a noté sera effacé et ses courbes et records seront recalculés. Pour garder ces données, utilise plutôt « Masquer ».`;
if (!confirm(msg)) return;
if (nDone && !confirm(`Dernière confirmation : effacer ${W.length} semaine${W.length > 1 ? 's' : ''} et ${nDone} séance${nDone > 1 ? 's' : ''} déjà faite${nDone > 1 ? 's' : ''} ?`)) return;
let ok = 0; for (const w of W) { try { await q(sb.rpc('delete_week', { pid: w.id })); ok++; } catch (e) { /* toast */ } }
toast(`${ok} semaine${ok > 1 ? 's' : ''} supprimée${ok > 1 ? 's' : ''}`); ed.sel = null; if (W.some((w) => w.id === ed.pid)) ed.pid = null; await loadEditor();
},
async 'ed-quick-hide'(el) {
const ed = S.coach.ed; const p = ed.progs.find((x) => x.id === el.dataset.id); if (!p) return;
const v = !p.archived;
try {
await q(sb.from('programs').update({ archived: v }).eq('id', p.id)); p.archived = v;
toast(`${p.week_label} ${v ? 'masquée' : 'réaffichée'}`);
if (v && p.id === ed.pid && !ed.showHidden) { const n = ed.progs.find((x) => !x.archived); ed.pid = n ? n.id : null; ed.sessions = null; render(); await loadEditorWeek(); }
render();
} catch (e) { /* toast */ }
},
async 'ed-hide-week'() {
const C = S.coach; const ed = C.ed; const p = ed.progs.find((x) => x.id === ed.pid); if (!p) return; const stu = C.students.find((s) => s.id === C.stu) || {};
if (!confirm(`Masquer ${p.week_label} ?\n\n${stu.nickname || 'L’élève'} ne la verra plus dans son app (ni dans ses courbes). Rien n’est supprimé : tu pourras la consulter et la réafficher quand tu veux.`)) return;
try { await q(sb.from('programs').update({ archived: true }).eq('id', p.id)); p.archived = true; toast(`${p.week_label} masquée`); render(); } catch (e) { /* toast */ }
},
async 'ed-unhide-week'() {
const ed = S.coach.ed; const p = ed.progs.find((x) => x.id === ed.pid); if (!p) return;
try { await q(sb.from('programs').update({ archived: false }).eq('id', p.id)); p.archived = false; toast(`${p.week_label} réaffichée`); render(); } catch (e) { /* toast */ }
},
async 'ed-pick'(el) { S.coach.ed.pid = el.dataset.id; S.coach.ed.sessions = null; render(); await loadEditorWeek(); render(); },
'ed-new'() { edCreateWeek(true); },
'ed-copy'() { const C = S.coach; const ed = C.ed; const p = ed && ed.progs.find((x) => x.id === ed.pid); if (!p) return; const stu = C.students.find((x) => x.id === C.stu); try { localStorage.setItem('lac_week_clip', JSON.stringify({ id: p.id, label: p.week_label, nick: stu ? stu.nickname : '' })); } catch (e) { /* stockage indisponible */ } toast(`Semaine ${p.week_label} copiée : ouvre un élève puis « Coller »`); render(); },
'ed-paste'() { edPasteWeek(); },
'ed-new-empty'() { edCreateWeek(false); },
async 'ed-publish'() {
const ed = S.coach.ed; const p = ed.progs.find((x) => x.id === ed.pid);
const stu = S.coach.students.find((s) => s.id === S.coach.stu) || {};
if (!confirm(`Publier la semaine ${p.week_label} ? ${stu.nickname || 'L’élève'} la verra tout de suite dans son app, et pourra lancer les séances à partir de lundi prochain.`)) return;
try { const now = new Date().toISOString(); const r = await q(sb.from('programs').update({ status: 'published', published_at: now, publish_at: null }).eq('id', p.id).select('starts_on').single()); p.status = 'published'; p.published_at = now; p.publish_at = null; p.starts_on = r && r.starts_on; toast('Semaine publiée'); render(); if (S.coach.detail) S.coach.detail = null; } catch (e) { /* toast */ }
},
async 'ed-unpublish'() {
const ed = S.coach.ed; const p = ed.progs.find((x) => x.id === ed.pid);
if (!confirm(`Repasser ${p.week_label} en brouillon ? L’élève ne la verra plus jusqu’à ce que tu la republies.`)) return;
try { await q(sb.from('programs').update({ status: 'draft', publish_at: null }).eq('id', p.id)); p.status = 'draft'; p.publish_at = null; p.starts_on = null; toast('Semaine repassée en brouillon'); render(); if (S.coach.detail) S.coach.detail = null; } catch (e) { /* toast */ }
},
async 'ed-del-week'() {
const ed = S.coach.ed; const p = ed.progs.find((x) => x.id === ed.pid);
if (!p) return; const stu = S.coach.students.find((s) => s.id === S.coach.stu) || {};
const nDone = ed.sessions.filter((s) => s.done).length; const vis = !p.archived && weekStatus(p).key === 'pub';
let msg = `Supprimer définitivement ${p.week_label} ?\n\n${ed.sessions.length === 0 ? 'Elle est vide.' : (ed.sessions.length === 1 ? 'Sa séance sera effacée' : `Ses ${ed.sessions.length} séances seront effacées`) + ', sans retour possible.'}`;
if (vis) msg += `\n\n${stu.nickname || 'L’élève'} la voit actuellement dans son app : elle disparaîtra.`;
if (nDone) msg += `\n\n⚠️ ${stu.nickname || 'L’élève'} a déjà fait ${nDone} séance${nDone > 1 ? 's' : ''} de cette semaine : tout ce qu’il a noté (charges, reps, remarques) sera effacé, et ses courbes et records seront recalculés sans. Pour garder ces données, utilise plutôt « Masquer cette semaine ».`;
if (!confirm(msg)) return;
if (nDone && !confirm(`Dernière confirmation : effacer ${p.week_label} et ${nDone > 1 ? `les ${nDone} séances déjà faites` : 'la séance déjà faite'} ?`)) return;
try { await q(sb.rpc('delete_week', { pid: p.id })); ed.pid = null; toast(`${p.week_label} supprimée`); await loadEditor(); } catch (e) { /* toast */ }
},
async 'ed-add-sess'() {
const ed = S.coach.ed;
const name = (prompt('Nom de la séance :', 'Séance ' + (ed.sessions.length + 1)) || '').trim(); if (!name) return;
try {
const s = await q(sb.from('planned_sessions').insert({ program_id: ed.pid, name, position: ed.sessions.length + 1 }).select('id,program_id,name,position,warmup').single());
const l = await q(sb.from('planned_lines').insert({ session_id: s.id, position: 1, exercise: 'Nouvel exercice', sets: 1 }).select('*').single());
ed.sessions.push({ ...s, done: false, lines: [l] }); render();
} catch (e) { /* toast */ }
},
async 'ed-del-sess'(el) {
const ed = S.coach.ed; const s = edSess(el.dataset.id);
const msg = s.done ? `« ${s.name} » a déjà été faite par l’élève. La supprimer la retirera de son programme (ses séries notées restent dans ses records). Continuer ?` : `Supprimer la séance « ${s.name} » et ses ${s.lines.length} lignes ?`;
if (!confirm(msg)) return;
try { await q(sb.from('planned_sessions').delete().eq('id', s.id)); ed.sessions = ed.sessions.filter((x) => x !== s); await edRenumber(ed.sessions, 'planned_sessions'); render(); toast('Séance supprimée'); } catch (e) { /* toast */ }
},
async 'ed-move-sess'(el) {
const ed = S.coach.ed; const i = ed.sessions.findIndex((x) => x.id === el.dataset.id); const j = i + parseInt(el.dataset.d, 10);
if (j < 0 || j >= ed.sessions.length) return;
[ed.sessions[i], ed.sessions[j]] = [ed.sessions[j], ed.sessions[i]];
try { await edRenumber(ed.sessions, 'planned_sessions'); } catch (e) { /* toast */ }
render();
},
async 'ed-add-line'(el) {
const s = edSess(el.dataset.id); const last = s.lines[s.lines.length - 1];
try { const l = await q(sb.from('planned_lines').insert({ session_id: s.id, position: s.lines.length + 1, exercise: 'Nouvel exercice', sets: 1, rest: last ? last.rest : null }).select('*').single()); s.lines.push(l); render(); const ins = document.querySelectorAll(`[data-id="${l.id}"][data-f="exercise"]`); if (ins[0]) { ins[0].focus(); ins[0].select(); } } catch (e) { /* toast */ }
},
async 'ed-dup-line'(el) {
const { s, l } = edLine(el.dataset.id); const i = s.lines.indexOf(l);
try { const n = await q(sb.from('planned_lines').insert(lineCopy(l, s.id, i + 2)).select('*').single()); s.lines.splice(i + 1, 0, n); await edRenumber(s.lines, 'planned_lines'); render(); } catch (e) { /* toast */ }
},
async 'ed-del-line'(el) {
const { s, l } = edLine(el.dataset.id);
if (s.lines.length === 1) { toast('Une séance doit garder au moins une ligne : supprime plutôt la séance.', true); return; }
if (!confirm(`Supprimer la ligne « ${l.exercise}${l.set_type ? ' · ' + l.set_type : ''} » ?`)) return;
try { await q(sb.from('planned_lines').delete().eq('id', l.id)); s.lines = s.lines.filter((x) => x !== l); await edRenumber(s.lines, 'planned_lines'); render(); } catch (e) { /* toast */ }
},
async 'ed-move-line'(el) {
const { s, l } = edLine(el.dataset.id); const i = s.lines.indexOf(l); const j = i + parseInt(el.dataset.d, 10);
if (j < 0 || j >= s.lines.length) return;
[s.lines[i], s.lines[j]] = [s.lines[j], s.lines[i]];
try { await edRenumber(s.lines, 'planned_lines'); } catch (e) { /* toast */ }
render();
}
};
/* ---------- gain de temps coach ---------- */
const DEFAULT_QR = [
'Bien joué ! On monte de 2,5 kg la semaine prochaine 💪',
'Envoie-moi une vidéo de ta série, que je regarde ta technique.',
'Bien reçu, je regarde ça et je te réponds rapidement.',
'Si la douleur persiste, on adapte l’exercice : dis-moi exactement où tu as mal.'
];
const nowIso = () => new Date().toISOString();
function weekStatus(p) {
if (!p) return { key: 'none', label: '' };
if (p.status === 'published') return { key: 'pub', label: 'Publié' };
if (p.publish_at && p.publish_at <= nowIso()) return { key: 'pub', label: 'Publié (auto)' };
if (p.publish_at) return { key: 'sched', label: 'Programmé' };
return { key: 'draft', label: 'Brouillon' };
}
const cycLen = (p) => Number(p && p.cycle_len) || 4;
const nextBlock = (p) => (p && p.block_week ? (p.block_week % cycLen(p)) + 1 : null);
const blockPill = (p) => (p && p.block_week ? `<span class="blk">Semaine ${p.block_week} / ${cycLen(p)}</span>` : '');
const wkKicker = (p) => (p.block_week ? `${esc(p.week_label)} ${blockPill(p)}` : 'Semaine ' + esc(p.week_label));
const statusTag = (p) => { const w = weekStatus(p); return `<span class="tag ${w.key === 'pub' ? 'todo' : (w.key === 'sched' ? 'run' : 'done')}">${w.label}</span>`; };
const dtFr = (d) => new Date(d).toLocaleString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
async function loadCoachExtras() {
const C = S.coach;
const [me, lib, tpls, qrs] = await Promise.all([
q(sb.from('coaches').select('id,load_step').maybeSingle(), true).catch(() => null),
q(sb.from('exercises').select('*').order('name'), true).catch(() => []),
q(sb.from('session_templates').select('*').order('name'), true).catch(() => []),
q(sb.from('quick_replies').select('*').order('created_at'), true).catch(() => [])
]);
C.me = me || { load_step: 2.5 }; C.lib = lib || []; C.tpls = tpls || []; C.qr = qrs || [];
if (!C.qr.length && me && !store.get('lac_qr_seeded', false)) {
try { C.qr = await q(sb.from('quick_replies').insert(DEFAULT_QR.map((body) => ({ body }))).select('*'), true); store.set('lac_qr_seeded', true); } catch (e) { /* rien */ }
}
}
/* ----- À traiter ----- */
async function loadTodo() {
const C = S.coach;
const since = store.get('lac_coach_seen', '') || new Date(Date.now() - 7 * 864e5).toISOString();
const ids = C.students.map((s) => s.id);
if (!ids.length) { C.todo = { since, items: [] }; return; }
const [pains, dss, photos, progs] = await Promise.all([
q(sb.from('remarks').select('id,done_session_id,exercise,body,created_at').eq('is_pain', true).gte('created_at', since).order('created_at', { ascending: false }), true).catch(() => []),
q(sb.from('done_sessions').select('id,student_id,planned_session_id,performed_at,duration_s,tonnage_kg,readiness,difficulty').gte('performed_at', since).order('performed_at', { ascending: false }), true).catch(() => []),
q(sb.from('photo_checks').select('student_id,week_start,taken_at').gte('taken_at', since), true).catch(() => []),
q(sb.from('programs').select('id,student_id,week_label,week_order,block_week,cycle_len,status,publish_at').in('student_id', ids).eq('archived', false).order('week_order', { ascending: false }), true).catch(() => [])
]);
const psIds = [...new Set((dss || []).map((d) => d.planned_session_id).filter(Boolean))];
const pss = psIds.length ? await q(sb.from('planned_sessions').select('id,name').in('id', psIds), true).catch(() => []) : [];
const painDs = [...new Set((pains || []).map((r) => r.done_session_id))].filter((id) => !(dss || []).some((d) => d.id === id));
const extraDs = painDs.length ? await q(sb.from('done_sessions').select('id,student_id').in('id', painDs), true).catch(() => []) : [];
const dsStu = {}; (dss || []).concat(extraDs || []).forEach((d) => { dsStu[d.id] = d.student_id; });
const latest = {}; (progs || []).forEach((p) => { if (!latest[p.student_id]) latest[p.student_id] = p; });
const pubLatest = Object.values(latest).filter((p) => weekStatus(p).key === 'pub');
const summ = pubLatest.length ? await q(sb.from('v_session_summary').select('student_id,week_order,lines_done,lines_total').in('student_id', pubLatest.map((p) => p.student_id)), true).catch(() => []) : [];
const nick = (id) => (C.students.find((s) => s.id === id) || {}).nickname || '';
const items = [];
try {
const lp = Object.values(latest).filter((p) => weekStatus(p).key === 'pub');
const wps = lp.length ? await q(sb.from('planned_sessions').select('id,program_id').in('program_id', lp.map((p) => p.id)), true) : [];
const wds = wps.length ? await q(sb.from('done_sessions').select('planned_session_id,performed_at,duration_s,tonnage_kg,readiness,difficulty').in('planned_session_id', wps.map((x) => x.id)), true) : [];
lp.forEach((p) => {
const ps = wps.filter((x) => x.program_id === p.id); if (!ps.length) return;
const ds = ps.map((x) => wds.find((d) => d.planned_session_id === x.id && d.duration_s)); if (ds.some((d) => !d)) return;
const at = ds.reduce((a, d) => (d.performed_at > a ? d.performed_at : a), '');
const ton = ds.reduce((a, d) => a + (num(d.tonnage_kg) || 0), 0); const fs = ds.filter((d) => d.readiness).map((d) => d.readiness);
items.push({ type: 'weekdone', wr: p.id, stu: p.student_id, at, fresh: at >= since, title: `Semaine ${p.week_label} terminée 🎉`, text: `${ds.length} séance${ds.length > 1 ? 's' : ''} · ${fmt(Math.round(ton), 0)} kg soulevés${fs.length ? ' · forme moyenne ' + fmt(fs.reduce((a, b) => a + b, 0) / fs.length, 1) + '/10' : ''} · voir le récap complet`, go: 'eleves' });
});
} catch (e) { /* non bloquant */ }
(pains || []).forEach((r) => items.push({ type: 'pain', stu: dsStu[r.done_session_id], at: r.created_at, title: `Douleur signalée · ${r.exercise}`, text: r.body, go: 'eleves' }));
Object.entries(C.threads).forEach(([sid, th]) => { const un = th.filter((m) => m.author === 'student' && !m.read_at); if (un.length) items.push({ type: 'msg', stu: sid, at: un[un.length - 1].created_at, title: `${un.length} message${un.length > 1 ? 's' : ''} non lu${un.length > 1 ? 's' : ''}`, text: un[un.length - 1].body, go: 'cmessages' }); });
(dss || []).filter((d) => d.duration_s).forEach((d) => items.push({ type: 'done', ds: d.id, stu: d.student_id, at: d.performed_at, title: `Séance terminée · ${((pss || []).find((p) => p.id === d.planned_session_id) || {}).name || ''}`, text: `${d.readiness ? formTxt(d.readiness) + ' · ' : ''}${d.difficulty ? diffTxt(d.difficulty) + ' · ' : ''}${Math.round(d.duration_s / 60)} min · ${fmt(Math.round(d.tonnage_kg || 0), 0)} kg soulevés`, go: 'eleves' }));
const ph = {}; (photos || []).forEach((r) => { const k = r.student_id + '|' + r.week_start; ph[k] = ph[k] || { stu: r.student_id, week: r.week_start, n: 0, at: r.taken_at }; ph[k].n++; if (r.taken_at > ph[k].at) ph[k].at = r.taken_at; });
Object.values(ph).forEach((x) => items.push({ type: 'photo', stu: x.stu, at: x.at, title: `Bilan photo reçu · ${x.n}/6`, text: weekLabel(x.week), go: 'eleves' }));
C.students.forEach((s) => {
const p = latest[s.id];
if (!p) { items.push({ type: 'week', stu: s.id, at: '', title: 'Aucun programme', text: 'Crée sa première semaine.', go: 'programmes' }); return; }
const w = weekStatus(p);
if (w.key === 'draft') items.push({ type: 'week', stu: s.id, at: '', title: `Brouillon ${p.week_label} à publier`, text: 'Il ne le voit pas encore.', go: 'programmes' });
else if (w.key === 'pub') {
const rows = (summ || []).filter((r) => r.student_id === s.id && r.week_order === p.week_order);
if (rows.length && rows.every((r) => Number(r.lines_done) > 0)) items.push({ type: 'week', stu: s.id, at: '', title: `${p.week_label} terminée : prépare la suite`, text: 'Toutes les séances ont été faites.', go: 'programmes' });
}
});
items.forEach((it) => { it.nick = nick(it.stu); });
const order = { weekdone: 0, pain: 1, msg: 2, week: 3, done: 4, photo: 5 };
items.sort((a, b) => (order[a.type] - order[b.type]) || String(b.at).localeCompare(String(a.at)));
C.todo = { since, items };
}
function viewTodo() {
const T = S.coach.todo;
if (!T) return '<div class="card"><div class="boot" style="min-height:80px"><div class="spinner"></div></div></div>';
const icon = { pain: '⚠️', msg: '💬', done: '✅', photo: '📷', week: '🗓️', weekdone: '🏁' };
return `<div class="card accent todo">
<div class="row between"><span class="col"><h2>À traiter</h2><span class="t-12 c-muted">Depuis le ${dtFr(T.since)}</span></span>${T.items.some((i) => i.type !== 'week' && i.type !== 'msg') ? '<button class="btn dark small" data-act="todo-seen">Tout marquer comme vu</button>' : ''}</div>
${T.items.length ? T.items.map((it) => `<button class="tap todo-item ${it.type}" data-act="todo-go" data-stu="${it.stu || ''}" data-to="${it.go}" ${it.ds ? `data-ds="${it.ds}"` : ''} ${it.wr ? `data-wr="${it.wr}"` : ''}><span class="todo-ic" aria-hidden="true">${icon[it.type]}</span><span class="col grow"><span class="t-14 t-strong">${esc(it.nick)} · ${esc(it.title)}</span>${it.text ? `<span class="t-13 c-muted todo-txt">${esc(it.text)}</span>` : ''}</span>${it.at ? `<span class="t-12 c-muted" style="white-space:nowrap">${dtFr(it.at)}</span>` : ''}</button>`).join('') : '<p class="empty" style="margin:0">Rien à traiter : tout est à jour 👌</p>'}
</div>`;
}
/* ----- semaine précédente & charge proposée ----- */
function repRange(txt) {
const s = String(txt || '');
const m = s.match(/(\d+)\s*[-–à]\s*(\d+)/); if (m) return [parseInt(m[1], 10), parseInt(m[2], 10)];
const n = s.match(/^\s*(\d+)\s*$/); if (n) return [parseInt(n[1], 10), parseInt(n[1], 10)];
return null;
}
function suggestLoad(line, rec, scale, step) {
if (!rec || !rec.sets.length) return null;
const loads = rec.sets.map((x) => num(x.load_kg)).filter((v) => v != null && v > 0);
if (!loads.length) return null;
const best = Math.max(...loads);
const range = repRange(line.reps || (rec.line && rec.line.reps));
const target = num(line.effort_target != null ? line.effort_target : (rec.line && rec.line.effort_target));
const effOk = (e) => { const v = num(e); if (target == null || v == null) return true; return scale === 'RPE' ? v <= target : v >= target; };
const top = range && rec.sets.every((x) => !x.failed && x.reps != null && x.reps >= range[1] && effOk(x.effort));
return top ? { load: Math.round((best + step) * 100) / 100, up: true } : { load: best, up: false };
}
async function loadPrevPerf() {
const ed = S.coach.ed; const cur = ed.progs.find((p) => p.id === ed.pid);
ed.prev = null;
if (!cur) return;
const prev = ed.progs.filter((p) => (p.week_order || 0) < (cur.week_order || 0)).sort((a, b) => b.week_order - a.week_order)[0];
if (!prev) return;
const ss = await q(sb.from('planned_sessions').select('id,name').eq('program_id', prev.id), true).catch(() => []);
const sids = ss.map((s) => s.id);
const lines = sids.length ? await q(sb.from('planned_lines').select('id,session_id,exercise,set_type,reps,effort_target,position').in('session_id', sids), true).catch(() => []) : [];
const dss = sids.length ? await q(sb.from('done_sessions').select('id,planned_session_id').in('planned_session_id', sids), true).catch(() => []) : [];
const sets = dss.length ? await q(sb.from('done_sets').select('done_session_id,planned_line_id,exercise,set_number,load_kg,reps,effort,failed').in('done_session_id', dss.map((d) => d.id)), true).catch(() => []) : [];
const recs = lines.map((l) => {
const s = ss.find((x) => x.id === l.session_id) || {};
return { line: l, sess: norm(s.name), ex: norm(l.exercise), type: norm(l.set_type), sets: sets.filter((x) => x.planned_line_id === l.id).sort((a, b) => (a.set_number || 0) - (b.set_number || 0)) };
}).filter((r) => r.sets.length);
ed.prev = { label: prev.week_label, recs };
}
function prevFor(sess, l) {
const P = S.coach.ed && S.coach.ed.prev; if (!P) return null;
const sn = norm(sess.name), ex = norm(l.exercise), ty = norm(l.set_type);
const exact = P.recs.find((r) => r.sess === sn && r.ex === ex && r.type === ty) || (ty && P.recs.find((r) => r.ex === ex && r.type === ty));
if (exact) return exact;
const k = sess.lines.filter((x) => norm(x.exercise) === ex).indexOf(l);
const same = P.recs.filter((r) => r.ex === ex && r.sess === sn).sort((a, b) => (a.line.position || 0) - (b.line.position || 0));
const any = same.length ? same : P.recs.filter((r) => r.ex === ex).sort((a, b) => (a.line.position || 0) - (b.line.position || 0));
return any[k] || any[0] || null;
}
function prevRow(sess, l, scale, step) {
const rec = prevFor(sess, l); if (!rec) return '';
const sg = suggestLoad(l, rec, scale, step);
const done = rec.sets.map((x) => `${fmt(x.load_kg)}×${x.reps == null ? '?' : x.reps}${x.effort ? ' @' + x.effort : ''}${x.failed ? ' (échec)' : ''}`).join(' · ');
const cur = num(l.imposed_load);
return `<tr class="ed-prev"><td colspan="13"><span class="c-muted">${esc(S.coach.ed.prev.label)} :</span> ${esc(done)}${sg ? ` <span class="ed-sug ${sg.up ? 'up' : ''}">→ ${sg.up ? 'proposé' : 'garder'} ${fmt(sg.load)} kg${sg.up ? ' (haut de fourchette atteint)' : ''}</span>${cur === sg.load ? ' <span class="c-green">✓ appliqué</span>' : ` <button class="link-btn" data-act="ed-apply-sug" data-id="${l.id}" data-v="${sg.load}">Appliquer</button>`}` : ''}</td></tr>`;
}
function allSuggestions() {
const ed = S.coach.ed; const stu = S.coach.students.find((s) => s.id === S.coach.stu) || {};
const out = [];
ed.sessions.forEach((s) => s.lines.forEach((l) => { const sg = suggestLoad(l, prevFor(s, l), stu.effort_scale === 'RPE' ? 'RPE' : 'RIR', Number(S.coach.me && S.coach.me.load_step) || 2.5); if (sg && num(l.imposed_load) !== sg.load) out.push({ l, load: sg.load }); }));
return out;
}
/* ----- copie de semaine (un ou tous les élèves) ----- */
const bumpLoad = (l) => { const inc = num(l.load_inc); const m = String(l.imposed_load || '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg)?$/i); if (!(inc > 0) || !m) return l; return { ...l, imposed_load: fmt(num(m[1]) + inc) }; };
async function copyProgram(stuId, src, label, order, block, len, extra, progress) {
const prog = await q(sb.from('programs').insert({ student_id: stuId, week_label: label, week_order: order, status: 'draft', block_week: block || null, cycle_len: block ? (len || 4) : null, ...(extra || {}) }).select('id,week_label,week_order,block_week,cycle_len,status,coach_message,published_at,publish_at').single());
if (src) {
const ss = await q(sb.from('planned_sessions').select('id,name,position,warmup').eq('program_id', src.id).order('position'));
const ids = ss.map((s) => s.id);
const lines = ids.length ? await q(sb.from('planned_lines').select('*').in('session_id', ids)) : [];
for (const s of ss) {
const ns = await q(sb.from('planned_sessions').insert({ program_id: prog.id, name: s.name, position: s.position, warmup: s.warmup }).select('id').single());
const sl = lines.filter((l) => l.session_id === s.id);
if (sl.length) await q(sb.from('planned_lines').insert(sl.map((l) => lineCopy(progress ? bumpLoad(l) : l, ns.id, l.position))));
}
}
return prog;
}
/* ----- bibliothèque & modèles ----- */
const libFind = (name) => (S.coach.lib || []).find((x) => norm(x.name) === norm(name));
function viewLibrary() {
const C = S.coach; const lib = C.lib || [];
return `<div class="card">
<div class="row between" style="flex-wrap:wrap;gap:8px"><span class="col"><h2>Bibliothèque d’exercices</h2><span class="t-12 c-muted">Quand tu choisis un de ces exercices dans un programme, tempo, repos, vidéo et « force » se remplissent tout seuls (seulement les cases vides). Colonne « Muscles » : ce qui s’affiche sur la planche anatomique de l’élève. « auto » = déduit du nom ; clique pour corriger.</span></span>
<span class="row" style="gap:8px"><button class="btn dark small" data-act="lib-import">Importer depuis mes programmes</button><button class="btn primary small" data-act="lib-add">+ Ajouter un exercice</button></span></div>
<span id="ed-status" class="t-13 c-muted" role="status"></span>
${lib.length ? `<div class="ed-table-wrap"><table class="ed-table lib-table"><thead><tr><th>Exercice</th><th>Type de série</th><th>Tempo</th><th>Repos</th><th>Vidéo</th><th>Force</th><th>Muscles</th><th></th></tr></thead><tbody>
${lib.map((x) => `<tr><td><input class="ed-in ed-ex" data-ed="lib" data-id="${x.id}" data-f="name" value="${esc(x.name)}" aria-label="Nom"></td>
<td><input class="ed-in" data-ed="lib" data-id="${x.id}" data-f="set_type" value="${esc(x.set_type || '')}" aria-label="Type de série"></td>
<td>${edSelect(x, 'tempo', 'lib')}</td><td>${edSelect(x, 'rest', 'lib')}</td>
<td><input class="ed-in" data-ed="lib" data-id="${x.id}" data-f="video_url" value="${esc(x.video_url || '')}" placeholder="lien" aria-label="Vidéo"></td>
<td style="text-align:center"><input type="checkbox" data-ed="lib" data-id="${x.id}" data-f="is_strength" ${x.is_strength ? 'checked' : ''} aria-label="Force"></td>
<td><button class="mus-sum" data-act="lib-mus-open" data-id="${x.id}" aria-label="Muscles de ${esc(x.name)}">${musSummary(x)}</button></td>
<td class="ed-acts"><button data-act="lib-del" data-id="${x.id}" aria-label="Supprimer">✕</button></td></tr>
${S.coach.libMus === x.id ? `<tr class="mus-edit"><td colspan="8">${musEditor(x)}</td></tr>` : ''}`).join('')}
</tbody></table></div>` : '<p class="empty" style="margin:0">Ta bibliothèque est vide. Clique sur « Importer depuis mes programmes » pour la remplir avec les exercices que tu utilises déjà.</p>'}
</div>`;
}
function viewTemplates() {
const tpls = S.coach.tpls || [];
return `<div class="card">
<span class="col"><h2>Modèles de séances</h2><span class="t-12 c-muted">Pour créer un modèle : dans une semaine, clique sur « ★ Modèle » en haut d’une séance. Pour l’utiliser : « Ajouter depuis un modèle » en bas d’une semaine, pour n’importe quel élève.</span></span>
<span id="ed-status" class="t-13 c-muted" role="status"></span>
${tpls.length ? tpls.map((t) => `<div class="list-row"><input class="input grow" data-ed="tpl" data-id="${t.id}" data-f="name" value="${esc(t.name)}" aria-label="Nom du modèle" style="height:44px"><span class="t-13 c-muted" style="white-space:nowrap">${(t.lines || []).length} lignes</span><button class="icon-btn" data-act="tpl-del" data-id="${t.id}" aria-label="Supprimer le modèle">✕</button></div>`).join('') : '<p class="empty" style="margin:0">Aucun modèle pour l’instant.</p>'}
</div>`;
}
/* ----- programmes types (4 / 8 / 12 semaines) & cycles ----- */
async function loadProgTemplates() {
const C = S.coach;
try {
const [t, w] = await Promise.all([q(sb.from('prog_templates').select('id,name,weeks,created_at').order('created_at', { ascending: false })), q(sb.from('programs').select('id,template_id,week_order').not('template_id', 'is', null))]);
C.ptpls = (t || []).map((x) => ({ ...x, n: (w || []).filter((p) => p.template_id === x.id).length }));
} catch (e) { C.ptpls = C.ptpls || []; }
render();
}
function viewProgTemplates() {
const C = S.coach; const list = C.ptpls;
const stuOpts = C.students.map((s) => `<option value="${s.id}">${esc(s.nickname)}</option>`).join('');
return `<div class="card">
<span class="col"><h2>Programmes types</h2><span class="t-12 c-muted">Prépare un programme complet de 4, 8 ou 12 semaines, puis assigne-le à un élève : ses semaines sont créées en brouillon, numérotées « Semaine 1 / 12 », « Semaine 2 / 12 »… Tu peux encore les modifier avant de les publier.</span></span>
<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">
<label class="field grow" style="min-width:220px">Nom du programme<input class="input" id="ptpl-name" placeholder="ex. Prise de masse, Force, Remise en forme"></label>
<label class="field" style="flex:0 0 150px">Durée<select class="input" id="ptpl-weeks">${[4, 8, 12].map((n) => `<option value="${n}">${n} semaines</option>`).join('')}</select></label>
<button class="btn primary small" data-act="ptpl-create" style="height:46px">+ Créer le programme</button>
</div>
</div>
${!list ? '<div class="boot" style="min-height:120px"><div class="spinner"></div></div>' : (list.length ? list.map((t) => `<div class="card ptpl-card">
<div class="row between" style="gap:10px;flex-wrap:wrap">
<span class="col grow"><span class="t-17 t-strong">${esc(t.name)}</span><span class="t-12 c-muted">${t.weeks} semaines · ${t.n} semaine${t.n > 1 ? 's' : ''} préparée${t.n > 1 ? 's' : ''}</span></span>
<button class="btn dark small" data-act="ptpl-open" data-id="${t.id}">Modifier les semaines</button>
<button class="icon-btn" data-act="ptpl-del" data-id="${t.id}" aria-label="Supprimer le programme">✕</button>
</div>
<div class="row sched-row" style="gap:8px;flex-wrap:wrap"><span class="t-13 c-muted">Assigner à</span><select class="input" id="ptpl-stu-${t.id}" style="height:40px;width:auto">${stuOpts}</select><button class="btn green small" data-act="ptpl-assign" data-id="${t.id}">Assigner</button></div>
</div>`).join('') : '<div class="card"><p class="empty" style="margin:0">Aucun programme type pour l’instant.</p></div>')}`;
}
function viewTplEditor() {
const C = S.coach; const ed = C.ed; const t = (C.ptpls || []).find((x) => x.id === ed.tpl) || { name: '' };
const back = `<div class="row between" style="flex-wrap:wrap;gap:10px"><span class="col"><span class="kicker">Programme type · ${ed.progs ? ed.progs.length : ''} semaines</span><input class="input ed-sname" data-ptpl-name="${ed.tpl}" value="${esc(t.name)}" aria-label="Nom du programme" style="min-width:280px"></span><button class="btn dark small" data-act="ptpl-back">← Tous les programmes types</button></div>`;
if (!ed.progs || !ed.sessions) return `${back}<div class="boot" style="min-height:160px"><div class="spinner"></div></div>`;
const weeks = ed.progs.slice().sort((a, b) => a.week_order - b.week_order);
const p = ed.progs.find((x) => x.id === ed.pid); if (!p) return back;
const prev = weeks[weeks.indexOf(p) - 1];
const step = Number(C.me && C.me.load_step) || 2.5;
return `${back}
<div class="ed-top"><div class="ed-weeks">${weeks.map((w) => `<button class="ed-week ${w.id === ed.pid ? 'on' : ''}" data-act="ed-pick" data-id="${w.id}"><span class="t-14 t-strong">${esc(w.week_label)}</span><span class="t-12 c-muted">${((k) => `${k} séance${k > 1 ? 's' : ''}`)(w.id === ed.pid ? ed.sessions.length : ((ed.counts && ed.counts[w.id]) || 0))}</span></button>`).join('')}</div></div>
<div class="card ed-weekcard">
<div class="row between" style="flex-wrap:wrap;gap:10px">
<label class="field" style="flex:0 0 200px">Nom de la semaine<input class="input" data-ed="prog" data-id="${p.id}" data-f="week_label" value="${esc(p.week_label)}"></label>
<span class="col grow" style="min-width:200px"><span class="t-14 t-strong">Semaine ${p.block_week || ''} / ${cycLen(p)}</span><span class="t-12 c-muted">Modèle : aucun élève ne la voit. Elle sera copiée à l’assignation.</span></span>
<span id="ed-status" class="t-13 c-muted" role="status"></span>
${prev ? `<button class="btn dark small" data-act="ptpl-copy-prev">Copier ${esc(prev.week_label)} dans cette semaine</button>` : ''}
</div>
<label class="field">Le mot de la semaine<textarea class="textarea" rows="2" data-ed="prog" data-id="${p.id}" data-f="coach_message" placeholder="Message affiché sur l’accueil de l’élève">${esc(p.coach_message || '')}</textarea></label>
</div>
${ed.sessions.map((s, si) => viewEdSession(s, si, ed.sessions.length, 'RIR', step)).join('')}
<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn outline" data-act="ed-add-sess" style="flex:1;min-width:220px">+ Ajouter une séance vide</button>${(C.tpls || []).length ? `<select class="input" data-tpl-apply="1" style="flex:1;min-width:220px;height:52px"><option value="">+ Ajouter depuis un modèle…</option>${C.tpls.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>` : ''}</div>
<datalist id="dl-lib">${(C.lib || []).map((x) => `<option value="${esc(x.name)}"></option>`).join('')}</datalist>`;
}
async function openTplEditor(tid, pid) {
const C = S.coach; C.ed = { tpl: tid, progs: null, pid: pid || null, sessions: null }; render();
try {
const progs = await q(sb.from('programs').select('id,week_label,week_order,block_week,cycle_len,status,coach_message').eq('template_id', tid).order('week_order', { ascending: false }));
if (!C.ed || C.ed.tpl !== tid) return;
C.ed.progs = progs || [];
if (!C.ed.pid || !C.ed.progs.some((p) => p.id === C.ed.pid)) { const first = C.ed.progs.slice().sort((a, b) => a.week_order - b.week_order)[0]; C.ed.pid = first ? first.id : null; }
const ss = progs.length ? await q(sb.from('planned_sessions').select('id,program_id').in('program_id', progs.map((p) => p.id)), true).catch(() => []) : [];
C.ed.counts = {}; ss.forEach((x) => { C.ed.counts[x.program_id] = (C.ed.counts[x.program_id] || 0) + 1; });
await loadEditorWeek();
} catch (e) { /* toast */ }
render();
}
async function createCycle(n) {
const C = S.coach; const ed = C.ed; const src = ed && ed.progs.find((x) => x.id === ed.pid); if (!src) return;
const stu = C.students.find((s) => s.id === C.stu) || {};
const maxOrder = ed.progs.reduce((a, p) => Math.max(a, p.week_order || 0), 0);
const labels = []; let l = ed.progs[0] ? ed.progs[0].week_label : 'W0';
for (let i = 0; i < n; i++) { l = nextLabel(l); labels.push(l); }
if (labels.some((x) => ed.progs.some((p) => norm(p.week_label) === norm(x)))) { toast('Certaines de ces semaines existent déjà.', true); return; }
if (!confirm(`Créer un cycle de ${n} semaines pour ${stu.nickname || 'cet élève'} ?\n\n${labels[0]} à ${labels[n - 1]}, en brouillon, copies de ${src.week_label}, numérotées « Semaine 1 / ${n} » à « Semaine ${n} / ${n} ».`)) return;
toast(`Création des ${n} semaines…`);
try {
let first = null;
let from = src; for (let i = 0; i < n; i++) { const pr = await copyProgram(C.stu, from, labels[i], maxOrder + 1 + i, i + 1, n, null, true); if (!first) first = pr; from = pr; }
toast(`Cycle de ${n} semaines créé (brouillons)`); await loadEditor(first && first.id);
} catch (e) { await loadEditor(); }
}
const PTPL_ACT = {
async 'ptpl-create'() {
const C = S.coach; const name = (document.getElementById('ptpl-name').value || '').trim(); const n = parseInt(document.getElementById('ptpl-weeks').value, 10);
if (!name) { toast('Donne un nom au programme.', true); return; }
try {
const t = await q(sb.from('prog_templates').insert({ name, weeks: n }).select('id,name,weeks,created_at').single());
await q(sb.from('programs').insert(Array.from({ length: n }, (_, i) => ({ template_id: t.id, student_id: null, week_label: 'Semaine ' + (i + 1), week_order: i + 1, block_week: i + 1, cycle_len: n, status: 'draft' }))));
C.ptpls = [{ ...t, n }, ...(C.ptpls || [])]; toast(`Programme « ${name} » créé (${n} semaines)`); await openTplEditor(t.id);
} catch (e) { /* toast */ }
},
'ptpl-open'(el) { openTplEditor(el.dataset.id); },
'ptpl-back'() { S.coach.ed = null; loadProgTemplates(); render(); },
async 'ptpl-del'(el) {
const C = S.coach; const t = (C.ptpls || []).find((x) => x.id === el.dataset.id); if (!t) return;
if (!confirm(`Supprimer définitivement le programme type « ${t.name} » et toutes ses semaines ?\n\nLes semaines déjà assignées aux élèves ne sont pas touchées.`)) return;
try { await q(sb.from('prog_templates').delete().eq('id', t.id)); C.ptpls = C.ptpls.filter((x) => x !== t); toast('Programme type supprimé'); render(); } catch (e) { /* toast */ }
},
async 'ptpl-copy-prev'() {
const ed = S.coach.ed; const weeks = ed.progs.slice().sort((a, b) => a.week_order - b.week_order); const p = weeks.find((x) => x.id === ed.pid); const prev = weeks[weeks.indexOf(p) - 1]; if (!prev) return;
if (ed.sessions.length && !confirm(`Remplacer les ${ed.sessions.length} séance${ed.sessions.length > 1 ? 's' : ''} de ${p.week_label} par celles de ${prev.week_label} ?`)) return;
try {
if (ed.sessions.length) await q(sb.from('planned_sessions').delete().in('id', ed.sessions.map((s) => s.id)));
const ss = await q(sb.from('planned_sessions').select('id,name,position,warmup').eq('program_id', prev.id).order('position'));
const lines = ss.length ? await q(sb.from('planned_lines').select('*').in('session_id', ss.map((s) => s.id))) : [];
for (const s of ss) { const ns = await q(sb.from('planned_sessions').insert({ program_id: p.id, name: s.name, position: s.position, warmup: s.warmup }).select('id').single()); const sl = lines.filter((l) => l.session_id === s.id); if (sl.length) await q(sb.from('planned_lines').insert(sl.map((l) => lineCopy(l, ns.id, l.position)))); }
toast(`${prev.week_label} copiée dans ${p.week_label}`); await openTplEditor(ed.tpl, p.id);
} catch (e) { /* toast */ }
},
async 'ptpl-assign'(el) {
const C = S.coach; const t = (C.ptpls || []).find((x) => x.id === el.dataset.id); if (!t) return;
const sel = document.getElementById('ptpl-stu-' + t.id); const stu = C.students.find((s) => s.id === (sel && sel.value)); if (!stu) return;
try {
const weeks = (await q(sb.from('programs').select('id,week_label,week_order,coach_message').eq('template_id', t.id).order('week_order'))) || [];
if (!weeks.length) { toast('Ce programme n’a aucune semaine.', true); return; }
const mine = (await q(sb.from('programs').select('week_label,week_order').eq('student_id', stu.id).order('week_order', { ascending: false }))) || [];
const maxOrder = mine.reduce((a, p) => Math.max(a, p.week_order || 0), 0);
const labels = []; let l = mine[0] ? mine[0].week_label : 'W0';
for (let i = 0; i < weeks.length; i++) { do { l = nextLabel(l); } while (mine.some((p) => norm(p.week_label) === norm(l))); labels.push(l); }
if (!confirm(`Assigner « ${t.name} » à ${stu.nickname} ?\n\nÇa crée ${weeks.length} semaines en brouillon (${labels[0]} à ${labels[labels.length - 1]}), numérotées « Semaine 1 / ${t.weeks} » à « Semaine ${weeks.length} / ${t.weeks} ». ${stu.nickname} ne les verra qu’une fois publiées.`)) return;
toast(`Création des ${weeks.length} semaines pour ${stu.nickname}…`);
for (let i = 0; i < weeks.length; i++) await copyProgram(stu.id, weeks[i], labels[i], maxOrder + 1 + i, Math.min(i + 1, t.weeks), t.weeks, weeks[i].coach_message ? { coach_message: weeks[i].coach_message } : null);
toast(`« ${t.name} » assigné à ${stu.nickname} (${weeks.length} brouillons)`);
C.stu = stu.id; C.edTab = 'weeks'; C.ed = null; await loadEditor();
} catch (e) { /* toast */ }
}
};
document.addEventListener('change', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-ptpl-name]')) return;
const v = t.value.trim(); const C = S.coach; const x = (C.ptpls || []).find((y) => y.id === t.dataset.ptplName);
if (!v) { toast('Le nom ne peut pas être vide.', true); return; }
q(sb.from('prog_templates').update({ name: v }).eq('id', t.dataset.ptplName)).then(() => { if (x) x.name = v; edSaved(true); }).catch(() => edSaved(false));
});
/* ----- récap de la semaine (élève + coach) ----- */
const e1rm = (l, r) => (r <= 1 ? l : l * (1 + r / 30));
async function openWeekRecap(stuId, progId) {
S.wr = { key: progId, data: null }; render();
try {
const prog = await q(sb.from('programs').select('id,student_id,week_label,week_order,block_week,cycle_len').eq('id', progId).maybeSingle());
const prev = (await q(sb.from('programs').select('id,week_label,week_order').eq('student_id', stuId).eq('archived', false).lt('week_order', prog.week_order).order('week_order', { ascending: false }).limit(1)))[0] || null;
const pids = [prog.id].concat(prev ? [prev.id] : []);
const pss = await q(sb.from('planned_sessions').select('id,name,position,program_id').in('program_id', pids).order('position'));
const dss = pss.length ? await q(sb.from('done_sessions').select('*').in('planned_session_id', pss.map((x) => x.id))) : [];
const [sets, rems] = await Promise.all([
dss.length ? q(sb.from('done_sets').select('*').in('done_session_id', dss.map((d) => d.id))) : [],
dss.length ? q(sb.from('remarks').select('*').in('done_session_id', dss.map((d) => d.id))) : []
]);
const cur = pss.filter((x) => x.program_id === prog.id);
const lines = S.role === 'coach' && cur.length ? await q(sb.from('planned_lines').select('*').in('session_id', cur.map((x) => x.id)), true).catch(() => []) : [];
const curIds = new Set(cur.map((x) => x.id)); const days = dss.filter((d) => curIds.has(d.planned_session_id) && d.performed_at).map((d) => isoDay(new Date(d.performed_at))).sort();
let wkStart = null, bw = [];
if (days.length) { const cnt = {}; days.forEach((x) => { const t = new Date(x + 'T12:00:00'); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); const k = isoDay(t); cnt[k] = (cnt[k] || 0) + 1; }); wkStart = Object.keys(cnt).sort((p, q) => cnt[q] - cnt[p] || q.localeCompare(p))[0]; const d0 = new Date(wkStart + 'T12:00:00'); const from = new Date(d0); from.setDate(from.getDate() - 7); const to = new Date(d0); to.setDate(to.getDate() + 6);
bw = (await q(sb.from('bodyweights').select('day,weight').eq('student_id', stuId).gte('day', isoDay(from)).lte('day', isoDay(to)), true).catch(() => [])) || []; }
if (!S.wr || S.wr.key !== progId) return;
S.wr.data = { stuId, prog, prev, pss, dss, sets: sets || [], rems: rems || [], lines: lines || [], wkStart, bw };
} catch (e) { S.wr = null; toast('Impossible de charger le récap.', true); }
render();
}
function weekAgg(D, progId) {
const ps = D.pss.filter((x) => x.program_id === progId);
const ds = ps.map((x) => D.dss.find((d) => d.planned_session_id === x.id)).filter(Boolean);
const ids = new Set(ds.map((d) => d.id)); const sets = D.sets.filter((x) => ids.has(x.done_session_id) && x.reps > 0);
const ok = sets.filter((x) => !x.failed && num(x.load_kg) > 0 && x.reps <= 40);
const ton = ok.reduce((a, x) => a + num(x.load_kg) * x.reps, 0);
const best = {}; ok.forEach((x) => { const k = norm(x.exercise || ''); const v = e1rm(num(x.load_kg), x.reps); if (!best[k] || v > best[k].v || (v === best[k].v && num(x.load_kg) > best[k].load)) best[k] = { v, load: num(x.load_kg), reps: x.reps, name: (x.exercise || '').trim() }; });
const avg = (f) => { const v = ds.map((d) => d[f]).filter((y) => y); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
return { ps, ds, sets, ton, best, dur: ds.reduce((a, d) => a + (d.duration_s || 0), 0), form: avg('readiness'), diff: avg('difficulty') };
}
function wrBw(D) {
if (!D.wkStart) return null; const w = bwWeekAvg(D.bw, D.wkStart); if (!w) return null;
const p = new Date(D.wkStart + 'T12:00:00'); p.setDate(p.getDate() - 7); const pw = bwWeekAvg(D.bw, isoDay(p));
return { avg: w.avg, n: w.n, d: pw ? Math.round((w.avg - pw.avg) * 10) / 10 : null };
}
function viewWeekRecap() {
const D = S.wr.data; const isCoach = S.role === 'coach';
const shell = (inner) => `<div class="form-ask sd-wrap" role="dialog" aria-modal="true" aria-label="Récap de la semaine" data-act="wr-close-bg"><div class="form-card sd-card wr-card">${inner}</div></div>`;
if (!D) return shell('<div class="boot" style="min-height:160px"><div class="spinner"></div></div>');
const W = weekAgg(D, D.prog.id); const P = D.prev ? weekAgg(D, D.prev.id) : null;
const stu = isCoach ? (S.coach.students.find((x) => x.id === D.stuId) || {}) : S.me;
const pct = (a, b) => (b ? Math.round((a - b) / b * 100) : null);
const delta = (v, unit = '') => (v == null || v === 0 ? '' : `<em class="${v > 0 ? 'up' : (v < 0 ? 'down' : '')}">${v > 0 ? '+' : ''}${typeof v === 'number' && !Number.isInteger(v) ? fmt(v, 1) : v}${unit}</em>`);
const stat = (l, v, d) => `<div><span>${l}</span><strong>${v}</strong>${d ? `<small>${d}</small>` : ''}</div>`;
const tp = P ? pct(W.ton, P.ton) : null;
const ex = Object.entries(W.best).map(([k, b]) => { const pb = P && P.best[k]; return { k, b, pb, d: pb ? b.v - pb.v : null }; });
const ups = ex.filter((x) => x.d != null && x.d > 0.4).sort((a, b) => b.d - a.d);
const downs = ex.filter((x) => x.d != null && x.d < -0.4).sort((a, b) => a.d - b.d);
const setStr = (b) => `${fmt(b.load)} kg × ${b.reps}`;
const row = (x, cls) => `<div class="wr-prog ${cls}"><span class="col grow"><span class="t-14 t-strong">${esc(x.b.name)}</span><span class="t-12 c-muted">${setStr(x.pb)} → <strong>${setStr(x.b)}</strong></span></span><span class="wr-d ${cls}">${x.d > 0 ? '↑ +' : '↓ '}${fmt(x.d, 1)} kg</span></div>`;
const sessHtml = W.ps.map((p) => {
const d = D.dss.find((y) => y.planned_session_id === p.id);
if (!d) return `<div class="sd-line"><div class="row between"><span class="t-14 t-strong">${esc(p.name)}</span><span class="tag todo">Pas faite</span></div></div>`;
const ss = D.sets.filter((x) => x.done_session_id === d.id && x.reps > 0);
const ok = ss.filter((x) => !x.failed && num(x.load_kg) > 0);
const ton = ok.reduce((a, x) => a + num(x.load_kg) * x.reps, 0);
const byEx = {}; ss.forEach((x) => { const k = norm(x.exercise || ''); (byEx[k] = byEx[k] || []).push(x); });
const rems = D.rems.filter((r) => r.done_session_id === d.id);
return `<${isCoach ? `button class="sd-line tap wr-sess" data-act="sd-open" data-ds="${d.id}"` : 'div class="sd-line"'}>
<div class="row between" style="gap:8px"><span class="col grow"><span class="t-14 t-strong">${esc(p.name)}</span><span class="t-12 c-muted">${dtFr(d.performed_at)}${d.duration_s ? ' · ' + Math.round(d.duration_s / 60) + ' min' : ''} · ${fmt(Math.round(ton), 0)} kg${d.readiness ? ' · forme ' + d.readiness + '/10' : ''}${d.difficulty ? ' · difficulté ' + d.difficulty + '/10' : ''}</span></span>${isCoach ? '<span class="c-lilac t-12" style="white-space:nowrap">Détail ›</span>' : ''}</div>
<div class="wr-ex">${Object.values(byEx).map((xs) => { const k = norm(xs[0].exercise || ''); const okx = xs.filter((x) => !x.failed && num(x.load_kg) > 0); const b = okx.sort((a, c) => e1rm(num(c.load_kg), c.reps) - e1rm(num(a.load_kg), a.reps))[0]; const pb = P && P.best[k]; const dd = b && pb ? e1rm(num(b.load_kg), b.reps) - pb.v : null; return `<span class="wr-chip"><span>${esc((xs[0].exercise || 'Exercice').trim())}</span><strong>${b ? setStr({ load: num(b.load_kg), reps: b.reps }) : '—'}</strong><small>${xs.length} série${xs.length > 1 ? 's' : ''}${dd != null && Math.abs(dd) > 0.4 ? ` · <em class="${dd > 0 ? 'up' : 'down'}">${dd > 0 ? '↑' : '↓'}</em>` : ''}</small></span>`; }).join('')}</div>
${rems.map((r) => `<div class="sd-rem ${r.is_pain ? 'pain' : ''}">${r.is_pain ? '⚠️ Douleur' : '💬'}${r.exercise ? ' (' + esc(r.exercise) + ')' : ''} : ${esc(r.body)}</div>`).join('')}
${d.final_note ? `<div class="sd-rem">📝 ${esc(d.final_note)}</div>` : ''}
</${isCoach ? 'button' : 'div'}>`;
}).join('');
return shell(`<div class="row between" style="gap:10px;align-items:flex-start"><span class="col"><span class="kicker">${isCoach ? esc(stu.nickname || '') + ' · ' : ''}Récap de la semaine</span><h2>${esc(D.prog.week_label)}${D.prog.block_week ? ` · Semaine ${D.prog.block_week} / ${cycLen(D.prog)}` : ''}</h2>${P ? `<span class="t-12 c-muted">Comparé à ${esc(D.prev.week_label)}</span>` : ''}</span><span class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end">${isCoach ? '<button class="btn primary small" data-act="wr-pdf">⬇ Enregistrer en PDF</button><button class="btn dark small" data-act="wr-xls">⬇ Excel</button>' : ''}<button class="icon-btn" data-act="wr-close" aria-label="Fermer">✕</button></span></div>
<div class="sd-stats">
${stat('Séances', `${W.ds.length} / ${W.ps.length}`)}
${stat('Tonnage', fmt(Math.round(W.ton), 0) + ' kg', tp != null ? delta(tp, ' %') : '')}
${stat('Séries', W.sets.length, P ? delta(W.sets.length - P.sets.length) : '')}
${stat('Durée', W.dur ? `${Math.floor(W.dur / 3600) ? Math.floor(W.dur / 3600) + ' h ' : ''}${pad2(Math.round((W.dur % 3600) / 60))} min` : '—')}
${W.form != null ? stat('Forme moy.', fmt(W.form, 1) + '/10', P && P.form != null ? delta(Math.round((W.form - P.form) * 10) / 10) : '') : ''}
${W.diff != null ? stat('Difficulté moy.', fmt(W.diff, 1) + '/10', P && P.diff != null ? delta(Math.round((W.diff - P.diff) * 10) / 10) : '') : ''}
${(() => { const b = wrBw(D); return b ? stat('Poids moy.', fmt(b.avg, 1) + ' kg', b.d ? `<em>${b.d > 0 ? '+' : ''}${fmt(b.d, 1)} kg</em>` : `<span class="c-muted">${b.n} pesée${b.n > 1 ? 's' : ''}</span>`) : ''; })()}
</div>
${anaWeek(D, W)}
${ups.length ? `<div class="sd-line"><span class="t-14 t-strong">📈 Progressions (${ups.length})</span>${ups.slice(0, 8).map((x) => row(x, 'up')).join('')}<span class="t-12 c-muted">Écart de 1RM estimé sur la meilleure série, par rapport à ${esc(D.prev.week_label)}.</span></div>` : (P ? '<div class="sd-line"><span class="t-14 t-strong">📈 Progressions</span><span class="t-13 c-muted">Pas de hausse sur la meilleure série cette semaine.</span></div>' : '')}
${downs.length ? `<div class="sd-line"><span class="t-14 t-strong">📉 En baisse (${downs.length})</span>${downs.slice(0, 6).map((x) => row(x, 'down')).join('')}</div>` : ''}
<div class="sd-body"><span class="t-14 t-strong" style="margin-top:4px">Les séances</span>${sessHtml}</div>`);
}
function weekRecapDoc() {
const D = S.wr.data; const W = weekAgg(D, D.prog.id); const P = D.prev ? weekAgg(D, D.prev.id) : null;
const stu = S.coach.students.find((x) => x.id === D.stuId) || {}; const eff = stu.effort_scale === 'RPE' ? 'RPE' : 'RIR';
const e = (x) => esc(x == null ? '' : String(x));
const sd = (d) => (d >= 0 ? '+' : '') + fmt(d, 1);
const ex = Object.entries(W.best).map(([k, b]) => ({ b, pb: P && P.best[k] })).filter((x) => x.pb);
const setTxt = (x) => `<span class="${x.failed ? 'fail' : ''}">${x.load_kg != null ? fmt(num(x.load_kg)) : '—'}×${e(x.reps)}${x.effort != null && x.effort !== '' ? '<sup>@' + e(x.effort) + '</sup>' : ''}${x.failed ? ' ✗' : ''}</span>`;
const sessions = W.ps.map((p) => {
const d = D.dss.find((y) => y.planned_session_id === p.id);
if (!d) return `<div class="ses"><h3>${e(p.name)} <span class="muted">— pas faite</span></h3></div>`;
const lines = (D.lines || []).filter((l) => l.session_id === p.id).sort((a, b) => a.position - b.position);
const sets = D.sets.filter((x) => x.done_session_id === d.id && x.reps > 0); const used = new Set();
const rows = lines.map((l) => { const ls = sets.filter((x) => x.planned_line_id === l.id).sort((a, b) => (a.set_number || 0) - (b.set_number || 0)); ls.forEach((x) => used.add(x.id));
const plan = [l.sets ? l.sets + '×' + (l.reps || '?') : (l.reps || ''), l.effort_target ? eff + ' ' + l.effort_target : '', l.imposed_load ? l.imposed_load + (/kg|%/i.test(l.imposed_load) ? '' : ' kg') : ''].filter(Boolean).join(' · ');
return `<tr><td class="exn">${e(l.exercise)}${l.set_type ? ' <i>' + e(l.set_type) + '</i>' : ''}</td><td class="muted">${e(plan)}</td><td>${ls.length ? ls.map(setTxt).join(' · ') : '<span class="muted">—</span>'}</td></tr>`; }).join('');
const extra = sets.filter((x) => !used.has(x.id)); const exG = {}; extra.forEach((x) => { (exG[x.exercise || ''] = exG[x.exercise || ''] || []).push(x); });
const exRows = Object.entries(exG).map(([n, xs]) => `<tr><td class="exn">${e(n)}</td><td class="muted">hors prog.</td><td>${xs.map(setTxt).join(' · ')}</td></tr>`).join('');
const ton = sets.filter((x) => !x.failed && num(x.load_kg) > 0).reduce((a, x) => a + num(x.load_kg) * x.reps, 0);
const rems = D.rems.filter((r) => r.done_session_id === d.id);
return `<div class="ses"><h3>${e(p.name)}</h3><p class="muted meta">${e(dtFr(d.performed_at))}${d.duration_s ? ' · ' + Math.round(d.duration_s / 60) + ' min' : ''} · ${fmt(Math.round(ton), 0)} kg${d.readiness ? ' · forme ' + d.readiness + '/10' : ''}${d.difficulty ? ' · diff. ' + d.difficulty + '/10' : ''}</p>
<table><thead><tr><th>Exercice</th><th>Prévu</th><th>Réalisé (kg × reps)</th></tr></thead><tbody>${rows}${exRows}</tbody></table>
${rems.map((r) => `<p class="note ${r.is_pain ? 'pain' : ''}">${r.is_pain ? '⚠️' : '💬'}${r.exercise ? ' ' + e(r.exercise) + ' :' : ''} ${e(r.body)}</p>`).join('')}${d.final_note ? `<p class="note">📝 ${e(d.final_note)}</p>` : ''}</div>`;
}).join('');
const st = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;
return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Récap ${e(stu.nickname)} ${e(D.prog.week_label)}</title><style>
@page{size:A4 portrait;margin:8mm}html,body{margin:0}body{font-family:Inter,Arial,sans-serif;color:#1d1838;font-size:9pt;width:194mm}
#pg{width:194mm}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #7A68C8;padding-bottom:4px;margin-bottom:6px}.hl{display:flex;align-items:center;gap:8px}.hl svg{flex:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}.hr{display:flex;flex-direction:column;align-items:flex-end;gap:2px}.wky{font-weight:800;font-size:11pt;color:#3A1C7A}header small{color:#7A68C8;font-weight:700;letter-spacing:2px;font-size:7pt}
h1{margin:1px 0 0;font-size:15pt}h2{font-size:10pt;margin:7px 0 3px;color:#3A1C7A}h3{font-size:10pt;margin:0}
.muted{color:#6b6585}.stats{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px}.stats div{border:1px solid #ddd6f5;border-radius:6px;padding:3px 6px}.stats span{display:block;font-size:7pt;color:#6b6585}.stats b{font-size:10pt}
table{width:100%;border-collapse:collapse;font-size:8pt}th{text-align:left;background:#efeafd;padding:2px 4px;font-size:7.5pt}td{padding:2px 4px;border-bottom:1px solid #eee;vertical-align:top}
.evo{columns:2;column-gap:10px}.evo div{break-inside:avoid;display:flex;justify-content:space-between;gap:6px;border-bottom:1px solid #eee;padding:1.5px 0;font-size:8pt}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}.ses{border:1px solid #ddd6f5;border-radius:6px;padding:5px 6px;break-inside:avoid}.meta{margin:0 0 3px;font-size:7.5pt}
.exn{font-weight:600;width:30%}.exn i{font-weight:400;color:#6b6585}.fail{color:#b3261e}sup{font-size:6pt;color:#6b6585}
.up{color:#1b7f4b;font-weight:700}.down{color:#b3261e;font-weight:700}.pain{color:#b3261e}.note{margin:2px 0 0;font-size:7.5pt}
</style></head><body><div id="pg">
<header><div class="hl">${LOGO('lgpdf').replace('width="36" height="36"', 'width="44" height="44"')}<div><small>LUCAS AMARDEIL COACHING</small><h1>${e(stu.nickname)} · ${e(D.prog.week_label)}${D.prog.block_week ? ` · Semaine ${D.prog.block_week} / ${cycLen(D.prog)}` : ''}</h1></div></div><div class="hr">${wkYearLabel(D)}<span class="muted">Récap de la semaine${P ? ' · vs ' + e(D.prev.week_label) : ''} · édité le ${e(new Date().toLocaleDateString('fr-FR'))}</span></div></header>
<div class="stats">${st('Séances', W.ds.length + ' / ' + W.ps.length)}${st('Tonnage', fmt(Math.round(W.ton), 0) + ' kg' + (P && P.ton ? ` <span class="${W.ton >= P.ton ? 'up' : 'down'}">${sd((W.ton - P.ton) / P.ton * 100)} %</span>` : ''))}${st('Séries', W.sets.length + (P ? ` (${sd(W.sets.length - P.sets.length)})` : ''))}${st('Durée', Math.round(W.dur / 60) + ' min')}${st('Forme moy.', W.form != null ? fmt(W.form, 1) + '/10' : '—')}${st('Difficulté moy.', W.diff != null ? fmt(W.diff, 1) + '/10' : '—')}${(() => { const b = wrBw(D); return b ? st('Poids moy.', fmt(b.avg, 1) + ' kg' + (b.d ? ` <span class="muted">(${sd(b.d)})</span>` : '')) : ''; })()}</div>
${ex.length ? `<h2>Évolution par exercice (meilleure série, 1RM estimé)</h2><div class="evo">${ex.sort((a, b) => (b.b.v - b.pb.v) - (a.b.v - a.pb.v)).map((x) => { const d = x.b.v - x.pb.v; return `<div><span><b>${e(x.b.name)}</b> <span class="muted">${fmt(x.pb.load)}×${x.pb.reps} → </span>${fmt(x.b.load)}×${x.b.reps}</span><span class="${d > 0.4 ? 'up' : (d < -0.4 ? 'down' : 'muted')}">${Math.abs(d) <= 0.4 ? '=' : sd(d) + ' kg'}</span></div>`; }).join('')}</div>` : ''}
<h2>Séances</h2><div class="grid">${sessions}</div>
</div></body></html>`;
}
function isoWeek(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return { w: Math.ceil(((t - y0) / 864e5 + 1) / 7), y: t.getUTCFullYear() }; }
function wkYearLabel(D) {
let mon = D.wkStart ? new Date(D.wkStart + 'T12:00:00') : null;
if (!mon) { const p = (D.dss || []).map((x) => x.performed_at).filter(Boolean).sort()[0]; const b = p ? new Date(p) : new Date(); mon = new Date(b); mon.setDate(b.getDate() - ((b.getDay() + 6) % 7)); }
const sun = new Date(mon); sun.setDate(mon.getDate() + 6); const k = isoWeek(mon);
const f = (d, o) => d.toLocaleDateString('fr-FR', o);
return `<span class="wky">Semaine ${k.w} · ${k.y}</span><span class="muted">du ${f(mon, { day: 'numeric', month: mon.getMonth() === sun.getMonth() ? undefined : 'short' })} au ${f(sun, { day: 'numeric', month: 'short', year: 'numeric' })}</span>`;
}
const WR_ACT = {
'wr-pdf'() {
if (!S.wr || !S.wr.data) return;
const html = weekRecapDoc(); const f = document.createElement('iframe');
f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
f.style.width = '210mm'; f.style.height = '297mm'; f.style.visibility = 'hidden';
f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
setTimeout(() => { try { const dc = f.contentDocument; const pg = dc.getElementById('pg'); const maxH = 281 * 96 / 25.4; const hgt = pg.scrollHeight; if (hgt > maxH) { const k = Math.floor(maxH / hgt * 0.97 * 1000) / 1000; pg.style.zoom = k; } f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Impression impossible sur cet appareil.', true); } setTimeout(() => f.remove(), 60000); }, 400);
toast('Choisis « Enregistrer au format PDF » dans la fenêtre d’impression');
},
async 'wr-xls'(el) {
const D = S.wr && S.wr.data; if (!D) return; const stu = S.coach.students.find((x) => x.id === D.stuId) || {};
el.disabled = true;
try { const txt = await buildExport(D.stuId, [D.prog]); downloadText(`${norm(stu.nickname || 'eleve').replace(/[^a-z0-9]+/g, '-')}_recap_${norm(D.prog.week_label).replace(/[^a-z0-9]+/g, '-')}.csv`, txt); toast('Fichier Excel téléchargé'); } catch (e) { toast('Export impossible, réessaie.', true); }
el.disabled = false;
},
'wr-open'(el) { if (S.role === 'coach') openWeekRecap(el.dataset.stu, el.dataset.prog); else if (S.cur) openWeekRecap(S.me.id, S.cur.id); },
'wr-close'() { S.wr = null; render(); },
'wr-close-bg'(el, ev) { if (ev && ev.target !== el) return; S.wr = null; render(); }
};
/* ----- détail d'une séance (coach) ----- */
async function openSessDetail({ ds, ps }) {
const C = S.coach; const key = ds || ps; C.sd = { key, data: null }; render();
try {
let done = null;
if (ds) done = await q(sb.from('done_sessions').select('*').eq('id', ds).maybeSingle());
else done = (await q(sb.from('done_sessions').select('*').eq('planned_session_id', ps).order('performed_at', { ascending: false }).limit(1)))[0] || null;
const psId = ps || (done && done.planned_session_id);
const sess = psId ? await q(sb.from('planned_sessions').select('id,name,program_id,warmup').eq('id', psId).maybeSingle()) : null;
const [prog, lines, sets, rems] = await Promise.all([
sess ? q(sb.from('programs').select('id,student_id,week_label,block_week,cycle_len').eq('id', sess.program_id).maybeSingle()) : null,
psId ? q(sb.from('planned_lines').select('*').eq('session_id', psId).order('position')) : [],
done ? q(sb.from('done_sets').select('*').eq('done_session_id', done.id).order('set_number')) : [],
done ? q(sb.from('remarks').select('*').eq('done_session_id', done.id).order('created_at')) : []
]);
if (!C.sd || C.sd.key !== key) return;
C.sd.data = { done, sess, prog, lines: lines || [], sets: sets || [], rems: rems || [] };
} catch (e) { C.sd = null; toast('Impossible de charger la séance.', true); }
render();
}
function viewSessDetail() {
const C = S.coach; const D = C.sd.data;
const shell = (inner) => `<div class="form-ask sd-wrap" role="dialog" aria-modal="true" aria-label="Détail de la séance" data-act="sd-close-bg"><div class="form-card sd-card">${inner}</div></div>`;
if (!D) return shell('<div class="boot" style="min-height:160px"><div class="spinner"></div></div>');
const { done, sess, prog, lines, sets, rems } = D;
const stu = C.students.find((x) => x.id === ((done && done.student_id) || (prog && prog.student_id))) || {};
const setTxt = (x) => `${x.load_kg != null ? fmt(num(x.load_kg)) + ' kg' : '— kg'} × ${x.reps == null ? '?' : x.reps}${x.effort != null && x.effort !== '' ? ' @' + esc(String(x.effort)) : ''}`;
const chip = (x) => `<span class="sd-set ${x.failed ? 'fail' : ''}">${x.label ? `<em>${esc(x.label)}</em> ` : ''}${setTxt(x)}${x.failed ? ' · échec' : ''}</span>`;
const used = new Set();
const lineHtml = lines.map((l) => {
const ls = sets.filter((x) => x.planned_line_id === l.id).sort((a, b) => (a.set_number || 0) - (b.set_number || 0)); ls.forEach((x) => used.add(x.id));
const ton = ls.reduce((a, x) => a + (x.failed ? 0 : (num(x.load_kg) || 0) * (x.reps || 0)), 0);
const plan = [l.sets ? l.sets + ' × ' + (l.reps || '?') : (l.reps ? l.reps + ' reps' : ''), l.effort_target ? (S.coach.students.find((x) => x.id === stu.id) || {}).effort_scale === 'RPE' ? 'RPE ' + l.effort_target : 'RIR ' + l.effort_target : '', l.imposed_load ? l.imposed_load + (/kg|%/i.test(l.imposed_load) ? '' : ' kg') : '', l.tempo ? 'tempo ' + l.tempo : '', l.rest ? 'repos ' + l.rest : ''].filter(Boolean).join(' · ');
const lr = rems.filter((r) => r.exercise && !used.has('r' + r.id) && norm(r.exercise) === norm(l.exercise));
lr.forEach((r) => used.add('r' + r.id));
return `<div class="sd-line"><div class="row between" style="gap:8px"><span class="col grow"><span class="t-14 t-strong">${esc(l.exercise || 'Exercice')}${l.set_type ? ` <span class="c-lilac t-12">· ${esc(l.set_type)}</span>` : ''}</span><span class="t-12 c-muted">Prévu : ${esc(plan || '—')}</span></span>${ton ? `<span class="t-12 c-muted" style="white-space:nowrap">${fmt(Math.round(ton), 0)} kg</span>` : ''}</div>
<div class="sd-sets">${ls.length ? ls.map(chip).join('') : '<span class="t-12 c-muted">Pas noté</span>'}</div>
${lr.map((r) => `<div class="sd-rem ${r.is_pain ? 'pain' : ''}">${r.is_pain ? '⚠️ Douleur : ' : '💬 '}${esc(r.body)}</div>`).join('')}</div>`;
}).join('');
const extra = sets.filter((x) => !used.has(x.id));
const extraHtml = extra.length ? `<div class="sd-line"><span class="t-14 t-strong">Autres séries notées</span>${[...new Set(extra.map((x) => x.exercise || ''))].map((ex) => `<div class="t-12 c-muted" style="margin-top:4px">${esc(ex || 'Exercice')}</div><div class="sd-sets">${extra.filter((x) => (x.exercise || '') === ex).map(chip).join('')}</div>`).join('')}</div>` : '';
const otherRems = rems.filter((r) => !used.has('r' + r.id));
const stat = (l, v) => v ? `<div><span>${l}</span><strong>${v}</strong></div>` : '';
const doneN = sets.filter((x) => x.reps > 0).length; const planN = lines.reduce((a, l) => a + (Number(l.sets) || 0), 0);
return shell(`<div class="row between" style="gap:10px;align-items:flex-start"><span class="col"><span class="kicker">${esc(stu.nickname || '')}${prog ? ' · ' + esc(prog.week_label) + (prog.block_week ? ` · Semaine ${prog.block_week} / ${cycLen(prog)}` : '') : ''}</span><h2>${esc((sess && sess.name) || 'Séance')}</h2><span class="t-13 c-muted">${done ? 'Faite le ' + dtFr(done.performed_at) : 'Pas encore faite'}</span></span><button class="icon-btn" data-act="sd-close" aria-label="Fermer">✕</button></div>
${done ? `<div class="sd-stats">${stat('Durée', done.duration_s ? clock(done.duration_s) : 'en cours')}${stat('Tonnage', fmt(Math.round(num(done.tonnage_kg) || sets.reduce((a, x) => a + (x.failed ? 0 : (num(x.load_kg) || 0) * (x.reps || 0)), 0)), 0) + ' kg')}${stat('Séries', doneN + (planN >= doneN && planN ? ' / ' + planN : ''))}${stat('Forme', done.readiness ? done.readiness + ' / 10' : '')}${stat('Difficulté', done.difficulty ? done.difficulty + ' / 10' : '')}</div>` : ''}
<div class="sd-body">${lineHtml || '<p class="empty">Aucun exercice prévu.</p>'}${extraHtml}
${otherRems.length ? `<div class="sd-line"><span class="t-14 t-strong">Remarques</span>${otherRems.map((r) => `<div class="sd-rem ${r.is_pain ? 'pain' : ''}">${r.is_pain ? '⚠️ Douleur' : '💬'}${r.exercise ? ' (' + esc(r.exercise) + ')' : ''} : ${esc(r.body)}</div>`).join('')}</div>` : ''}
${done && done.final_note ? `<div class="sd-line"><span class="t-14 t-strong">Mot de fin de séance</span><p class="t-14 c-soft" style="margin:4px 0 0">${esc(done.final_note)}</p></div>` : ''}</div>`);
}
const SD_ACT = {
'sd-open'(el) { openSessDetail({ ds: el.dataset.ds || null, ps: el.dataset.ps || null }); },
'sd-close'() { S.coach.sd = null; render(); },
'sd-close-bg'(el, ev) { if (ev && ev.target !== el) return; S.coach.sd = null; render(); }
};
/* ----- suivi présentiel (clients, packs, séances) ----- */
async function loadIp() {
const C = S.coach;
try {
const [cl, pk, se] = await Promise.all([
q(sb.from('ip_clients').select('*').eq('archived', false).order('name')),
q(sb.from('ip_packs').select('*').order('created_at')),
q(sb.from('ip_sessions').select('*').order('session_date'))
]);
C.ip = { clients: cl || [], packs: pk || [], sessions: se || [] };
sb.rpc('coach_ip_auth').then(({ data }) => { C.ipAuth = {}; (data || []).forEach((r) => { C.ipAuth[r.client_id] = r; }); render(); }).catch(() => {});
} catch (e) { C.ip = C.ip || { clients: [], packs: [], sessions: [] }; }
render();
}
function ipState(cid, I) {
I = I || S.coach.ip; const packs = I.packs.filter((p) => p.client_id === cid);
const sess = I.sessions.filter((x) => x.client_id === cid);
const done = sess.filter((x) => x.status === 'done');
const num = {}; packs.forEach((p) => { done.filter((x) => x.pack_id === p.id).sort((a, b) => String(a.session_date).localeCompare(String(b.session_date)) || String(a.created_at).localeCompare(String(b.created_at))).forEach((x, i) => { num[x.id] = { n: i + 1, of: p.sessions_total }; }); });
const pack = packs[packs.length - 1] || null;
const used = pack ? done.filter((x) => x.pack_id === pack.id).length : 0;
const last = done.slice().sort((a, b) => String(b.session_date).localeCompare(String(a.session_date)))[0] || null;
const next = sess.filter((x) => x.status === 'planned' && x.session_date >= isoDay(new Date())).sort((a, b) => String(a.session_date).localeCompare(String(b.session_date)))[0] || null;
return { packs, sess, done, pack, used, left: pack ? Math.max(0, pack.sessions_total - used) : 0, num, last, next };
}
const ipTime = (t) => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return `${h} h${m ? ' ' + pad2(m) : ''}`; };
const ipDay = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const ipPerSess = (c) => !!c && c.billing === 'session';
const ipEmployer = (c) => !!c && c.billing === 'keepcool';
const KC_LOGO = 'https://www.keepcool-corporate.fr/wp-content/uploads/2022/11/keepcool-logo-blanc-retina.png';
const ipEmpBar = (st) => `<div class="ip-pack"><div class="row between" style="gap:8px;flex-wrap:wrap;align-items:center"><span class="t-14"><strong class="ip-big">${st.done.length}</strong> séance${st.done.length > 1 ? 's' : ''} faite${st.done.length > 1 ? 's' : ''}</span><span class="row" style="gap:8px;align-items:center;background:rgba(0,0,0,.35);border-radius:999px;padding:5px 12px"><img src="${KC_LOGO}" alt="KeepCool" style="height:16px;width:auto;display:block" referrerpolicy="no-referrer" onerror="this.outerHTML='<strong style=&quot;color:#fff;font-size:13px&quot;>KeepCool</strong>'"></span></div></div>`;
const ipPrice = (c, x) => { const v = x && x.price != null ? Number(x.price) : (c && c.session_price != null ? Number(c.session_price) : 0); return isFinite(v) ? v : 0; };
function ipPayBar(c, st) {
const due = st.done.filter((x) => !x.paid); const amt = due.reduce((a, x) => a + ipPrice(c, x), 0);
const paidN = st.done.length - due.length;
return `<div class="ip-pack"><div class="row between" style="gap:8px;flex-wrap:wrap"><span class="t-14">${due.length ? `<strong class="ip-big">${due.length}</strong> séance${due.length > 1 ? 's' : ''} à régler · <strong>${fmt(amt)} €</strong>` : '<strong>Tout est réglé ✓</strong>'}</span><span class="tag ${due.length ? 'todo' : 'done'}">À la séance · ${fmt(ipPrice(c, null))} €</span></div><span class="t-12 c-muted">${paidN} séance${paidN > 1 ? 's' : ''} payée${paidN > 1 ? 's' : ''} au total</span></div>`;
}
function ipPackBar(st) {
if (!st.pack) return '<span class="t-13 c-muted">Pas de pack en cours</span>';
const p = st.pack; const pct = Math.min(100, Math.round(st.used / p.sessions_total * 100));
return `<div class="ip-pack"><div class="row between" style="gap:8px"><span class="t-14"><strong class="ip-big">${st.used}</strong> / ${p.sessions_total} séances</span><span class="row" style="gap:6px">${st.left ? `<span class="tag run">Reste ${st.left}</span>` : '<span class="tag pain">Pack terminé</span>'}<span class="tag ${p.paid ? 'done' : 'todo'}">${p.paid ? 'Payé' : 'À régler'}</span></span></div><div class="ip-bar"><i style="width:${pct}%"></i></div></div>`;
}
function viewPresentiel() {
const C = S.coach; const I = C.ip;
const head = '<div class="head"><span class="kicker">Espace coach</span><h1>Présentiel</h1></div>';
if (!I) return `<div class="screen">${head}<div class="boot" style="min-height:160px"><div class="spinner"></div></div></div>`;
const cl = C.ipSel && I.clients.find((x) => x.id === C.ipSel);
if (cl) return `<div class="screen">${head}${viewIpClient(cl)}</div>`;
return `<div class="screen">${head}
<div class="card"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="field grow" style="min-width:200px">Nouveau client<input class="input" id="ip-new-name" placeholder="Prénom du client"></label><button class="btn primary small" data-act="ip-new-client" style="height:46px">+ Créer la fiche</button></div></div>
${I.clients.length ? `<div class="ip-grid">${I.clients.map((c) => { const st = ipState(c.id); return `<button class="card tap ip-client" data-act="ip-open" data-id="${c.id}"><span class="row between"><span class="t-17 t-strong">${esc(c.name)}</span><span class="c-muted" aria-hidden="true">›</span></span>${ipEmployer(c) ? ipEmpBar(st) : ipPerSess(c) ? ipPayBar(c, st) : ipPackBar(st)}<span class="t-12 c-muted">${st.last ? 'Dernière séance : ' + ipDay(st.last.session_date) : 'Aucune séance pour l’instant'}${st.next ? ' · Prochaine : ' + ipDay(st.next.session_date) : ''}</span></button>`; }).join('')}</div>` : '<div class="card"><p class="empty" style="margin:0">Aucun client en présentiel.</p></div>'}
</div>`;
}
function viewIpClient(c) {
const st = ipState(c.id);
const list = st.sess.slice().sort((a, b) => String(b.session_date).localeCompare(String(a.session_date)) || String(b.created_at).localeCompare(String(a.created_at)));
const cnt = (x) => { const L = Array.isArray(x.lines) ? x.lines.filter((l) => l && l.name) : []; const ex = x.exercises_count != null ? x.exercises_count : (L.length || null); const se = x.sets_count != null ? x.sets_count : (L.length ? L.reduce((a, l) => a + (Number(l.sets) || 0), 0) : null); return [ex != null ? `${ex} exercice${ex > 1 ? 's' : ''}` : '', se != null ? `${se} série${se > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '); };
return `<div class="row between" style="gap:10px;flex-wrap:wrap"><button class="btn dark small" data-act="ip-back">← Tous les clients</button><span class="row" style="gap:8px"><button class="btn primary small" data-act="ip-sess-new" data-status="done">+ Ajouter une séance faite</button><button class="btn dark small" data-act="ip-sess-new" data-status="planned">+ Planifier une séance</button></span></div>
<div class="card">
<div class="row between" style="gap:10px;flex-wrap:wrap"><input class="input ed-sname" data-ip-client="${c.id}" data-f="name" value="${esc(c.name)}" aria-label="Nom du client" style="max-width:320px"><span id="ed-status" class="t-13 c-muted" role="status"></span><button class="icon-btn" data-act="ip-del-client" data-id="${c.id}" aria-label="Supprimer la fiche">✕</button></div>
<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="field" style="flex:0 0 200px">Paiement<select class="input" data-ip-bill="${c.id}"><option value="pack" ${ipPerSess(c) || ipEmployer(c) ? '' : 'selected'}>Pack de séances</option><option value="session" ${ipPerSess(c) ? 'selected' : ''}>À la séance</option><option value="keepcool" ${ipEmployer(c) ? 'selected' : ''}>Réglé via KeepCool</option></select></label>${ipPerSess(c) ? `<label class="field" style="flex:0 0 170px">Prix par séance (€)<input class="input" data-ip-price="${c.id}" inputmode="decimal" value="${c.session_price != null ? fmt(Number(c.session_price)) : ''}" placeholder="30"></label>${st.done.some((x) => !x.paid) ? `<button class="btn green small" data-act="ip-pay-all" data-id="${c.id}" style="height:46px">Tout marquer payé</button>` : ''}` : ''}</div>
${ipEmployer(c) ? ipEmpBar(st) : ipPerSess(c) ? ipPayBar(c, st) : `${ipPackBar(st)}
<details class="ip-newpack"><summary class="t-13 c-lilac">${st.pack ? 'Nouveau pack (renouvellement)' : '+ Ajouter un pack de séances'}</summary>
<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:8px"><label class="field" style="flex:0 0 140px">Nombre de séances<input class="input" id="ip-pack-n" type="number" min="1" value="${st.pack ? st.pack.sessions_total : 10}"></label><label class="field" style="flex:0 0 120px">Prix (€)<input class="input" id="ip-pack-price" inputmode="decimal" placeholder="facultatif"></label><label class="row" style="gap:6px;height:46px"><input type="checkbox" id="ip-pack-paid"> Déjà payé</label><button class="btn primary small" data-act="ip-pack-new" data-id="${c.id}" style="height:46px">Créer le pack</button></div>
</details>
${st.pack && !st.pack.paid ? `<button class="btn green small" data-act="ip-pack-paid" data-id="${st.pack.id}" style="align-self:flex-start">Marquer le pack comme payé</button>` : ''}
${st.pack && !st.done.some((x) => x.pack_id === st.pack.id) ? `<button class="link-btn ${S.coach.packDel === st.pack.id ? 'c-red' : 'c-muted'}" data-act="ip-pack-del" data-id="${st.pack.id}" style="align-self:flex-start">${S.coach.packDel === st.pack.id ? 'Confirmer : supprimer définitivement ce pack' : 'Supprimer ce pack (créé par erreur)'}</button>` : ''}`}
<label class="field">Notes<textarea class="textarea" rows="2" data-ip-client="${c.id}" data-f="notes" placeholder="Objectifs, blessures, disponibilités…">${esc(c.notes || '')}</textarea></label>
</div>
${viewIpAccess(c)}
${viewIpWeight(c)}
${viewAthlete('ip', c.id, c.name)}
<div class="card" style="gap:0"><h2 style="margin-bottom:6px">Séances</h2>
${list.length ? list.map((x, i) => `${ipPerSess(c) && x.status === 'done' ? `<div class="row" style="gap:8px;align-items:center;${i ? 'border-top:1px solid var(--line)' : ''}">` : ''}<button class="list-row tap sd-row" data-act="ip-sess-open" data-id="${x.id}" style="${i || (ipPerSess(c) && x.status === 'done') ? '' : 'border-top:none'}${ipPerSess(c) && x.status === 'done' ? ';border-top:none;flex:1' : ''}"><span class="col grow"><span class="t-14 t-strong">${x.status === 'planned' ? 'Séance prévue' : (st.num[x.id] ? `Séance ${st.num[x.id].n} / ${st.num[x.id].of}` : (ipPerSess(c) || ipEmployer(c) ? 'Séance' : 'Séance hors pack'))} · ${ipDay(x.session_date)}</span><span class="t-12 c-muted">${x.status === 'planned' ? ([ipTime(x.start_time), x.place].filter(Boolean).map(esc).join(' · ') || 'Heure à définir') : (cnt(x) || 'Détail non renseigné')}${x.difficulty ? ` · <span class="c-lilac">difficulté ${x.difficulty}/10</span>` : ''}${x.client_feel ? ` · <span class="c-lilac">ressenti client ${x.client_feel}/10</span>` : ''}${x.notes ? ' · ' + esc(x.notes.slice(0, 80)) : ''}</span></span><span class="tag ${x.status === 'planned' ? 'todo' : 'done'}">${x.status === 'planned' ? 'Prévue' : 'Faite'}</span><span class="c-muted" aria-hidden="true">›</span></button>${ipPerSess(c) && x.status === 'done' ? `<button class="btn small ${x.paid ? 'green' : 'dark'}" data-act="ip-sess-pay" data-id="${x.id}" style="flex:0 0 auto" title="${x.paid ? 'Marquer comme non payée' : 'Marquer comme payée'}">${x.paid ? 'Payée ✓' : `<span class="c-red">À régler · ${fmt(ipPrice(c, x))} €</span>`}</button></div>` : ''}`).join('') : '<p class="empty">Aucune séance pour l’instant.</p>'}
</div>`;
}
function viewIpSheet() {
const C = S.coach; const F = C.ipForm; const cli = C.ip.clients.find((x) => x.id === F.client_id) || {};
const L = (F.lines || []).filter((l) => l.name);
const d = new Date(F.session_date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const nSets = L.reduce((a, l) => a + (Number(l.sets) || 0), 0);
const kg = (v) => { const t = String(v == null ? '' : v).trim(); if (!t) return '—'; if (/kg/i.test(t) || !/\d/.test(t)) return esc(t); return esc(t.replace(/-?\d+(?:[.,]\d+)?(?:\s*\/\s*-?\d+(?:[.,]\d+)?)*/, (m) => m + ' kg')); };
const pay = ipEmployer(cli) ? '<span class="tag done">Réglé via KeepCool</span>' : ipPerSess(cli) && F.status === 'done' ? (F.paid ? '<span class="tag done">Payée ✓</span>' : `<span class="tag pain">À régler · ${fmt(ipPrice(cli, F))} €</span>`) : '';
return `<div class="form-ask sd-wrap" role="dialog" aria-modal="true" aria-label="Séance en présentiel"><div class="form-card sd-card ip-sheet">
<div class="row between" style="gap:10px;align-items:flex-start"><span class="col" style="gap:2px"><span class="kicker">${esc(cli.name || '')} · présentiel</span><h2 style="margin:0">Séance du ${esc(d)}</h2><span class="t-13 c-muted">${F.status === 'planned' ? 'Prévue' : 'Faite'} · ${L.length} exercice${L.length > 1 ? 's' : ''} · ${nSets} série${nSets > 1 ? 's' : ''}${F.difficulty ? ` · difficulté ${F.difficulty}/10` : ''}</span></span><button class="icon-btn" data-act="ip-form-close" aria-label="Fermer">✕</button></div>
${pay ? `<div class="row" style="gap:8px">${pay}</div>` : ''}
${L.length ? `<div class="ip-tbl-wrap"><table class="ip-tbl"><thead><tr><th>Exercice</th><th>Séries</th><th>Reps</th><th>Charge</th></tr></thead><tbody>${L.map((l) => `<tr><td class="ip-ex">${esc(l.name)}</td><td>${esc(l.sets == null ? '—' : String(l.sets))}</td><td>${esc(l.reps || '—')}</td><td>${kg(l.load)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Aucun exercice renseigné pour cette séance.</p>'}
${F.notes ? `<div class="col" style="gap:4px"><span class="t-13 t-strong">Notes</span><span class="t-14" style="white-space:pre-wrap;line-height:1.5">${esc(F.notes)}</span></div>` : ''}
<div class="row between" style="gap:8px"><button class="btn dark small" data-act="ip-form-close">Fermer</button><button class="btn primary small" data-act="ip-sheet-edit">✏️ Modifier</button></div>
</div></div>`;
}
function viewIpForm() {
const C = S.coach; const F = C.ipForm; if (F.view) return viewIpSheet(); const L = F.lines;
const autoEx = L.filter((l) => l.name).length; const autoSets = L.reduce((a, l) => a + (l.name ? (Number(l.sets) || 0) : 0), 0);
return `<div class="form-ask sd-wrap" role="dialog" aria-modal="true" aria-label="Séance en présentiel"><div class="form-card sd-card">
<div class="row between" style="gap:10px"><span class="col"><span class="kicker">${esc((C.ip.clients.find((x) => x.id === F.client_id) || {}).name || '')} · présentiel</span><h2>${F.id ? 'Modifier la séance' : (F.status === 'planned' ? 'Planifier une séance' : 'Nouvelle séance')}</h2></span><button class="icon-btn" data-act="ip-form-close" aria-label="Fermer">✕</button></div>
<div class="row" style="gap:8px;flex-wrap:wrap"><label class="field" style="flex:1;min-width:160px">Date<input class="input" type="date" id="ipf-date" value="${esc(F.session_date)}"></label><label class="field" style="flex:1;min-width:160px">Statut<select class="input" id="ipf-status"><option value="done" ${F.status === 'done' ? 'selected' : ''}>${(() => { const cc = C.ip.clients.find((x) => x.id === F.client_id); return ipPerSess(cc) || ipEmployer(cc) ? 'Faite' : 'Faite (compte dans le pack)'; })()}</option><option value="planned" ${F.status === 'planned' ? 'selected' : ''}>Prévue</option></select></label></div>
${F.status === 'planned' ? `<div class="row" style="gap:8px;flex-wrap:wrap"><label class="field" style="flex:1;min-width:120px">Heure<input class="input" type="time" id="ipf-time" value="${esc(F.start_time ? String(F.start_time).slice(0, 5) : '')}"></label><label class="field" style="flex:2;min-width:180px">Lieu<input class="input" id="ipf-place" list="dl-places" value="${esc(F.place || '')}" placeholder="On Air Brotteaux"></label></div><datalist id="dl-places">${[...new Set(C.ip.sessions.map((x) => x.place).filter(Boolean).concat(['On Air Brotteaux']))].map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist><span class="t-12 c-muted">🔔 Le client reçoit un rappel la veille à 18 h et le jour même à 8 h (s’il a activé les notifications).</span>` : ''}
<div class="col" style="gap:6px"><span class="t-13 t-strong">Exercices</span>
${L.length ? `<div class="ipf-head t-12 c-muted"><span>Exercice</span><span>Séries</span><span>Reps</span><span>Charge</span><span></span></div>` : ''}
${L.map((l, i) => `<div class="ipf-row"><input class="input" list="dl-lib" data-ipl="${i}" data-k="name" value="${esc(l.name || '')}" placeholder="Exercice"><input class="input" data-ipl="${i}" data-k="sets" type="number" min="0" value="${esc(l.sets == null ? '' : String(l.sets))}" placeholder="séries" aria-label="Séries"><input class="input" data-ipl="${i}" data-k="reps" value="${esc(l.reps || '')}" placeholder="reps" aria-label="Répétitions"><input class="input" data-ipl="${i}" data-k="load" value="${esc(l.load || '')}" placeholder="kg" aria-label="Charge"><button class="icon-btn" data-act="ipf-del-line" data-i="${i}" aria-label="Retirer">✕</button></div>`).join('')}
<button class="btn dark small" data-act="ipf-add-line" style="align-self:flex-start">+ Ajouter un exercice</button>
</div>
<div class="row" style="gap:8px;flex-wrap:wrap"><label class="field" style="flex:1;min-width:150px">Nombre d’exercices<input class="input" type="number" min="0" id="ipf-ex" value="${F.exercises_count != null ? F.exercises_count : ''}" placeholder="${autoEx || ''}"></label><label class="field" style="flex:1;min-width:150px">Nombre de séries<input class="input" type="number" min="0" id="ipf-sets" value="${F.sets_count != null ? F.sets_count : ''}" placeholder="${autoSets || ''}"></label></div>
<span class="t-12 c-muted">Laisse ces deux cases vides pour les calculer à partir des exercices.</span>
<label class="field" style="max-width:220px">Difficulté de la séance<select class="input" id="ipf-diff"><option value="">—</option>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<option value="${n}" ${Number(F.difficulty) === n ? 'selected' : ''}>${n} / 10</option>`).join('')}</select></label>
<label class="field">Notes<textarea class="textarea" rows="2" id="ipf-notes" placeholder="Ressenti, douleurs, à retravailler…">${esc(F.notes || '')}</textarea></label>
<div class="row between" style="gap:8px">${F.id ? '<button class="link-btn c-red" data-act="ip-sess-del">Supprimer la séance</button>' : '<span></span>'}<span class="row" style="gap:8px"><button class="btn dark small" data-act="ip-form-close">Annuler</button><button class="btn primary small" data-act="ip-sess-save">Enregistrer</button></span></div>
<datalist id="dl-lib">${(C.lib || []).map((x) => `<option value="${esc(x.name)}"></option>`).join('')}</datalist>
</div></div>`;
}
function ipReadForm() {
const F = S.coach.ipForm; if (!F) return;
const v = (id) => { const e = document.getElementById(id); return e ? e.value : undefined; };
if (v('ipf-date') !== undefined) F.session_date = v('ipf-date');
if (v('ipf-status') !== undefined) F.status = v('ipf-status');
if (v('ipf-notes') !== undefined) F.notes = v('ipf-notes');
if (v('ipf-time') !== undefined) F.start_time = v('ipf-time') || null;
if (v('ipf-place') !== undefined) F.place = v('ipf-place');
const ni = (x) => (x === undefined ? undefined : (x === '' ? null : Math.max(0, parseInt(x, 10) || 0)));
if (v('ipf-ex') !== undefined) F.exercises_count = ni(v('ipf-ex'));
if (v('ipf-sets') !== undefined) F.sets_count = ni(v('ipf-sets'));
if (v('ipf-diff') !== undefined) F.difficulty = v('ipf-diff') ? parseInt(v('ipf-diff'), 10) : null;
document.querySelectorAll('[data-ipl]').forEach((e) => { const l = F.lines[+e.dataset.ipl]; if (l) l[e.dataset.k] = e.dataset.k === 'sets' ? (e.value === '' ? null : parseInt(e.value, 10) || 0) : e.value; });
}
function viewIpAccess(c) {
const a = (S.coach.ipAuth || {})[c.id]; const never = a && !a.last_sign_in_at;
return `<div class="card"><div class="row between" style="gap:8px;flex-wrap:wrap"><h2 style="margin:0">📱 Accès à l’appli</h2>${c.user_id ? `<span class="tag ${never ? 'todo' : 'done'}">${never ? 'Jamais connecté' : 'Connecté · ' + dtFr(a && a.last_sign_in_at)}</span>` : '<span class="tag">Pas encore invité</span>'}</div>
<span class="t-13 c-muted">${esc(c.name)} pourra voir ses séances faites${ipEmployer(c) || ipPerSess(c) ? '' : ', les séances restantes sur son pack'} et noter sa pesée du matin. En lecture seule : il ne voit ni tes notes ni les prix.</span>
<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="field grow" style="min-width:220px">E-mail du client<input class="input" type="email" inputmode="email" autocomplete="off" id="ip-mail-${c.id}" value="${esc(c.email || '')}" placeholder="prenom@exemple.fr"></label><button class="btn ${c.user_id && !never ? 'dark' : 'primary'} small" data-act="ip-invite" data-id="${c.id}" style="height:46px">📩 ${c.user_id ? (never ? 'Renvoyer l’invitation' : 'Renvoyer un lien de connexion') : 'Envoyer l’invitation'}</button></div>
</div>`;
}
function viewIpWeight(c) {
if (!c.user_id) return '';
const C = S.coach; C.ipBw = C.ipBw || {};
if (C.ipBw[c.id] === undefined) { C.ipBw[c.id] = null; q(sb.from('ip_bodyweights').select('day,weight').eq('client_id', c.id).order('day'), true).then((r) => { C.ipBw[c.id] = r || []; render(); }).catch(() => { C.ipBw[c.id] = []; }); return ''; }
const rows = C.ipBw[c.id]; if (!rows) return '';
return `<div class="card"><h2>⚖️ Poids de corps</h2>${rows.length ? bwSummary(rows) + bwChart(rows) : `<p class="empty" style="margin:0">${esc(c.name)} n’a pas encore noté de pesée.</p>`}</div>`;
}
const IP_ACT = {
async 'ip-invite'(el) {
const C = S.coach; const c = C.ip.clients.find((x) => x.id === el.dataset.id); if (!c) return;
const email = ((document.getElementById('ip-mail-' + c.id) || {}).value || '').trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('Indique une adresse e-mail valide.', true); return; }
el.disabled = true; const old = el.innerHTML; el.textContent = 'Envoi…';
try {
const { data, error } = await sb.functions.invoke('invite-client', { body: { client_id: c.id, email } });
if (error || !data || !data.ok) { let m = data && data.error; if (!m && error && error.context && error.context.json) { try { m = (await error.context.json()).error; } catch (e2) { /* */ } } throw new Error(m || (error && error.message) || 'erreur'); }
const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
if (r.error) throw new Error(/rate|second|limit/i.test(r.error.message) ? 'Trop d’envois rapprochés : réessaie dans une minute.' : r.error.message);
c.email = email; c.user_id = c.user_id || 'pending'; toast(`Invitation envoyée à ${email} ✓`); loadIp();
} catch (e) { toast('Envoi impossible : ' + e.message, true); el.disabled = false; el.innerHTML = old; }
},
async 'ip-new-client'() {
const C = S.coach; const name = (document.getElementById('ip-new-name').value || '').trim(); if (!name) { toast('Indique le prénom du client.', true); return; }
try { const c = await q(sb.from('ip_clients').insert({ name }).select('*').single()); C.ip.clients.push(c); C.ip.clients.sort((a, b) => a.name.localeCompare(b.name, 'fr')); C.ipSel = c.id; toast(`Fiche de ${name} créée`); render(); } catch (e) { /* toast */ }
},
'ip-open'(el) { S.coach.ipSel = el.dataset.id; render(); window.scrollTo(0, 0); },
'ip-back'() { S.coach.ipSel = null; render(); },
async 'ip-del-client'(el) {
const C = S.coach; const c = C.ip.clients.find((x) => x.id === el.dataset.id); if (!c) return;
const n = C.ip.sessions.filter((x) => x.client_id === c.id).length;
if (!confirm(`Supprimer définitivement la fiche de ${c.name} ?\n\nSes packs et ses ${n} séance${n > 1 ? 's' : ''} seront effacés, sans retour possible.`)) return;
try { await q(sb.from('ip_clients').delete().eq('id', c.id)); C.ip.clients = C.ip.clients.filter((x) => x !== c); C.ipSel = null; toast('Fiche supprimée'); render(); } catch (e) { /* toast */ }
},
async 'ip-pack-new'(el) {
const C = S.coach; const n = parseInt(document.getElementById('ip-pack-n').value, 10); const paid = document.getElementById('ip-pack-paid').checked;
if (!(n > 0)) { toast('Nombre de séances invalide.', true); return; }
try { const p = await q(sb.from('ip_packs').insert({ client_id: el.dataset.id, sessions_total: n, paid, paid_on: paid ? isoDay(new Date()) : null, ...(num((document.getElementById('ip-pack-price') || {}).value) != null ? { price: num(document.getElementById('ip-pack-price').value) } : {}) }).select('*').single()); C.ip.packs.push(p); toast(`Pack de ${n} séances créé`); render(); } catch (e) { /* toast */ }
},
async 'ip-sess-pay'(el) {
const C = S.coach; const x = C.ip.sessions.find((y) => y.id === el.dataset.id); if (!x) return;
const v = !x.paid; const patch = { paid: v, paid_on: v ? isoDay(new Date()) : null };
try { await q(sb.from('ip_sessions').update(patch).eq('id', x.id)); Object.assign(x, patch); toast(v ? 'Séance marquée payée' : 'Séance remise à régler'); render(); } catch (e) { /* toast */ }
},
async 'ip-pay-all'(el) {
const C = S.coach; const cid = el.dataset.id; const due = C.ip.sessions.filter((x) => x.client_id === cid && x.status === 'done' && !x.paid); if (!due.length) return;
const patch = { paid: true, paid_on: isoDay(new Date()) };
try { await q(sb.from('ip_sessions').update(patch).in('id', due.map((x) => x.id))); due.forEach((x) => Object.assign(x, patch)); toast(`${due.length} séance${due.length > 1 ? 's' : ''} marquée${due.length > 1 ? 's' : ''} payée${due.length > 1 ? 's' : ''}`); render(); } catch (e) { /* toast */ }
},
async 'ip-pay-month'(el) {
const C = S.coach; const m = C.payMonth || curMonth(); const due = C.ip.sessions.filter((x) => x.client_id === el.dataset.id && x.status === 'done' && !x.paid && String(x.session_date).slice(0, 7) === String(m).slice(0, 7)); if (!due.length) return;
const patch = { paid: true, paid_on: isoDay(new Date()) };
try { await q(sb.from('ip_sessions').update(patch).in('id', due.map((x) => x.id))); due.forEach((x) => Object.assign(x, patch)); toast('Séances marquées payées'); render(); } catch (e) { /* toast */ }
},
async 'ip-pack-toggle'(el) {
const C = S.coach; const p = C.ip.packs.find((x) => x.id === el.dataset.id); if (!p) return;
const patch = { paid: !p.paid, paid_on: !p.paid ? isoDay(new Date()) : null };
try { await q(sb.from('ip_packs').update(patch).eq('id', p.id)); Object.assign(p, patch); toast(patch.paid ? 'Pack marqué payé' : 'Pack remis à régler'); render(); } catch (e) { /* toast */ }
},
async 'ip-pack-del'(el) {
const C = S.coach; const id = el.dataset.id;
if (C.packDel !== id) { C.packDel = id; render(); return; }
C.packDel = null;
if (C.ip.sessions.some((x) => x.pack_id === id)) { toast('Ce pack contient déjà des séances.', true); render(); return; }
try { await q(sb.from('ip_packs').delete().eq('id', id)); C.ip.packs = C.ip.packs.filter((p) => p.id !== id); toast('Pack supprimé'); render(); } catch (e) { render(); }
},
async 'ip-pack-paid'(el) {
const C = S.coach; const p = C.ip.packs.find((x) => x.id === el.dataset.id); if (!p) return;
try { await q(sb.from('ip_packs').update({ paid: true, paid_on: isoDay(new Date()) }).eq('id', p.id)); p.paid = true; toast('Pack marqué comme payé'); render(); } catch (e) { /* toast */ }
},
'ip-sess-new'(el) { const C = S.coach; C.ipForm = { id: null, client_id: C.ipSel, session_date: isoDay(new Date()), status: el.dataset.status || 'done', lines: [{ name: '', sets: null, reps: '', load: '' }], exercises_count: null, sets_count: null, difficulty: null, notes: '' }; if (!C.lib) loadCoachExtras().then(render).catch(() => {}); render(); },
'ip-sess-open'(el) { const C = S.coach; const x = C.ip.sessions.find((y) => y.id === el.dataset.id); if (!x) return; C.ipForm = { ...x, lines: (Array.isArray(x.lines) ? x.lines : []).map((l) => ({ ...l })), notes: x.notes || '', view: (Array.isArray(x.lines) && x.lines.some((l) => l.name)) }; render(); },
'ip-sheet-edit'() { const F = S.coach.ipForm; if (!F) return; F.view = false; render(); },
'ip-form-close'() { S.coach.ipForm = null; render(); },
'ipf-add-line'() { ipReadForm(); S.coach.ipForm.lines.push({ name: '', sets: null, reps: '', load: '' }); render(); const r = document.querySelectorAll('[data-ipl][data-k=name]'); if (r.length) r[r.length - 1].focus(); },
'ipf-del-line'(el) { ipReadForm(); S.coach.ipForm.lines.splice(+el.dataset.i, 1); render(); },
async 'ip-sess-save'() {
ipReadForm(); const C = S.coach; const F = C.ipForm; if (!F.session_date) { toast('Choisis une date.', true); return; }
const lines = F.lines.filter((l) => (l.name || '').trim()).map((l) => ({ name: l.name.trim(), sets: l.sets == null ? null : l.sets, reps: (l.reps || '').trim(), load: (l.load || '').trim() }));
const row = { client_id: F.client_id, session_date: F.session_date, status: F.status, lines, exercises_count: F.exercises_count != null ? F.exercises_count : (lines.length || null), sets_count: F.sets_count != null ? F.sets_count : (lines.length ? lines.reduce((a, l) => a + (Number(l.sets) || 0), 0) : null), notes: (F.notes || '').trim() || null, difficulty: F.difficulty || null, start_time: F.start_time || null, place: (F.place || '').trim() || null };
const cli = C.ip.clients.find((x) => x.id === F.client_id);
if (row.status === 'planned') row.pack_id = null;
else if (ipEmployer(cli)) { row.pack_id = null; }
else if (ipPerSess(cli)) { row.pack_id = null; if (F.price == null && cli.session_price != null) row.price = Number(cli.session_price); }
else if (!F.pack_id || F.status !== 'done') {
const st = ipState(F.client_id); const p = st.packs.find((pk) => st.done.filter((x) => x.pack_id === pk.id && x.id !== F.id).length < pk.sessions_total);
row.pack_id = p ? p.id : null;
}
try {
if (F.id) { await q(sb.from('ip_sessions').update(row).eq('id', F.id)); Object.assign(C.ip.sessions.find((x) => x.id === F.id), row); }
else { const x = await q(sb.from('ip_sessions').insert(row).select('*').single()); C.ip.sessions.push(x); }
C.ipForm = null; const st = ipState(row.client_id);
toast(row.status === 'planned' ? 'Séance planifiée' : ipEmployer(cli) ? 'Séance enregistrée' : ipPerSess(cli) ? `Séance enregistrée${F.id && F.paid ? '' : ` · ${fmt(ipPrice(cli, row))} € à régler`}` : (row.pack_id ? `Séance enregistrée · reste ${st.left} séance${st.left > 1 ? 's' : ''} dans le pack` : 'Séance enregistrée (hors pack)'));
render();
} catch (e) { /* toast */ }
},
async 'ip-sess-del'() {
const C = S.coach; const F = C.ipForm; if (!F || !F.id) return;
if (!confirm('Supprimer définitivement cette séance ?')) return;
try { await q(sb.from('ip_sessions').delete().eq('id', F.id)); C.ip.sessions = C.ip.sessions.filter((x) => x.id !== F.id); C.ipForm = null; toast('Séance supprimée'); render(); } catch (e) { /* toast */ }
}
};
document.addEventListener('change', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-wnote]')) return;
const pid = t.dataset.wnote; const v = t.value; const ed = S.coach.ed;
q(sb.from('coach_week_notes').upsert({ program_id: pid, body: v.trim() ? v : null, updated_at: new Date().toISOString() }, { onConflict: 'program_id' })).then(() => { if (ed && ed.pid === pid) ed.note = v; edSaved(true); }).catch(() => edSaved(false));
});
document.addEventListener('input', (ev) => {
if (!ev.target.matches || !ev.target.matches('[data-ipl]')) return;
let ex = 0, se = 0; document.querySelectorAll('[data-ipl][data-k=name]').forEach((e) => { if (e.value.trim()) { ex++; const s2 = document.querySelector(`[data-ipl="${e.dataset.ipl}"][data-k=sets]`); se += parseInt(s2 && s2.value, 10) || 0; } });
const a = document.getElementById('ipf-ex'), b = document.getElementById('ipf-sets'); if (a) a.placeholder = ex || ''; if (b) b.placeholder = se || '';
});
document.addEventListener('change', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-ip-pack-price]')) return;
const C = S.coach; const p = C.ip && C.ip.packs.find((x) => x.id === t.dataset.ipPackPrice); if (!p) return;
const v = num(t.value); if (t.value.trim() && (v == null || v < 0)) { toast('Prix invalide.', true); return; }
q(sb.from('ip_packs').update({ price: v }).eq('id', p.id)).then(() => { p.price = v; toast('Prix du pack enregistré'); render(); }).catch(() => null);
});
document.addEventListener('change', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-ip-bill],[data-ip-price]')) return;
const C = S.coach; const id = t.dataset.ipBill || t.dataset.ipPrice; const c = C.ip && C.ip.clients.find((x) => x.id === id); if (!c) return;
let patch;
if (t.dataset.ipBill) { patch = { billing: ['session', 'keepcool'].includes(t.value) ? t.value : 'pack' }; if (patch.billing === 'session' && c.session_price == null) patch.session_price = 30; }
else { const v = num(t.value); if (t.value.trim() && (v == null || v < 0)) { toast('Prix invalide.', true); return; } patch = { session_price: v }; }
q(sb.from('ip_clients').update(patch).eq('id', c.id)).then(() => { Object.assign(c, patch); toast('Enregistré'); render(); }).catch(() => edSaved(false));
});
document.addEventListener('change', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-ip-client]')) return;
const C = S.coach; const c = C.ip && C.ip.clients.find((x) => x.id === t.dataset.ipClient); if (!c) return;
const f = t.dataset.f; const v = f === 'name' ? t.value.trim() : t.value;
if (f === 'name' && !v) { toast('Le nom ne peut pas être vide.', true); t.value = c.name; return; }
q(sb.from('ip_clients').update({ [f]: v || null }).eq('id', c.id)).then(() => { c[f] = v; edSaved(true); }).catch(() => edSaved(false));
});
/* ----- fiche athlète (distanciel + présentiel, visible coach uniquement) ----- */
const ATH_FIELDS = [
['birth_date', 'Date de naissance', 'date'], ['sex', 'Sexe', 'sex'], ['height_cm', 'Taille (cm)', 'num'], ['start_weight', 'Poids de départ (kg)', 'num'],
['target_weight', 'Poids visé (kg)', 'num'], ['start_date', 'Début du suivi', 'date'], ['level', 'Niveau / expérience', 'text'], ['phone', 'Téléphone', 'tel'],
['goal', 'Objectif', 'area'], ['injuries', 'Blessures / antécédents', 'area'], ['notes', '🔒 Mes notes privées (l’élève ne les voit pas)', 'area']
];
const athKey = (k, id) => k + ':' + id;
function athAge(d) { if (!d) return null; const b = new Date(d + 'T12:00:00'); const n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a >= 0 && a < 120 ? a : null; }
function athSummary(a) {
if (!a) return '';
const age = athAge(a.birth_date); const h = num(a.height_cm); const w = num(a.start_weight);
const imc = h > 0 && w > 0 ? w / ((h / 100) ** 2) : null;
return [age != null ? age + ' ans' : '', a.sex || '', h > 0 ? (h / 100).toFixed(2).replace('.', ',') + ' m' : '', w > 0 ? fmt(w) + ' kg au départ' : '', num(a.target_weight) > 0 ? 'objectif ' + fmt(num(a.target_weight)) + ' kg' : '', imc ? 'IMC ' + fmt(imc, 1) : '', a.start_date ? 'suivi depuis le ' + new Date(a.start_date + 'T12:00:00').toLocaleDateString('fr-FR') : ''].filter(Boolean).join(' · ');
}
async function loadAthlete(kind, id) {
const C = S.coach; C.ath = C.ath || {}; const k = athKey(kind, id); C.ath[k] = C.ath[k] || { loading: true };
try { const r = await q(sb.from('athlete_profiles').select('*').eq(kind === 'stu' ? 'student_id' : 'ip_client_id', id).maybeSingle()); C.ath[k] = r || {}; } catch (e) { C.ath[k] = {}; }
render();
}
function viewAthlete(kind, id, name) {
const C = S.coach; C.ath = C.ath || {}; const k = athKey(kind, id); const a = C.ath[k];
if (!a) { loadAthlete(kind, id); return '<div class="card"><span class="t-13 c-muted">Fiche athlète…</span></div>'; }
if (a.loading) return '<div class="card"><span class="t-13 c-muted">Fiche athlète…</span></div>';
const empty = !ATH_FIELDS.some(([f]) => a[f] != null && a[f] !== '');
const inp = ([f, l, t]) => {
const v = a[f] == null ? '' : String(a[f]);
const at = `data-ath="${kind}" data-id="${id}" data-f="${f}"`;
if (t === 'area') return `<label class="field ath-wide">${l}<textarea class="textarea" rows="2" ${at}>${esc(v)}</textarea></label>`;
if (t === 'sex') return `<label class="field">${l}<select class="input" ${at}><option value="">—</option>${['Homme', 'Femme'].map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
return `<label class="field">${l}${f === 'birth_date' ? ` <span class="c-lilac t-12" id="ath-age-${id}">${athAge(v) != null ? '(' + athAge(v) + ' ans)' : ''}</span>` : ''}<input class="input" ${at} type="${t === 'num' ? 'text' : t}" ${t === 'num' ? 'inputmode="decimal"' : ''} value="${esc(t === 'num' && v ? fmt(num(v)) : v)}"></label>`;
};
return `<details class="card ath" ${empty || C.athOpen === k ? 'open' : ''} data-athk="${k}"><summary class="row between" style="gap:10px"><span class="col"><span class="t-17 t-strong">🪪 Fiche athlète</span><span class="t-13 c-muted" id="ath-sum-${id}">${esc(athSummary(a)) || 'Âge, taille, poids de départ, objectif…'}</span></span><span class="t-12 c-lilac">Modifier ›</span></summary>
<span class="t-12 c-muted">${kind === 'stu' ? (a.student_filled_at ? `✅ Remplie par ${esc(name || 'l’élève')} le ${dtFr(a.student_filled_at)}. ` : `⏳ ${esc(name || 'L’élève')} n’a pas encore rempli sa fiche. `) + 'L’élève la remplit une seule fois et ne la voit plus ensuite : elle n’est visible que par toi.' : 'Visible uniquement par toi.'} Enregistré automatiquement.</span><span id="ed-status" class="t-13 c-muted" role="status"></span>
<div class="ath-grid">${ATH_FIELDS.map(inp).join('')}</div></details>`;
}
document.addEventListener('toggle', (ev) => { const t = ev.target; if (t.matches && t.matches('details[data-athk]')) S.coach.athOpen = t.open ? t.dataset.athk : (S.coach.athOpen === t.dataset.athk ? null : S.coach.athOpen); }, true);
document.addEventListener('change', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-ath]')) return;
const C = S.coach; const kind = t.dataset.ath, id = t.dataset.id, f = t.dataset.f; const k = athKey(kind, id); const a = (C.ath && C.ath[k]) || {};
let v = t.value.trim();
if (['height_cm', 'start_weight', 'target_weight'].includes(f)) { if (v === '') v = null; else { v = num(v); if (!(v > 0)) { toast('Nombre invalide.', true); return; } } }
else if (v === '') v = null;
const col = kind === 'stu' ? 'student_id' : 'ip_client_id';
q(sb.from('athlete_profiles').upsert({ [col]: id, [f]: v, updated_at: new Date().toISOString() }, { onConflict: col }).select('*').single()).then((r) => {
C.ath[k] = { ...a, ...(r || {}), [f]: v }; edSaved(true);
const sm = document.getElementById('ath-sum-' + id); if (sm) sm.textContent = athSummary(C.ath[k]) || 'Âge, taille, poids de départ, objectif…';
const ag = document.getElementById('ath-age-' + id); if (ag && f === 'birth_date') ag.textContent = athAge(v) != null ? '(' + athAge(v) + ' ans)' : '';
}).catch(() => edSaved(false));
});
/* ----- paiements (coach uniquement) ----- */
const eur = (v) => fmt(Math.round((Number(v) || 0) * 100) / 100) + ' €';
const addMonth = (m, k) => { const d = new Date(m + 'T12:00:00'); d.setMonth(d.getMonth() + k); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-01'; };
async function loadPayments() {
const C = S.coach;
try {
const [plans, pays] = await Promise.all([q(sb.from('billing_plans').select('*')), q(sb.from('payments').select('*').order('paid_on', { ascending: false }))]);
C.pay = { plans: plans || [], pays: (pays || []).filter((p) => p.month) };
} catch (e) { C.pay = C.pay || { plans: [], pays: [] }; }
await loadIp();
}
function payState(stuId, month) {
const P = S.coach.pay; const plan = P.plans.find((p) => p.student_id === stuId); const price = plan ? num(plan.monthly_price) || 0 : 0;
const list = P.pays.filter((p) => p.student_id === stuId && p.month === month);
const paid = list.reduce((a, p) => a + (num(p.amount_eur) || 0), 0);
const st = price <= 0 ? 'free' : (paid >= price - 0.005 ? 'ok' : (paid > 0 ? 'part' : 'due'));
return { price, list, paid, left: Math.max(0, price - paid), st };
}
function ipPayRows(m) {
const I = S.coach.ip; if (!I) return [];
const inM = (d) => String(d || '').slice(0, 7) === String(m).slice(0, 7);
return I.clients.map((c) => {
if (ipEmployer(c)) return null;
if (ipPerSess(c)) {
const ses = I.sessions.filter((x) => x.client_id === c.id && x.status === 'done' && inM(x.session_date)).sort((a, b) => String(a.session_date).localeCompare(String(b.session_date)));
if (!ses.length) return null;
const exp = ses.reduce((a, x) => a + ipPrice(c, x), 0); const got = ses.filter((x) => x.paid).reduce((a, x) => a + ipPrice(c, x), 0);
return { c, kind: 'session', ses, exp, got, left: exp - got };
}
const packs = I.packs.filter((p) => p.client_id === c.id && (inM(p.created_at) || inM(p.paid_on) || !p.paid));
if (!packs.length) return null;
const exp = packs.reduce((a, p) => a + (num(p.price) || 0), 0); const got = packs.filter((p) => p.paid).reduce((a, p) => a + (num(p.price) || 0), 0);
return { c, kind: 'pack', packs, exp, got, left: exp - got };
}).filter(Boolean);
}
function payChart() {
const C = S.coach; const sel = C.payMonth || curMonth(); const small = window.innerWidth < 640; const N = small ? 6 : 12; const fs = small ? 17 : 11;
const months = [...Array(N)].map((_, i) => addMonth(curMonth(), -(N - 1) + i));
const I = C.ip || { clients: [], sessions: [], packs: [] }; const k7 = (d) => String(d || '').slice(0, 7);
const data = months.map((m) => {
const on = C.pay.pays.filter((p) => k7(p.month) === k7(m)).reduce((a, p) => a + (num(p.amount_eur) || 0), 0);
const ses = I.sessions.filter((x) => x.paid && k7(x.paid_on) === k7(m)).reduce((a, x) => a + ipPrice(I.clients.find((c) => c.id === x.client_id), x), 0);
const pk = I.packs.filter((p) => p.paid && k7(p.paid_on) === k7(m)).reduce((a, p) => a + (num(p.price) || 0), 0);
return { m, on, ip: ses + pk, tot: on + ses + pk };
});
const max = Math.max(50, ...data.map((d) => d.tot)); const step = max > 1000 ? 500 : max > 400 ? 100 : 50; const top = Math.ceil(max / step) * step;
const W = 760, H = 260, L = 44, R = 8, T = 22, B = 30; const cw = (W - L - R) / N; const bw = Math.min(38, cw * 0.62);
const y = (v) => T + (H - T - B) * (1 - v / top);
const grid = [...Array(Math.floor(top / step) + 1)].map((_, i) => { const v = i * step; return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,${v ? .07 : .18})"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="${fs}" fill="rgba(255,255,255,.45)">${fmt(v)}</text>`; }).join('');
const withData = data.filter((d) => d.tot > 0); const avg = withData.length ? withData.reduce((a, d) => a + d.tot, 0) / withData.length : 0;
const bars = data.map((d, i) => { const x = L + i * cw + (cw - bw) / 2; const cur = k7(d.m) === k7(sel); const hOn = y(0) - y(d.on), hIp = y(0) - y(d.ip);
return `<g data-act="pay-month-set" data-m="${d.m}" style="cursor:pointer"><rect x="${L + i * cw}" y="${T}" width="${cw}" height="${H - T - B}" fill="${cur ? 'rgba(184,166,255,.08)' : 'transparent'}"/>${d.on ? `<rect x="${x}" y="${y(d.on)}" width="${bw}" height="${hOn}" rx="3" fill="#B8A6FF"/>` : ''}${d.ip ? `<rect x="${x}" y="${y(d.on + d.ip)}" width="${bw}" height="${hIp}" rx="3" fill="#6FD3A0"/>` : ''}${d.tot ? `<text x="${x + bw / 2}" y="${y(d.tot) - 6}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#fff">${fmt(Math.round(d.tot))}</text>` : ''}<text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle" font-size="${fs}" fill="${cur ? '#B8A6FF' : 'rgba(255,255,255,.55)'}" font-weight="${cur ? 700 : 400}">${monthShort(d.m)}</text></g>`; }).join('');
const avgLine = avg ? `<line x1="${L}" x2="${W - R}" y1="${y(avg)}" y2="${y(avg)}" stroke="#F5C26B" stroke-dasharray="5 5" stroke-width="1.5"/><text x="${W - R}" y="${y(avg) - 5}" text-anchor="end" font-size="${fs}" fill="#F5C26B">moyenne ${fmt(Math.round(avg))} €</text>` : '';
const total = data.reduce((a, d) => a + d.tot, 0);
return `<div class="card"><div class="row between" style="gap:10px;flex-wrap:wrap"><h2>📊 Encaissé par mois</h2><span class="t-13 c-muted">${N} derniers mois · <strong style="color:#fff">${eur(total)}</strong></span></div>
<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Encaissé par mois sur ${N} mois">${grid}${bars}${avgLine}</svg>
<div class="row" style="gap:16px;flex-wrap:wrap" class="t-12"><span class="t-12 c-muted"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#B8A6FF;margin-right:6px"></span>En ligne</span><span class="t-12 c-muted"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#6FD3A0;margin-right:6px"></span>Présentiel</span><span class="t-12 c-muted">Touche une colonne pour voir le mois.</span></div></div>`;
}
function valData(months) {
const C = S.coach; const I = C.ip || { clients: [], sessions: [], packs: [] }; const k7 = (d) => String(d || '').slice(0, 7);
const unit = (c, x) => { if (!c || ipEmployer(c)) return null; const pk = x.pack_id ? I.packs.find((p) => p.id === x.pack_id) : (c.billing === 'pack' ? ipState(c.id).pack : null); if (pk) return pk.sessions_total ? (num(pk.price) || 0) / pk.sessions_total : 0; return ipPerSess(c) ? ipPrice(c, x) : 0; };
return months.map((m) => {
const det = {}; let pres = 0, plan = 0, n = 0, np = 0;
I.sessions.filter((x) => k7(x.session_date) === k7(m) && (x.status === 'done' || x.status === 'planned')).forEach((x) => {
const c = I.clients.find((y) => y.id === x.client_id); const v = unit(c, x); if (v == null) return;
const d = det[c.id] = det[c.id] || { name: c.name, n: 0, np: 0, v: 0, vp: 0, u: v };
if (x.status === 'done') { d.n++; d.v += v; pres += v; n++; } else { d.np++; d.vp += v; plan += v; np++; }
});
const pays = C.pay.pays.filter((p) => k7(p.month) === k7(m) && p.status !== 'Annulé');
const dist = pays.reduce((a, p) => a + (num(p.amount_eur) || 0), 0);
const dd = {}; pays.forEach((p) => { const st = (C.students || []).find((x) => x.id === p.student_id); const nm = st ? (st.nickname || st.first_name || 'Élève') : 'Élève'; dd[nm] = (dd[nm] || 0) + (num(p.amount_eur) || 0); });
return { m, pres, dist, plan, n, np, tot: pres + dist, det: Object.values(det), dd };
});
}
function valChart() {
const C = S.coach; const sel = C.payMonth || curMonth(); const small = window.innerWidth < 640; const N = small ? 6 : 12; const fs = small ? 17 : 11; const k7 = (d) => String(d || '').slice(0, 7);
const months = [...Array(N)].map((_, i) => addMonth(curMonth(), -(N - 1) + i)); const data = valData(months); const isCur = (m) => k7(m) === k7(curMonth());
const max = Math.max(50, ...data.map((d) => d.tot + (isCur(d.m) ? d.plan : 0))); const step = max > 1000 ? 500 : max > 400 ? 100 : 50; const top = Math.ceil(max / step) * step;
const W = 760, H = 260, L = 44, R = 8, T = 22, B = 30; const cw = (W - L - R) / N; const bw = Math.min(38, cw * 0.62); const y = (v) => T + (H - T - B) * (1 - v / top);
const grid = [...Array(Math.floor(top / step) + 1)].map((_, i) => { const v = i * step; return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,${v ? .07 : .18})"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="${fs}" fill="rgba(255,255,255,.45)">${fmt(v)}</text>`; }).join('');
const bars = data.map((d, i) => { const x = L + i * cw + (cw - bw) / 2; const cur = k7(d.m) === k7(sel); const pl = isCur(d.m) ? d.plan : 0; const topv = d.tot + pl;
return `<g data-act="pay-month-set" data-m="${d.m}" style="cursor:pointer"><rect x="${L + i * cw}" y="${T}" width="${cw}" height="${H - T - B}" fill="${cur ? 'rgba(184,166,255,.08)' : 'transparent'}"/>${d.dist ? `<rect x="${x}" y="${y(d.dist)}" width="${bw}" height="${y(0) - y(d.dist)}" rx="3" fill="#B8A6FF"/>` : ''}${d.pres ? `<rect x="${x}" y="${y(d.dist + d.pres)}" width="${bw}" height="${y(0) - y(d.pres)}" rx="3" fill="#6FD3A0"/>` : ''}${pl ? `<rect x="${x + 1}" y="${y(topv) + 1}" width="${bw - 2}" height="${y(0) - y(pl) - 2}" rx="3" fill="rgba(111,211,160,.18)" stroke="#6FD3A0" stroke-dasharray="4 3"/>` : ''}${topv ? `<text x="${x + bw / 2}" y="${y(topv) - 6}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#fff">${fmt(Math.round(d.tot))}${pl ? `<tspan fill="#6FD3A0" font-weight="400"> +${fmt(Math.round(pl))}</tspan>` : ''}</text>` : ''}<text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle" font-size="${fs}" fill="${cur ? '#B8A6FF' : 'rgba(255,255,255,.55)'}" font-weight="${cur ? 700 : 400}">${monthShort(d.m)}</text></g>`; }).join('');
const cur = data.find((d) => k7(d.m) === k7(sel)) || valData([sel])[0]; const prev = valData([addMonth(sel, -1)])[0];
const mName = (m) => new Date(m + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'long' }); const live = isCur(sel);
const proj = cur.tot + (live ? cur.plan : 0); const ev = prev.tot > 0 ? Math.round((proj - prev.tot) / prev.tot * 100) : null;
const cmp = ev == null ? '' : `<small class="${ev >= 0 ? 'c-green' : 'c-red'}">${live && cur.plan ? 'Avec les séances prévues : ' : ''}${ev >= 0 ? '+' : ''}${ev} % vs ${mName(prev.m)} (${eur(Math.round(prev.tot))})</small>`;
const rows = cur.det.map((d) => `<div class="row between val-row"><span class="t-14">${esc(d.name)} <span class="c-muted">· ${d.n} séance${d.n > 1 ? 's' : ''} × ${eur(d.u)}${d.np && live ? ` <span class="c-green">+ ${d.np} prévue${d.np > 1 ? 's' : ''}</span>` : ''}</span></span><strong class="t-14">${eur(Math.round(d.v))}</strong></div>`).join('')
+ Object.entries(cur.dd).map(([nm, v]) => `<div class="row between val-row"><span class="t-14">${esc(nm)} <span class="c-muted">· suivi à distance</span></span><strong class="t-14">${eur(Math.round(v))}</strong></div>`).join('');
return `<div class="card"><div class="col" style="gap:2px"><h2 style="margin:0">📈 Valeur réalisée par mois</h2><span class="t-13 c-muted" style="line-height:1.45">Ce que ton travail du mois a rapporté : chaque séance faite compte le mois où elle a eu lieu, même si elle a été payée un autre mois (un pack payé d’avance est réparti sur ses séances). L’argent réellement reçu est dans « Encaissé par mois » plus bas.</span></div>
<div class="sd-stats"><div><span>${esc(mName(sel))}${live ? ' · en cours' : ''}</span><strong>${eur(Math.round(cur.tot))}</strong>${live && cur.plan ? `<small class="c-muted">+ ${eur(Math.round(cur.plan))} prévus → ${eur(Math.round(proj))}</small>` : ''}${cmp}</div><div><span>Présentiel</span><strong>${eur(Math.round(cur.pres))}</strong><small class="c-muted">${cur.n} séance${cur.n > 1 ? 's' : ''} faite${cur.n > 1 ? 's' : ''}</small></div><div><span>Distanciel</span><strong>${eur(Math.round(cur.dist))}</strong></div></div>
<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Valeur réalisée par mois">${grid}${bars}</svg>
<div class="row" style="gap:16px;flex-wrap:wrap"><span class="t-12 c-muted"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#6FD3A0;margin-right:6px"></span>Présentiel</span><span class="t-12 c-muted"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#B8A6FF;margin-right:6px"></span>Distanciel</span><span class="t-12 c-muted"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;border:1px dashed #6FD3A0;margin-right:6px"></span>Prévu ce mois-ci</span><span class="t-12 c-muted">Touche un mois pour son détail · KeepCool non compté</span></div>
${rows ? `<div class="col" style="gap:6px"><span class="t-13 t-strong">Détail de ${esc(mName(sel))}</span>${rows}</div>` : ''}</div>`;
}
function viewIpPayCard(r) {
const st = r.left > 0.005 ? (r.got > 0 ? 'part' : 'due') : 'ok';
const tag = { ok: '<span class="tag done">Payé ✓</span>', part: '<span class="tag run">Partiel</span>', due: '<span class="tag pain">À payer</span>' }[st];
const body = r.kind === 'session'
? `<div class="pay-list">${r.ses.map((x) => `<div class="row between pay-line"><span class="t-14">Séance du ${new Date(x.session_date + 'T12:00:00').toLocaleDateString('fr-FR')} · <strong>${eur(ipPrice(r.c, x))}</strong>${x.paid && x.paid_on ? ` <span class="c-muted">· payée le ${new Date(x.paid_on + 'T12:00:00').toLocaleDateString('fr-FR')}</span>` : ''}</span><button class="btn small ${x.paid ? 'green' : 'dark'}" data-act="ip-sess-pay" data-id="${x.id}">${x.paid ? 'Payée ✓' : '<span class="c-red">À régler</span>'}</button></div>`).join('')}</div>${r.ses.some((x) => !x.paid) ? `<button class="btn green small" data-act="ip-pay-month" data-id="${r.c.id}" style="align-self:flex-start">Tout marquer payé</button>` : ''}`
: `<div class="pay-list">${r.packs.map((p) => `<div class="row between pay-line" style="gap:8px;flex-wrap:wrap"><span class="t-14">Pack de ${p.sessions_total} séances <span class="c-muted">· créé le ${new Date(String(p.created_at).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR')}${p.paid && p.paid_on ? ' · payé le ' + new Date(p.paid_on + 'T12:00:00').toLocaleDateString('fr-FR') : ''}</span></span><span class="row" style="gap:8px;align-items:center"><label class="pay-price t-12 c-muted">Prix <input class="input" data-ip-pack-price="${p.id}" inputmode="decimal" value="${p.price != null ? fmt(num(p.price)) : ''}" placeholder="0"> €</label><button class="btn small ${p.paid ? 'green' : 'dark'}" data-act="ip-pack-toggle" data-id="${p.id}">${p.paid ? 'Payé ✓' : '<span class="c-red">À régler</span>'}</button></span></div>`).join('')}</div>`;
const sub = r.kind === 'session' ? `À la séance · ${r.ses.length} séance${r.ses.length > 1 ? 's' : ''} ce mois-ci · ${eur(r.got)} payés sur ${eur(r.exp)}` : `Pack de séances${r.exp ? ` · ${eur(r.got)} payés sur ${eur(r.exp)}` : ' · indique le prix du pack'}`;
return `<div class="card pay-card"><div class="row between" style="gap:10px;flex-wrap:wrap"><span class="col"><span class="t-17 t-strong">${esc(r.c.name)} <span class="tag todo" style="vertical-align:middle">Présentiel</span>${(() => { const m = S.coach.payMonth || curMonth(); const d = valData([m])[0].det.find((x) => x.name === r.c.name); const v = d ? d.v : 0; const n = d ? d.n : 0; return ` <span class="val-pill" title="Valeur des séances faites ce mois-ci">${eur(Math.round(v))}<small> · ${n} séance${n > 1 ? 's' : ''} en ${new Date(m + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'long' })}</small></span>`; })()}</span><span class="t-13 c-muted">${sub}${r.left > 0.005 ? ` · reste <strong class="c-red">${eur(r.left)}</strong>` : ''}</span></span>${tag}</div>${r.exp > 0 ? `<div class="ip-bar"><i style="width:${Math.min(100, Math.round(r.got / r.exp * 100))}%;${st === 'ok' ? 'background:linear-gradient(90deg,#4FB884,#9FE3BC)' : ''}"></i></div>` : ''}${body}</div>`;
}
function viewPayments() {
const C = S.coach; const P = C.pay; const head = '<div class="head"><span class="kicker">Espace coach · visible uniquement par toi</span><h1>Paiements</h1></div>';
if (!P) return `<div class="screen">${head}<div class="boot" style="min-height:160px"><div class="spinner"></div></div></div>`;
const m = C.payMonth || curMonth();
const rows = C.students.map((s) => ({ s, ...payState(s.id, m) }));
const ipRows = ipPayRows(m);
const exp = rows.reduce((a, r) => a + r.price, 0) + ipRows.reduce((a, r) => a + r.exp, 0), got = rows.reduce((a, r) => a + Math.min(r.paid, r.price > 0 ? r.paid : r.paid), 0) + ipRows.reduce((a, r) => a + r.got, 0), left = rows.reduce((a, r) => a + r.left, 0) + ipRows.reduce((a, r) => a + Math.max(0, r.left), 0);
const tag = { ok: '<span class="tag done">Payé ✓</span>', part: '<span class="tag run">Partiel</span>', due: '<span class="tag pain">À payer</span>', free: '<span class="tag todo">Gratuit</span>' };
const today = isoDay(new Date());
const hist = [...Array(6)].map((_, i) => addMonth(curMonth(), -5 + i));
return `<div class="screen">${head}
<div class="row between" style="gap:10px;flex-wrap:wrap"><span class="row" style="gap:8px"><button class="icon-btn" data-act="pay-month" data-k="-1" aria-label="Mois précédent">‹</button><span class="t-17 t-strong" style="min-width:170px;text-align:center;text-transform:capitalize">${monthFr(m)}</span><button class="icon-btn" data-act="pay-month" data-k="1" aria-label="Mois suivant">›</button>${m !== curMonth() ? '<button class="link-btn" data-act="pay-month" data-k="0">Revenir au mois en cours</button>' : ''}</span></div>
<div class="sd-stats pay-tot"><div><span>Attendu</span><strong>${eur(exp)}</strong></div><div><span>Encaissé</span><strong class="c-green">${eur(got)}</strong></div><div><span>Reste à encaisser</span><strong class="${left > 0 ? 'c-red' : ''}">${eur(left)}</strong></div></div>
${rows.map((r) => `<div class="card pay-card">
<div class="row between" style="gap:10px;flex-wrap:wrap"><span class="col"><span class="t-17 t-strong">${esc(r.s.nickname)}</span><span class="t-13 c-muted">${r.st === 'free' ? 'Suivi gratuit' : `${eur(r.paid)} payés sur ${eur(r.price)}${r.left > 0 ? ` · reste <strong class="c-red">${eur(r.left)}</strong>` : ''}`}</span></span>
<span class="row" style="gap:8px;align-items:center">${tag[r.st]}<label class="pay-price t-12 c-muted">Tarif / mois <input class="input" data-pay-price="${r.s.id}" inputmode="decimal" value="${r.price ? fmt(r.price) : '0'}"> €</label></span></div>
${r.price > 0 ? `<div class="ip-bar"><i style="width:${Math.min(100, Math.round(r.paid / r.price * 100))}%;${r.st === 'ok' ? 'background:linear-gradient(90deg,#4FB884,#9FE3BC)' : ''}"></i></div>` : ''}
${r.list.length ? `<div class="pay-list">${r.list.map((p) => `<div class="row between pay-line"><span class="t-14"><strong>${eur(p.amount_eur)}</strong> <span class="c-muted">· ${new Date(p.paid_on + 'T12:00:00').toLocaleDateString('fr-FR')}${p.method ? ' · ' + esc(p.method) : ''}${p.note ? ' · ' + esc(p.note) : ''}</span></span><button class="icon-btn" data-act="pay-del" data-id="${p.id}" aria-label="Supprimer ce paiement">✕</button></div>`).join('')}</div>` : ''}
${r.st === 'free' && !r.list.length ? '' : `<div class="row pay-add" style="gap:8px;flex-wrap:wrap;align-items:flex-end">
<label class="field" style="flex:0 0 110px">Montant (€)<input class="input" id="pa-amt-${r.s.id}" inputmode="decimal" placeholder="${r.left > 0 ? fmt(r.left) : ''}"></label>
<label class="field" style="flex:0 0 160px">Payé le<input class="input" type="date" id="pa-date-${r.s.id}" value="${today}"></label>
<label class="field" style="flex:0 0 150px">Moyen<select class="input" id="pa-meth-${r.s.id}">${['Virement', 'Espèces', 'Lydia', 'PayPal', 'Carte', 'Chèque', 'Autre'].map((x) => `<option>${x}</option>`).join('')}</select></label>
<label class="field grow" style="min-width:140px">Note<input class="input" id="pa-note-${r.s.id}" placeholder="facultatif"></label>
<button class="btn primary small" data-act="pay-add" data-id="${r.s.id}" style="height:46px">+ Ajouter</button>
</div>`}
</div>`).join('')}
${ipRows.length ? `<span class="section-label">Présentiel</span>${ipRows.map(viewIpPayCard).join('')}` : ''}
<div class="card"><h2>Historique (6 derniers mois)</h2><div class="ed-table-wrap"><table class="pay-hist"><thead><tr><th>Élève</th>${hist.map((h) => `<th>${monthShort(h)}</th>`).join('')}</tr></thead><tbody>${C.students.map((s) => `<tr><td>${esc(s.nickname)}</td>${hist.map((h) => { const x = payState(s.id, h); const first = C.pay.pays.filter((p) => p.student_id === s.id).map((p) => p.month).sort()[0] || curMonth(); if (h < first && !x.list.length) return '<td class="pay-h"><span class="c-muted">—</span></td>'; return `<td class="pay-h ${x.st}">${x.st === 'free' ? '—' : `${eur(x.paid)}<small> / ${eur(x.price)}</small>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><span class="t-12 c-muted">« — » : mois avant le début du suivi des paiements. Le tarif affiché pour les mois passés est le tarif actuel.</span></div>
${valChart()}
${payChart()}
</div>`;
}
const PAY_ACT = {
'pay-month-set'(el) { S.coach.payMonth = el.dataset.m; render(); window.scrollTo(0, 0); },
'pay-month'(el) { const C = S.coach; const k = parseInt(el.dataset.k, 10); C.payMonth = k === 0 ? curMonth() : addMonth(C.payMonth || curMonth(), k); render(); },
async 'pay-add'(el) {
const C = S.coach; const id = el.dataset.id; const m = C.payMonth || curMonth(); const g = (k) => (document.getElementById(`pa-${k}-${id}`) || {}).value || '';
const a = num(g('amt')); if (!(a > 0)) { toast('Indique un montant.', true); return; }
const row = { student_id: id, month: m, amount_eur: Math.round(a * 100) / 100, paid_on: g('date') || isoDay(new Date()), method: g('meth') || null, note: g('note').trim() || null };
el.disabled = true;
try { const r = await q(sb.from('payments').insert(row).select('*').single()); C.pay.pays.unshift(r || row); const st = payState(id, m); toast(st.st === 'ok' ? 'Paiement ajouté · mois réglé ✓' : `Paiement ajouté · reste ${eur(st.left)}`); render(); } catch (e) { el.disabled = false; }
},
async 'pay-del'(el) {
const C = S.coach; const p = C.pay.pays.find((x) => x.id === el.dataset.id); if (!p) return;
if (!confirm(`Supprimer le paiement de ${eur(p.amount_eur)} du ${new Date(p.paid_on + 'T12:00:00').toLocaleDateString('fr-FR')} ?`)) return;
try { await q(sb.from('payments').delete().eq('id', p.id)); C.pay.pays = C.pay.pays.filter((x) => x !== p); toast('Paiement supprimé'); render(); } catch (e) { /* toast */ }
}
};
document.addEventListener('change', (ev) => {
const t = ev.target; if (!t.matches || !t.matches('[data-pay-price]')) return;
const C = S.coach; const id = t.dataset.payPrice; const v = t.value.trim() === '' ? 0 : num(t.value);
if (!(v >= 0)) { toast('Tarif invalide.', true); return; }
q(sb.from('billing_plans').upsert({ student_id: id, monthly_price: v, updated_at: new Date().toISOString() }, { onConflict: 'student_id' })).then(() => { const pl = C.pay.plans.find((p) => p.student_id === id); if (pl) pl.monthly_price = v; else C.pay.plans.push({ student_id: id, monthly_price: v }); toast('Tarif enregistré'); render(); }).catch(() => {});
});
const COACH2_ACT = {
...SD_ACT,
...PAY_ACT,
...IP_ACT,
async 'todo-go'(el) { if (el.dataset.wr) { openWeekRecap(el.dataset.stu, el.dataset.wr); return; } if (el.dataset.ds) { openSessDetail({ ds: el.dataset.ds }); return; } if (el.dataset.stu) S.coach.stu = el.dataset.stu; S.coach.detail = null; await ACT.go({ dataset: { to: el.dataset.to } }); },
async 'todo-seen'() { store.set('lac_coach_seen', nowIso()); S.coach.todo = null; render(); await loadTodo(); render(); },
'ed-tab'(el) { const C = S.coach; C.edTab = el.dataset.v; if (C.edTab === 'progs' && !C.ptpls) loadProgTemplates(); if (C.edTab !== 'progs' && C.ed && C.ed.tpl) { C.ed = null; loadEditor(); } render(); },
...PTPL_ACT,
async 'ed-apply-sug'(el) {
const x = edLine(el.dataset.id); if (!x) return; const v = fmt(Number(el.dataset.v));
try { await q(sb.from('planned_lines').update({ imposed_load: v }).eq('id', x.l.id)); x.l.imposed_load = v; render(); edSaved(true); } catch (e) { /* toast */ }
},
async 'ed-apply-all'() {
const list = allSuggestions(); if (!list.length) { toast('Aucune charge à mettre à jour.'); return; }
if (!confirm(`Appliquer ${list.length} charge${list.length > 1 ? 's' : ''} proposée${list.length > 1 ? 's' : ''} ?`)) return;
try { await Promise.all(list.map((s) => q(sb.from('planned_lines').update({ imposed_load: fmt(s.load) }).eq('id', s.l.id)))); list.forEach((s) => { s.l.imposed_load = fmt(s.load); }); toast('Charges appliquées'); render(); } catch (e) { /* toast */ }
},
async 'ed-schedule'() {
const ed = S.coach.ed; const p = ed.progs.find((x) => x.id === ed.pid);
const inp = document.getElementById('ed-sched'); const v = inp && inp.value;
if (!v) { toast('Choisis la date et l’heure de publication.', true); return; }
const at = new Date(v); if (isNaN(at) || at <= new Date()) { toast('Choisis une date dans le futur.', true); return; }
try { await q(sb.from('programs').update({ publish_at: at.toISOString() }).eq('id', p.id)); p.publish_at = at.toISOString(); toast('Publication programmée le ' + dtFr(at)); render(); } catch (e) { /* toast */ }
},
async 'ed-unschedule'() {
const ed = S.coach.ed; const p = ed.progs.find((x) => x.id === ed.pid);
try { await q(sb.from('programs').update({ publish_at: null }).eq('id', p.id)); p.publish_at = null; toast('Programmation annulée'); render(); } catch (e) { /* toast */ }
},
async 'ed-new-all'() {
const C = S.coach;
const progs = await q(sb.from('programs').select('id,student_id,week_label,week_order,block_week,cycle_len,status,publish_at').in('student_id', C.students.map((s) => s.id)).eq('archived', false).order('week_order', { ascending: false }), true).catch(() => null);
if (!progs) return;
const plan = C.students.map((s) => { const mine = progs.filter((p) => p.student_id === s.id); const last = mine[0]; return { s, last, skip: last && weekStatus(last).key !== 'pub', label: last ? nextLabel(last.week_label) : 'W1', order: (last ? last.week_order : 0) + 1 }; });
const todo = plan.filter((x) => !x.skip);
if (!todo.length) { toast('Chaque élève a déjà un brouillon ou une semaine programmée.'); return; }
const msg = 'Créer un brouillon pour :\n' + todo.map((x) => `• ${x.s.nickname} : ${x.label}${x.last ? ' (copie de ' + x.last.week_label + ')' : ' (vide)'}`).join('\n') + (plan.some((x) => x.skip) ? '\n\nDéjà prêt (ignoré) : ' + plan.filter((x) => x.skip).map((x) => x.s.nickname).join(', ') : '');
if (!confirm(msg)) return;
toast('Création des brouillons…');
try { for (const x of todo) { if (progs.some((p) => p.student_id === x.s.id && norm(p.week_label) === norm(x.label))) continue; await copyProgram(x.s.id, x.last, x.label, x.order, nextBlock(x.last), cycLen(x.last), null, true); } toast(`${todo.length} brouillon${todo.length > 1 ? 's' : ''} créé${todo.length > 1 ? 's' : ''}`); }
catch (e) { /* toast */ }
C.ed = null; await loadEditor();
},
async 'lib-add'() {
const name = (prompt('Nom de l’exercice :') || '').trim(); if (!name) return;
if (libFind(name)) { toast('Cet exercice est déjà dans la bibliothèque.', true); return; }
try { const r = await q(sb.from('exercises').insert({ name }).select('*').single()); S.coach.lib.push(r); S.coach.lib.sort((a, b) => a.name.localeCompare(b.name, 'fr')); render(); } catch (e) { /* toast */ }
},
async 'lib-del'(el) {
const C = S.coach; const x = C.lib.find((r) => r.id === el.dataset.id); if (!x) return;
if (!confirm(`Retirer « ${x.name} » de la bibliothèque ? Tes programmes ne changent pas.`)) return;
try { await q(sb.from('exercises').delete().eq('id', x.id)); C.lib = C.lib.filter((r) => r !== x); render(); } catch (e) { /* toast */ }
},
async 'lib-import'() {
const C = S.coach;
const progs = await q(sb.from('programs').select('id').in('student_id', C.students.map((s) => s.id)), true).catch(() => []);
const ss = progs.length ? await q(sb.from('planned_sessions').select('id').in('program_id', progs.map((p) => p.id)), true).catch(() => []) : [];
const lines = ss.length ? await q(sb.from('planned_lines').select('exercise,tempo,rest,video_url,is_strength').in('session_id', ss.map((s) => s.id)), true).catch(() => []) : [];
const groups = {};
lines.forEach((l) => { const k = norm(l.exercise); if (!k || libFind(l.exercise)) return; (groups[k] = groups[k] || { name: String(l.exercise).trim(), rows: [] }).rows.push(l); });
const mode = (rows, f) => { const c = {}; rows.forEach((r) => { if (r[f] != null && r[f] !== '') c[r[f]] = (c[r[f]] || 0) + 1; }); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] : null; };
const rows = Object.values(groups).map((g) => ({ name: g.name, tempo: mode(g.rows, 'tempo'), rest: mode(g.rows, 'rest'), video_url: mode(g.rows, 'video_url'), is_strength: g.rows.filter((r) => r.is_strength).length > g.rows.length / 2 }));
if (!rows.length) { toast('Rien de nouveau à importer.'); return; }
if (!confirm(`Ajouter ${rows.length} exercice${rows.length > 1 ? 's' : ''} à ta bibliothèque, avec leurs réglages les plus utilisés ?`)) return;
try { const ins = await q(sb.from('exercises').insert(rows).select('*')); C.lib = C.lib.concat(ins || []).sort((a, b) => a.name.localeCompare(b.name, 'fr')); toast(`${rows.length} exercices importés`); render(); } catch (e) { /* toast */ }
},
async 'tpl-save'(el) {
const s = edSess(el.dataset.id); if (!s) return;
const name = (prompt('Nom du modèle :', s.name) || '').trim(); if (!name) return;
const lines = s.lines.map((l) => { const o = lineCopy(l, null, l.position); delete o.session_id; return o; });
try { const t = await q(sb.from('session_templates').insert({ name, warmup: s.warmup || null, lines }).select('*').single()); S.coach.tpls.push(t); toast(`Modèle « ${name} » enregistré`); } catch (e) { /* toast */ }
},
async 'tpl-del'(el) {
const C = S.coach; const t = C.tpls.find((x) => x.id === el.dataset.id); if (!t) return;
if (!confirm(`Supprimer le modèle « ${t.name} » ?`)) return;
try { await q(sb.from('session_templates').delete().eq('id', t.id)); C.tpls = C.tpls.filter((x) => x !== t); render(); } catch (e) { /* toast */ }
},
'qr-use'(el) { const t = (S.coach.qr || []).find((x) => x.id === el.dataset.id); const i = document.getElementById('cmsg-in'); if (t && i) { i.value = i.value ? i.value.trim() + ' ' + t.body : t.body; i.focus(); } },
async 'qr-save'() {
const i = document.getElementById('cmsg-in'); const body = i ? i.value.trim() : '';
if (!body) { toast('Écris d’abord le message à garder comme réponse rapide.', true); return; }
try { const r = await q(sb.from('quick_replies').insert({ body }).select('*').single()); S.coach.qr.push(r); render(); const n = document.getElementById('cmsg-in'); if (n) n.value = body; toast('Réponse rapide enregistrée'); } catch (e) { /* toast */ }
},
async 'qr-del'(el) {
const C = S.coach; const t = C.qr.find((x) => x.id === el.dataset.id); if (!t) return;
if (!confirm('Supprimer cette réponse rapide ?')) return;
try { await q(sb.from('quick_replies').delete().eq('id', t.id)); C.qr = C.qr.filter((x) => x !== t); render(); } catch (e) { /* toast */ }
}
};
async function applyTemplate(tid) {
const ed = S.coach.ed; const t = (S.coach.tpls || []).find((x) => x.id === tid); if (!t || !ed) return;
try {
const s = await q(sb.from('planned_sessions').insert({ program_id: ed.pid, name: t.name, position: ed.sessions.length + 1, warmup: t.warmup || null }).select('id,program_id,name,position,warmup').single());
const rows = (t.lines || []).map((l, i) => Object.assign({}, l, { session_id: s.id, position: i + 1 }));
const lines = rows.length ? await q(sb.from('planned_lines').insert(rows).select('*')) : [];
ed.sessions.push({ ...s, done: false, lines: (lines || []).sort((a, b) => a.position - b.position) });
toast(`Séance « ${t.name} » ajoutée depuis le modèle`); render();
} catch (e) { /* toast */ }
}
async function saveStep(v) {
const C = S.coach; const step = num(v); if (!step || !C.me || !C.me.id) return;
try { await q(sb.from('coaches').update({ load_step: step }).eq('id', C.me.id)); C.me.load_step = step; toast(`Pas de progression : ${fmt(step)} kg`); render(); } catch (e) { /* toast */ }
}
/* ---------- données coach ---------- */
async function loadCoach() {
const C = S.coach; loadRecapBgSetting().then(render);
const [stus, rems, sess, msgs] = await Promise.all([
q(sb.from('students').select('id,nickname,first_name,effort_scale').order('nickname')),
q(sb.from('v_coach_remarks').select('*').order('created_at', { ascending: false }).limit(30), true).catch(() => []),
q(sb.from('v_coach_sessions').select('*').order('last_activity', { ascending: false }).limit(20), true).catch(() => []),
q(sb.from('messages').select('id,student_id,author,body,created_at,read_at').order('created_at', { ascending: true }).limit(1000), true).catch(() => [])
]);
C.students = stus || []; C.remarks = rems || []; C.sessions = sess || [];
C.threads = {}; (msgs || []).forEach((m) => (C.threads[m.student_id] = C.threads[m.student_id] || []).push(m));
if (!C.stu && C.students[0]) C.stu = C.students[0].id;
await loadCoachExtras();
await loadTodo().catch((e) => { console.error(e); C.todo = { since: nowIso(), items: [] }; });
loadWatch().catch((e) => { console.error(e); C.watch = []; render(); });
}
async function loadCoachDetail() {
const C = S.coach; const id = C.stu; if (!id) return;
C.detail = null; render();
const prog = (await q(sb.from('programs').select('id,week_label,week_order,block_week,cycle_len,status,coach_message,publish_at').eq('student_id', id).eq('archived', false).order('week_order', { ascending: false }).limit(1)))[0] || null;
const since = new Date(Date.now() - 7 * 864e5);
const [summary, records, logs, photos, orm, allRec, wks] = await Promise.all([
prog ? q(sb.from('v_session_summary').select('*').eq('student_id', id).eq('week_order', prog.week_order).order('position'), true).catch(() => []) : [],
q(sb.from('v_records').select('exercise,best_load,best_reps').eq('student_id', id).order('best_load', { ascending: false }).limit(6), true).catch(() => []),
q(sb.from('bodyweights').select('weight').eq('student_id', id).gte('day', isoDay(since)), true).catch(() => []),
q(sb.from('photo_checks').select('*').eq('student_id', id).order('week_start', { ascending: false }).limit(150), true).catch(() => []),
q(sb.from('one_rm').select('*').eq('student_id', id).order('tested_on', { ascending: false }), true).catch(() => []),
q(sb.from('v_records').select('exercise').eq('student_id', id), true).catch(() => []),
q(sb.from('programs').select('id,week_label,week_order,block_week,cycle_len,status').eq('student_id', id).eq('archived', false).order('week_order', { ascending: false }).limit(24), true).catch(() => [])
]);
await signPhotos((photos || []).filter((r) => r.week_start === (photos[0] || {}).week_start));
const ws = (logs || []).map((l) => num(l.weight)).filter((v) => v != null);
if (C.stu !== id) return;
C.photoWeek = null;
C.detail = { weeks: wks || [], prog, summary: summary || [], records: records || [], photos: photos || [], oneRm: orm || [], exNames: [...new Set((allRec || []).map((r) => r.exercise).concat((orm || []).map((r) => r.exercise)))].sort((a, b) => a.localeCompare(b, 'fr')), avgW: ws.length ? fmt(ws.reduce((a, b) => a + b, 0) / ws.length, 1) + ' kg' : '' };
render();
}
async function markRead() {
const C = S.coach; const th = C.threads[C.stu] || [];
if (!th.some((m) => m.author === 'student' && !m.read_at)) return;
const now = new Date().toISOString();
await q(sb.from('messages').update({ read_at: now }).eq('student_id', C.stu).eq('author', 'student').is('read_at', null), true).catch(() => null);
th.forEach((m) => { if (m.author === 'student' && !m.read_at) m.read_at = now; });
}
/* ---------- actions séance ---------- */
async function ensureDoneSession(sess) {
if (S.done[sess.id]) return S.done[sess.id];
let id = null;
if (navigator.onLine) { const r = await tryDb(sb.rpc('start_session', { p_planned_session: sess.id })); if (!r.error) id = r.data; else if (!isNet(r.error)) { toast('Problème de connexion, réessaie.', true); throw r.error; } }
if (!id) { id = tmpId(); OQ.push({ k: 'start', ps: sess.id, tmp: id }); oqSave(); }
const ds = { id, planned_session_id: sess.id, performed_at: new Date().toISOString(), duration_s: null, tonnage_kg: null, final_note: null };
S.done[sess.id] = ds; S.sets[id] = S.sets[id] || []; S.remarks[id] = S.remarks[id] || [];
return ds;
}
async function startSession(id, form) {
const sess = sessById(id); if (!sess) return;
try {
const ds = await ensureDoneSession(sess);
if (form) { ds.readiness = form; dbUpdate('done_sessions', ds.id, { readiness: form }).catch(() => null); }
const firstTodo = sess.ex.findIndex((e) => e.sets.some((s) => !s.doneRow));
S.run = { psId: sess.id, dsId: ds.id, start: Date.now(), fin: {} };
store.set('lac_run', S.run);
S.selEx = firstTodo < 0 ? 0 : firstTodo; S.bilan = null; S.screen = 'seance';
keepAwake(true); unlockAudio(); render(); startTicker(); window.scrollTo(0, 0);
} catch (e) { /* toast déjà affiché */ }
}
function viewFormAsk() {
const sess = sessById(S.formAsk) || {};
return `<div class="form-ask" role="dialog" aria-modal="true" aria-label="État de forme"><div class="form-card">
<span class="kicker">Avant de commencer · ${esc(sess.name || '')}</span>
<h2>Comment tu te sens aujourd’hui ?</h2>
<span class="t-13 c-muted">Ton état de forme, de 1 (épuisé) à 10 (au top).</span>
<div class="form-grid">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button class="form-n" data-act="form-pick" data-v="${n}" style="--h:${Math.round((n - 1) * 13)}">${n}</button>`).join('')}</div>
<div class="row between"><button class="link-btn" data-act="form-close">Annuler</button><button class="link-btn c-muted" data-act="form-pick" data-v="">Passer</button></div>
</div></div>`;
}
function viewDiffAsk() {
const sess = sessById(S.run.psId) || {};
return `<div class="form-ask" role="dialog" aria-modal="true" aria-label="Difficulté de la séance"><div class="form-card">
<span class="kicker">Fin de séance · ${esc(sess.name || '')}</span>
<h2>C’était dur comment ?</h2>
<span class="t-13 c-muted">Difficulté de la séance, de 1 (très facile) à 10 (maximale).</span>
<div class="form-grid">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button class="form-n" data-act="diff-pick" data-v="${n}" style="--h:${Math.round((10 - n) * 13)}">${n}</button>`).join('')}</div>
<div class="row between"><button class="link-btn" data-act="diff-close">Continuer la séance</button><button class="link-btn c-muted" data-act="diff-pick" data-v="">Passer</button></div>
</div></div>`;
}
const diffTxt = (v) => (v ? `Difficulté ${v}/10` : '');
const formTxt = (v) => (v ? `Forme ${v}/10` : '');
function readSetInputs(key) {
const el = document.querySelector(`[data-set="${CSS.escape(key)}"]`);
if (!el) return S.vals[key] || {};
const v = { kg: el.querySelector('[data-v="kg"]').value.trim(), reps: el.querySelector('[data-v="reps"]').value.trim(), eff: el.querySelector('[data-v="eff"]').value };
S.vals[key] = v; return v;
}
function findSet(sess, key) { for (const e of sess.ex) { const i = e.sets.findIndex((s) => s.key === key); if (i >= 0) return { e, s: e.sets[i], i }; } return null; }
async function saveSet(sess, e, s, i, v, silent) {
const info = setInfo(sess, e, s, i);
const kg = num(v.kg) != null ? num(v.kg) : (info.imposed != null ? info.imposed : (info.proposed != null ? info.proposed : (info.last ? num(info.last.load_kg) : null)));
const reps = num(v.reps) != null ? Math.round(num(v.reps)) : info.planReps != null ? info.planReps : (info.last && info.last.reps != null ? info.last.reps : (num(firstInt(s.line && s.line.reps)) || null));
if (reps == null) { if (!silent) toast('Indique le nombre de répétitions.', true); return false; }
const ds = await ensureDoneSession(sess);
const row = { done_session_id: ds.id, planned_line_id: s.line ? s.line.id : null, exercise: e.name, set_number: s.sn, load_kg: kg, reps, effort: v.eff ? String(v.eff).replace('.', ',') : null };
let saved = null;
if (!isTmp(ds.id) && navigator.onLine) { const r = await tryDb(sb.from('done_sets').insert(row).select('id,done_session_id,planned_line_id,exercise,set_number,load_kg,reps,effort,failed,logged_at').single()); if (!r.error) saved = r.data; else if (!isNet(r.error)) { toast('Problème de connexion, réessaie.', true); throw r.error; } }
if (!saved) { saved = { ...row, id: tmpId(), failed: false, logged_at: new Date().toISOString() }; OQ.push({ k: 'set', row, tmp: saved.id }); oqSave(); }
S.sets[ds.id].push(saved); s.doneRow = saved;
S.vals[s.key] = { kg: kg == null ? '' : fmt(kg), reps: String(reps), eff: saved.effort || '' };
return true;
}
async function toggleSet(key) {
const sess = sessById(S.run ? S.run.psId : S.selSession); if (!sess) return;
const f = findSet(sess, key); if (!f || S.busy[key]) return;
const v = readSetInputs(key);
S.busy[key] = true; render();
try {
if (f.s.doneRow) {
await dbDelSet(f.s.doneRow.id);
const ds = S.done[sess.id];
S.sets[ds.id] = S.sets[ds.id].filter((x) => x.id !== f.s.doneRow.id);
f.s.doneRow = null;
if (f.s.extra) f.e.sets.splice(f.i, 1);
} else {
const ok = await saveSet(sess, f.e, f.s, f.i, v);
if (ok) { checkPR(f.e.name, f.s.doneRow); startRest(f.e); }
}
} catch (e) { /* toast déjà affiché */ }
S.busy[key] = false; render();
}
async function updateDoneSet(key) {
const sess = sessById(S.run ? S.run.psId : S.selSession); if (!sess) return;
const f = findSet(sess, key); if (!f || !f.s.doneRow) return;
const v = readSetInputs(key);
const patch = { load_kg: num(v.kg), reps: num(v.reps) == null ? f.s.doneRow.reps : Math.round(num(v.reps)), effort: v.eff ? String(v.eff) : null };
try { await dbUpdate('done_sets', f.s.doneRow.id, patch); Object.assign(f.s.doneRow, patch); toast('Série mise à jour'); } catch (e) { /* toast */ }
}
async function asPlanned() {
const sess = sessById(S.run.psId); const e = sess.ex[S.selEx];
let missing = 0;
for (let i = 0; i < e.sets.length; i++) {
const s = e.sets[i]; if (s.doneRow) continue;
const v = readSetInputs(s.key);
try { const ok = await saveSet(sess, e, s, i, v, true); if (!ok) missing++; } catch (err) { break; }
}
if (missing) { toast(`${missing} série${missing > 1 ? 's' : ''} sans répétitions : complète-les.`, true); render(); return; }
finishEx();
}
async function saveTyped(sess, exIdx) {
let n = 0;
for (const e of sess.ex) {
if (exIdx != null && e.idx !== exIdx) continue;
for (let i = 0; i < e.sets.length; i++) {
const s = e.sets[i]; if (s.doneRow) continue;
const v = document.querySelector(`[data-set="${CSS.escape(s.key)}"]`) ? readSetInputs(s.key) : (S.vals[s.key] || {});
if (!String(v.kg || '').trim() && !String(v.reps || '').trim()) continue;
try { if (await saveSet(sess, e, s, i, v, true)) n++; } catch (err) { return n; }
}
}
return n;
}
async function finishEx() {
const sess = sessById(S.run.psId);
const n = await saveTyped(sess, S.selEx);
if (n) toast(`${n} série${n > 1 ? 's' : ''} enregistrée${n > 1 ? 's' : ''}`);
S.run.fin = S.run.fin || {}; S.run.fin[S.selEx] = true; store.set('lac_run', S.run);
const nx = sess.ex.find((x, i) => !S.run.fin[i] && i > S.selEx) || sess.ex.find((x, i) => !S.run.fin[i]);
if (nx) S.selEx = nx.idx;
S.rest = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
async function saveRemark(idx, body) {
const sess = sessById(S.run.psId); const e = sess.ex[idx];
const ds = await ensureDoneSession(sess);
const list = S.remarks[ds.id] || (S.remarks[ds.id] = []);
const ex = list.find((r) => norm(r.exercise) === norm(e.name));
const txt = body.trim();
try {
if (ex && !txt) { await q(sb.from('remarks').delete().eq('id', ex.id)); S.remarks[ds.id] = list.filter((r) => r !== ex); delete S.drafts[sess.id + '#' + idx]; return; }
if (!txt) return;
const pain = PAIN_RX.test(txt);
if (ex) { await q(sb.from('remarks').update({ body: txt, is_pain: pain }).eq('id', ex.id)); ex.body = txt; ex.is_pain = pain; }
else { const r = await q(sb.from('remarks').insert({ done_session_id: ds.id, exercise: e.name, body: txt, is_pain: pain }).select('*').single()); list.push(r); }
delete S.drafts[sess.id + '#' + idx];
toast(pain ? 'Remarque envoyée à Lucas (douleur signalée)' : 'Remarque envoyée à Lucas');
} catch (err) { /* toast */ }
}
async function endSession(diff) {
const sess = sessById(S.run.psId);
await saveTyped(sess);
const ds = S.done[sess.id];
const k = sessStats(sess);
if (!k.done && !confirm('Aucune série notée. Terminer quand même la séance ?')) return;
const duration = Math.round((Date.now() - S.run.start) / 1000);
const rows = S.sets[ds.id] || [];
const tonnage = rows.reduce((a, r) => a + (num(r.load_kg) || 0) * (r.reps || 0), 0);
try { const up = { duration_s: duration, tonnage_kg: Math.round(tonnage * 10) / 10 }; if (diff) up.difficulty = diff; await dbUpdate('done_sessions', ds.id, up); ds.duration_s = duration; ds.tonnage_kg = tonnage; if (diff) ds.difficulty = diff; } catch (e) { return; }
const rems = S.remarks[ds.id] || [];
S.bilan = {
prs: (S.run && S.run.prs) || [], name: sess.name, duration, tonnage, reps: rows.reduce((a, r) => a + (Number(r.reps) || 0), 0), done: k.done, total: k.total, dsId: ds.id, note: ds.final_note || '', at: Date.now(), exTon: exTonnage(sess),
quote: QUOTES[Math.floor(Math.random() * QUOTES.length)],
recap: sess.ex.map((e) => ({ name: e.name, sets: e.sets.filter((s) => s.doneRow).map((s) => `${fmt(s.doneRow.load_kg)} × ${s.doneRow.reps}`).join(' · '), note: (rems.find((r) => norm(r.exercise) === norm(e.name)) || {}).body || '' }))
};
S.run = null; S.rest = null; store.del('lac_run'); store.del('lac_vals'); stopTicker(); keepAwake(false);
setTimeout(() => loadMotiv(true), 1500);
render(); window.scrollTo(0, 0);
}
/* ---------- minuteur de repos & chrono ---------- */
let ticker = null, audioCtx = null, wakeLock = null;
function startRest(e) { const total = parseRest(e.rest); S.rest = { end: Date.now() + total * 1000, total, ex: e.name, rang: false }; render(); }
function startTicker() { if (!ticker) ticker = setInterval(updateTicker, 250); }
function stopTicker() { clearInterval(ticker); ticker = null; }
function updateTicker() {
if (S.run) document.querySelectorAll('[data-chrono]').forEach((el) => { el.textContent = clock((Date.now() - S.run.start) / 1000); });
if (S.rest) {
const left = (S.rest.end - Date.now()) / 1000;
const t = document.getElementById('rest-t'), l = document.getElementById('rest-l'), bar = document.getElementById('rest-bar');
if (left <= 0 && !S.rest.rang) { S.rest.rang = true; ring(); }
if (t) {
t.textContent = left > 0 ? clock(Math.ceil(left)) : '+' + clock(-left);
l.textContent = left > 0 ? 'Repos · ' + S.rest.ex : 'C’est reparti !';
bar.classList.toggle('over', left <= 0);
}
if (left < -90) { S.rest = null; render(); }
}
}
function unlockAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { audioCtx = null; } }
function ring() {
try { if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 400]); } catch (e) { /* vibreur indisponible */ }
if (!audioCtx) return;
[0, .35, .7].forEach((d) => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); const t0 = audioCtx.currentTime + d; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.35, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .25); o.start(t0); o.stop(t0 + .3); });
}
async function keepAwake(on) {
try {
if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
} catch (e) { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.run) { keepAwake(true); updateTicker(); } });
/* ---------- événements ---------- */
const ACT = {
async go(el) {
const to = el.dataset.to; S.preview = null;
if (to === 'seance' && S.bilan && S.screen !== 'seance') S.bilan = null;
S.screen = to;
if (to === 'photos') { S.photoWeek = null; render(); window.scrollTo(0, 0); await signPhotos(S.photos.filter((r) => r.week_start === curWeek())); }
if (S.role === 'coach' && to === 'eleves' && !S.coach.detail) loadCoachDetail();
if (S.role === 'coach' && to === 'programmes' && (!S.coach.ed || S.coach.ed.stu !== S.coach.stu)) loadEditor();
if (S.role === 'coach' && to === 'presentiel') loadIp();
if (S.role === 'coach' && to === 'paiements') loadPayments();
if (S.role === 'coach' && to === 'activite') { loadTodo().then(render).catch(() => {}); loadWatch().catch(() => {}); }
if (S.role === 'coach' && to === 'cmessages') { render(); await markRead(); }
render(); window.scrollTo(0, 0);
},
'open-session'(el) { S.preview = null; S.selSession = el.dataset.id; S.bilan = null; if (S.run && S.run.psId !== el.dataset.id) { /* séance en cours conservée */ } S.screen = 'seance'; S.warmOpen = false; if (S.run && S.run.psId === el.dataset.id) S.selEx = S.selEx || 0; render(); window.scrollTo(0, 0); },
start(el) {
if (S.run && S.run.psId !== el.dataset.id) { if (!confirm('Une autre séance est en cours. La remplacer par celle-ci ?')) return; S.run = null; store.del('lac_run'); }
if (S.run && S.run.psId === el.dataset.id) { render(); return; }
if (!S.done[el.dataset.id]) { S.formAsk = el.dataset.id; render(); return; }
startSession(el.dataset.id);
},
'form-pick'(el) { const id = S.formAsk; S.formAsk = null; render(); if (id) startSession(id, el.dataset.v ? parseInt(el.dataset.v, 10) : null); },
'form-close'() { S.formAsk = null; render(); },
warm() { S.warmOpen = !S.warmOpen; render(); },
'pick-ex'(el) { S.selEx = parseInt(el.dataset.i, 10); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
'toggle-set'(el) { unlockAudio(); toggleSet(el.closest('[data-set]').dataset.set); },
'as-planned'() { asPlanned(); },
'finish-ex'() { finishEx(); },
'reopen-ex'() { delete S.run.fin[S.selEx]; store.set('lac_run', S.run); render(); },
async end() { const sess = sessById(S.run.psId); if (sess) await saveTyped(sess); S.diffAsk = true; render(); },
'diff-pick'(el) { S.diffAsk = false; render(); endSession(el.dataset.v ? parseInt(el.dataset.v, 10) : null); },
'diff-close'() { S.diffAsk = false; render(); },
'rest-add'() { if (S.rest) { S.rest.end = Math.max(S.rest.end, Date.now()) + 30000; S.rest.rang = false; updateTicker(); } },
'rest-skip'() { S.rest = null; render(); },
'recap-share'(el) { shareRecap(el); },
'recap-copy'(el) { copyRecap(el); },
'recap-fmt'(el) { S.recapFmt = el.dataset.f === 'band' ? 'band' : 'card'; render(); },
async 'ph-week'(el) {
const w = el.dataset.w;
if (S.role === 'coach') S.coach.photoWeek = w; else S.photoWeek = w;
render(); await signPhotos(photoRows().filter((r) => r.week_start === w)); render();
},
async 'ph-view'(el) {
const r = photoRows().find((x) => x.path === el.dataset.path); if (!r) return;
const who = S.role === 'coach' ? ((S.coach.students.find((s) => s.id === r.student_id) || {}).nickname || '') : '';
S.lightbox = { path: r.path, row: r, title: (who ? who + ' · ' : '') + slotLabel(r.slot) + (r.pose_name ? ' (' + r.pose_name + ')' : ''), sub: weekLabel(r.week_start) + ' · prise le ' + dateFr(r.taken_at, { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' à ' + timeFr(r.taken_at) };
render(); await signPhotos([r]); render();
},
'ph-close'() { S.lightbox = null; render(); },
async 'ph-dl'() {
const lb = S.lightbox; if (!lb) return;
const r = lb.row;
const who = S.role === 'coach' ? ((S.coach.students.find((s) => s.id === r.student_id) || {}).nickname || 'eleve') : ((S.me && S.me.nickname) || 'bilan');
const name = `${norm(who).replace(/[^a-z0-9]+/g, '-')}_${r.week_start}_${r.slot}.jpg`;
const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(r.path, 300, { download: name });
if (error || !data) { toast('Téléchargement impossible, réessaie.', true); return; }
const a = document.createElement('a'); a.href = data.signedUrl; a.download = name; document.body.appendChild(a); a.click(); a.remove();
},
async 'save-final'() {
const b = S.bilan; const note = (document.getElementById('final-note') || {}).value || '';
if (note.trim()) { try { const off = await dbUpdate('done_sessions', b.dsId, { final_note: note.trim() }); toast(off ? 'Gardé : envoyé à Lucas dès que le réseau revient' : 'Envoyé à Lucas'); } catch (e) { return; } }
S.bilan = null; S.screen = 'accueil'; const nx = nextSession(); S.selSession = nx ? nx.id : S.selSession; render(); window.scrollTo(0, 0);
},
async logout() { if (S.run && !confirm('Une séance est en cours. Te déconnecter quand même ?')) return; store.del('lac_run'); await sb.auth.signOut(); resetState(); render(); },
async forgot() {
const email = (document.querySelector('[name="email"]') || {}).value || '';
const err = document.getElementById('login-err');
if (!email.includes('@')) { err.textContent = 'Écris d’abord ton e-mail ci-dessus, puis touche « Mot de passe oublié ? ».'; return; }
const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname });
err.textContent = ''; toast(error ? 'Envoi impossible pour le moment.' : 'E-mail envoyé : ouvre le lien reçu pour choisir un nouveau mot de passe.', !!error);
},
seg(el) { S.coach.act = el.dataset.v; render(); },
async 'orm-del'(el) {
const d = S.coach.detail; const r = d && d.oneRm.find((x) => x.id === el.dataset.id); if (!r) return;
if (!confirm(`Supprimer le 1RM ${r.exercise} de ${fmt(r.load_kg)} kg du ${dShort(r.tested_on)} ?`)) return;
try { await q(sb.from('one_rm').delete().eq('id', r.id)); d.oneRm = d.oneRm.filter((x) => x !== r); toast('1RM supprimé'); render(); } catch (e) { /* toast */ }
},
async 'pick-stu'(el) { S.coach.stu = el.dataset.id; if (S.screen === 'eleves') loadCoachDetail(); else if (S.screen === 'programmes') loadEditor(); else { render(); await markRead(); render(); } },
...ED_ACT,
...WR_ACT,
'meas-sel'(el) { S.measSel = el.dataset.v; render(); },
'push-on'(el) { pushEnable(el); },
'cl-ex'(el) { S.clEx = el.dataset.k; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
async 'cl-feel'(el) {
const id = el.dataset.id, v = Number(el.dataset.v); document.querySelectorAll(`[data-act="cl-feel"][data-id="${id}"]`).forEach((b) => { b.disabled = true; });
try { await q(sb.rpc('set_ip_feel', { sid: id, v })); const x = S.clIp.sessions.find((y) => y.id === id); if (x) x.client_feel = v; toast('Merci, Lucas verra ton ressenti ✓'); render(); } catch (e) { document.querySelectorAll(`[data-act="cl-feel"][data-id="${id}"]`).forEach((b) => { b.disabled = false; }); }
},
'push-off'() { pushDisable(); },
'push-later'() { store.set('lac_push_hide_' + (S.role === 'client' ? S.cl.id : S.me.id), 1); render(); },
async 'sante-copy'() {
const v = stepsUrl(); if (!v) return;
try { await navigator.clipboard.writeText(v); toast('Lien copié ✓'); } catch (e) { const i = document.getElementById('sante-url'); if (i) { i.select(); document.execCommand('copy'); toast('Lien copié ✓'); } }
},
async 'bg-reset'() {
const old = S.recapBg && S.recapBg.recap_bg_path;
try { await q(sb.from('coach_settings').upsert({ coach_id: S.user.id, recap_bg_url: null, recap_bg_path: null, updated_at: new Date().toISOString() }, { onConflict: 'coach_id' })); } catch (e) { return; }
if (old) sb.storage.from('branding').remove([old]).catch(() => null);
S.recapBg = S.recapBg ? { ...S.recapBg, recap_bg_url: null, recap_bg_path: null } : null; recapBgImg = null; toast('Photo d’origine remise ✓'); render();
},
'onb-next'() { S.onb = Math.min(3, (S.onb || 0) + 1); render(); },
'onb-prev'() { S.onb = Math.max(0, (S.onb || 0) - 1); render(); },
'onb-done'() { store.set('lac_onb_' + S.me.id, 1); S.onb = null; if (S.myAth && !S.myAth.student_filled_at) { S.screen = 'compte'; toast('Dernière étape : ta fiche athlète 📝'); } render(); window.scrollTo(0, 0); },
'bw-open'() { S.bwOpen = !S.bwOpen; render(); const i = document.querySelector('.today [name=weight]'); if (i) i.focus(); },
async invite(el) {
const a = (S.coach.auth || {})[el.dataset.stu]; if (!a || !a.email) { toast('Pas d’adresse e-mail pour cet élève.', true); return; }
el.disabled = true; const { error } = await sb.auth.resetPasswordForEmail(a.email, { redirectTo: location.origin + location.pathname }); el.disabled = false;
if (error) { toast(/rate|second|limit/i.test(error.message) ? 'Trop d’envois rapprochés : réessaie dans une minute.' : 'Envoi impossible : ' + error.message, true); return; }
toast(`Invitation envoyée à ${a.email} ✓`);
},
async 'chatbg-reset'() {
const old = S.recapBg && S.recapBg.chat_bg_path;
try { await q(sb.from('coach_settings').upsert({ coach_id: S.user.id, chat_bg_url: null, chat_bg_path: null, updated_at: new Date().toISOString() }, { onConflict: 'coach_id' })); } catch (e) { return; }
S.recapBg = { ...(S.recapBg || {}), chat_bg_url: null, chat_bg_path: null }; if (old) sb.storage.from('branding').remove([old]).catch(() => null); toast('Fond retiré'); render();
},
'ana-sel'(el) { S.anaSel = S.anaSel === el.dataset.m ? null : el.dataset.m; render(); },
'lib-mus-open'(el) { S.coach.libMus = S.coach.libMus === el.dataset.id ? null : el.dataset.id; render(); },
async 'lib-mus'(el) {
const x = (S.coach.lib || []).find((r) => r.id === el.dataset.id); if (!x) return;
const cur = musOf(x.name); const m = el.dataset.m; const st = cur.p.includes(m) ? 2 : (cur.s.includes(m) ? 1 : 0); const nx = (st + 1) % 3;
const p = cur.p.filter((v) => v !== m), sc = cur.s.filter((v) => v !== m); if (nx === 2) p.push(m); if (nx === 1) sc.push(m);
const val = { p, s: sc }; const prev = x.muscles; x.muscles = val; render();
try { await q(sb.from('exercises').update({ muscles: val }).eq('id', x.id)); } catch (e) { x.muscles = prev; render(); }
},
async 'lib-mus-auto'(el) {
const x = (S.coach.lib || []).find((r) => r.id === el.dataset.id); if (!x) return; const prev = x.muscles; x.muscles = null; render();
try { await q(sb.from('exercises').update({ muscles: null }).eq('id', x.id)); toast('Muscles remis en automatique'); } catch (e) { x.muscles = prev; render(); }
},
'month-share'(el) { shareMonth(el, el.dataset.m); },
'next-view'(el) { S.preview = el.dataset.id; S.bilan = null; S.screen = 'seance'; render(); window.scrollTo(0, 0); },
'next-open'(el) { S.nextOpen = S.nextOpen === el.dataset.id ? null : el.dataset.id; render(); },
'set-reuse'(el) {
const key = el.closest('[data-set]') && el.closest('[data-set]').dataset.set; const sess = sessById(S.run ? S.run.psId : S.selSession); if (!key || !sess) return;
const f = findSet(sess, key); if (!f) return; const info = setInfo(sess, f.e, f.s, f.i); if (!info.last) return;
const v = S.vals[key] || {}; S.vals[key] = { ...v, kg: info.last.load_kg != null ? fmt(num(info.last.load_kg)) : '', reps: info.last.reps != null ? String(info.last.reps) : '' };
store.set('lac_vals', S.vals); render();
},
'calc-toggle'(el) { S.calcOpen = S.calcOpen === el.dataset.k ? null : el.dataset.k; render(); },
'cmeas-sel'(el) { S.coach.measSel = el.dataset.v; render(); },
...COACH2_ACT
};
$app.addEventListener('click', (ev) => {
const el = ev.target.closest('[data-act]');
if (!el || !$app.contains(el)) return;
const fn = ACT[el.dataset.act];
if (fn) { ev.preventDefault(); fn(el, ev); }
});
$app.addEventListener('change', (ev) => {
const t = ev.target;
if (t.matches('[data-cycle-new]')) {
const v = parseInt(t.value, 10); t.value = ''; if (v) createCycle(v);
} else if (t.matches('[data-tpl-apply]')) {
const v = t.value; t.value = ''; if (v) applyTemplate(v);
} else if (t.matches('[data-step]')) {
saveStep(t.value);
} else if (t.matches('[data-ed]')) {
edField(t);
} else if (t.matches('[data-v]')) {
const set = t.closest('[data-set]'); const key = set.dataset.set;
readSetInputs(key);
const sess = sessById(S.run ? S.run.psId : S.selSession); const f = sess && findSet(sess, key);
if (f && f.s.doneRow) updateDoneSet(key);
} else if (t.matches('[data-remark]')) {
saveRemark(parseInt(t.dataset.remark, 10), t.value);
} else if (t.matches('[data-photo]')) {
const file = t.files && t.files[0]; t.value = '';
uploadPhoto(t.dataset.photo, file);
} else if (t.matches('[data-pose]')) {
savePose(t.dataset.pose, t.value);
} else if (t.matches('[data-log]')) {
saveLog(t.dataset.day);
}
});
$app.addEventListener('input', (ev) => {
const t = ev.target;
if (t.matches('.set-input[data-v]')) { const set = t.closest('[data-set]'); if (set) { readSetInputs(set.dataset.set); store.set('lac_vals', S.vals); } }
else if (t.matches('[data-pose]') && !S.photos.some((r) => r.week_start === curWeek() && r.slot === t.dataset.pose)) S.poseDraft[t.dataset.pose] = t.value;
else if (t.matches('[data-remark]') && S.run) S.drafts[S.run.psId + '#' + t.dataset.remark] = t.value;
});
async function saveLog(day) {
const s = document.querySelector(`[data-log="s"][data-day="${day}"]`).value;
const row = { student_id: S.me.id, log_date: day, steps: num(s) == null ? null : Math.round(num(s)) };
try { await q(sb.from('daily_logs').upsert(row, { onConflict: 'student_id,log_date' })); S.logs[day] = row; toast('Enregistré'); render(); } catch (e) { /* toast */ }
}
$app.addEventListener('submit', async (ev) => {
ev.preventDefault();
const f = ev.target; const kind = f.dataset.form;
const val = (n) => (f.querySelector(`[name="${n}"]`) || {}).value || '';
if (kind === 'login') {
const err = document.getElementById('login-err'); err.textContent = '';
const btn = f.querySelector('button[type="submit"]'); btn.disabled = true; btn.textContent = 'Connexion…';
const { data, error } = await sb.auth.signInWithPassword({ email: val('email').trim(), password: val('password') });
if (error) { btn.disabled = false; btn.textContent = 'Se connecter'; err.textContent = /invalid/i.test(error.message) ? 'E-mail ou mot de passe incorrect.' : 'Connexion impossible pour le moment, réessaie.'; return; }
S.user = data.user; await afterLogin();
} else if (kind === 'bw') {
const err = document.getElementById('bw-err'); err.textContent = ''; const w = num(val('weight'));
if (!(w > 20 && w < 400)) { err.textContent = 'Indique ton poids en kg (ex. 78,4).'; return; }
const isCl = S.role === 'client';
const row = { ...(isCl ? { client_id: S.cl.id } : { student_id: S.me.id }), day: isoDay(new Date()), weight: Math.round(w * 10) / 10 }; const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
try { await q(sb.from(isCl ? 'ip_bodyweights' : 'bodyweights').upsert(row, { onConflict: isCl ? 'client_id,day' : 'student_id,day' })); S.bw = S.bw.filter((x) => x.day !== row.day).concat([row]); toast('Pesée enregistrée ✓'); render(); } catch (e) { btn.disabled = false; }
} else if (kind === 'checkin') {
const err = document.getElementById('ci-err'); err.textContent = '';
const row = { student_id: S.me.id, week_start: f.dataset.wk || curWeek(), updated_at: new Date().toISOString() };
for (const [k, l] of CI) { const el = f.querySelector(`input[name="${k}"]:checked`); if (!el) { err.textContent = `Choisis une note pour « ${l} ».`; return; } row[k] = Number(el.value); }
row.comment = val('comment').trim() || null; const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
try { await q(sb.from('checkins').upsert(row, { onConflict: 'student_id,week_start' })); S.ci = [row].concat(S.ci.filter((x) => x.week_start !== row.week_start)); toast('Check-in validé, Lucas le reçoit ✓'); render(); window.scrollTo(0, 0); } catch (e) { btn.disabled = false; }
} else if (kind === 'meas') {
const err = document.getElementById('ms-err'); err.textContent = '';
const row = { student_id: S.me.id, month: curMonth(), updated_at: new Date().toISOString() }; let n = 0;
for (const [k, l] of MEAS) { const v = val(k).trim(); if (!v) { row[k] = null; continue; } const x = num(v); if (!(x > 5 && x < 300)) { err.textContent = `Vérifie « ${l} » (en cm, ex. 38,5).`; return; } row[k] = x; n++; }
if (!n) { err.textContent = 'Remplis au moins une mesure.'; return; }
const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
try { const r = await q(sb.from('measurements').upsert(row, { onConflict: 'student_id,month' }).select('*').single()); S.meas = S.meas.filter((m) => m.month !== row.month).concat([r || row]).sort((a, b) => a.month.localeCompare(b.month)); toast('Mensurations enregistrées 💪'); render(); } catch (e) { btn.disabled = false; }
} else if (kind === 'myath') {
const err = document.getElementById('ma-err'); err.textContent = '';
const p = {}; ['birth_date', 'sex', 'height_cm', 'start_weight', 'target_weight', 'level', 'phone', 'goal', 'injuries'].forEach((k) => { p[k] = val(k).trim(); });
for (const k of ['height_cm', 'start_weight', 'target_weight']) { if (p[k]) { const n = num(p[k]); if (!(n > 0)) { err.textContent = 'Vérifie la taille et les poids (des nombres, ex. 178 ou 75,5).'; return; } p[k] = String(n); } }
if (!p.birth_date && !p.height_cm && !p.start_weight && !p.goal) { err.textContent = 'Remplis au moins ta date de naissance, ta taille, ton poids ou ton objectif.'; return; }
const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
if (!confirm('Envoyer ta fiche à Lucas ? Tu ne pourras plus la modifier ensuite.')) { btn.disabled = false; return; }
try { await q(sb.rpc('save_my_athlete_profile', { p })); S.myAth = { student_filled_at: new Date().toISOString() }; toast('Fiche envoyée à Lucas, merci !'); render(); } catch (e) { btn.disabled = false; }
} else if (kind === 'newpass' || kind === 'chpass') {
const err = document.getElementById(kind === 'newpass' ? 'np-err' : 'cp-err');
if (val('p1').length < 8) { err.textContent = 'Au moins 8 caractères.'; return; }
if (val('p1') !== val('p2')) { err.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
const { error } = await sb.auth.updateUser({ password: val('p1') });
if (error) { err.textContent = 'Impossible de changer le mot de passe : ' + (error.message || 'réessaie.'); return; }
toast('Mot de passe enregistré');
if (kind === 'newpass') { S.recovery = false; history.replaceState(null, '', location.pathname); await afterLogin(); } else { f.reset(); err.textContent = ''; }
} else if (kind === 'msg') {
const body = val('body').trim(); if (!body) return;
try { const m = await q(sb.from('messages').insert({ student_id: S.me.id, author: 'student', body }).select('id,author,body,created_at').single()); S.messages.push(m); render(); const i = document.getElementById('msg-in'); if (i) i.focus(); } catch (e) { /* toast */ }
} else if (kind === 'cmsg') {
const body = val('body').trim(); const C = S.coach; if (!body || !C.stu) return;
try { const m = await q(sb.from('messages').insert({ student_id: C.stu, author: 'coach', body }).select('*').single()); (C.threads[C.stu] = C.threads[C.stu] || []).push(m); render(); const i = document.getElementById('cmsg-in'); if (i) i.focus(); } catch (e) { /* toast */ }
} else if (kind === 'onerm') {
const d = S.coach.detail; if (!d) return;
const ex = val('exercise').trim(); const load = num(val('load')); const date = val('date');
if (!ex) { toast('Indique l’exercice.', true); return; }
if (load == null || load <= 0) { toast('Indique une charge valide en kg.', true); return; }
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('Indique la date du test.', true); return; }
const same = d.exNames.find((n) => norm(n) === norm(ex));
try {
const r = await q(sb.from('one_rm').insert({ student_id: S.coach.stu, exercise: same || ex, load_kg: load, tested_on: date, note: val('note').trim() || null }).select('*').single());
d.oneRm.unshift(r); if (!same) d.exNames.push(ex);
toast(`1RM enregistré : ${same || ex} ${fmt(load)} kg`); render();
} catch (e) { /* toast */ }
} else if (kind === 'coachmsg') {
const d = S.coach.detail; if (!d || !d.prog) return;
try { await q(sb.from('programs').update({ coach_message: val('msg').trim() || null }).eq('id', d.prog.id)); d.prog.coach_message = val('msg').trim(); toast('Message enregistré : ton élève le voit sur son accueil'); } catch (e) { /* toast */ }
}
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && (S.lightbox || S.formAsk || S.diffAsk || S.wr || (S.coach && (S.coach.sd || S.coach.ipForm)))) { if (S.coach && S.coach.sd && S.wr) { S.coach.sd = null; render(); return; } S.lightbox = null; S.formAsk = null; S.diffAsk = false; S.wr = null; if (S.coach) { S.coach.sd = null; S.coach.ipForm = null; } render(); } });
/* ---------- démarrage ---------- */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
const hadSw = !!navigator.serviceWorker.controller;
navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSw && !S.run && !window.__swReloaded) { window.__swReloaded = true; location.reload(); } });
}
boot();
})();