// 明日の投稿準備: 前日にこのチャットで作った投稿の予定（時刻・フック・型）を data.json で受け取り、予約したかをチェックする
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const P = (light, dark) => ({ light, dark });
const S = system({ ground: P("#03642B", "#01421A"), well: P("#015122", "#003011"), ink: "#FFFFFF", gray: P("#FFFFFFC7", "#FFFFFFB8"), accent: "#EFDD71", muted: P("#FFFFFFBF", "#FFFFFF9E") });
const { t, second, chip, round, box, root, accent, muted } = S;

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" }, EDGE = { leading: -4 };
const WD = ["日", "月", "火", "水", "木", "金", "土"];
const text = v => (typeof v === "string" ? v.trim() : "");
const keyOf = (day, p) => day + "|" + p.time + "|" + p.title.slice(0, 12);

// 対象日・残り本数などを1か所で計算する（ロック画面とホーム画面で共通）
const view = ctx => {
  const s = ctx.state, target = dayOf(s.day, ctx.timeZone), rel = target - dayOf(ctx.now, ctx.timeZone), done = s.done || {};
  const live = s.at > 0 && rel >= 0;
  const posts = live ? s.posts.map(p => ({ ...p, key: keyOf(s.day, p), on: !!done[keyOf(s.day, p)] })) : [];
  const d = partsOf(target), date = isNaN(target) ? "" : d.month + "/" + d.n + "（" + WD[d.weekday] + "）";
  const when = rel === 0 ? "今日" : rel === 1 ? "明日" : isNaN(target) ? "" : d.month + "/" + d.n;
  const left = posts.filter(p => !p.on).length;
  return { posts, left, total: posts.length, when, date, stale: s.at > 0 && !live, note: s.note };
};

const tick = p => round(p.on ? "check-circle" : "circle", p.on ? "予約済み" : "未予約", "tick", { key: p.key }, { font: 20, color: p.on ? accent : S.gray, style: p.on ? "fill" : undefined });
const timeChip = (p, small) => chip(p.time, small ? 13 : 15, { width: small ? 56 : 64, height: small ? 28 : 36, margin: EDGE, monospacedDigit: true, textAlign: "center", opacity: p.on ? 0.5 : 1 });
const title = (p, z, lines) => t(p.title, z, "semibold", { lineLimit: lines, ...LEFT, color: p.on ? muted : S.ink });
const row = (p, h, theme) => { const z = theme && h >= 90 ? 15 : 13;
  return HStack({ spacing: 12, height: h, ...LEFT },
    timeChip(p, false),
    VStack({ align: "leading", spacing: z > 13 ? 6 : 4, ...LEFT }, title(p, z, z > 13 ? 3 : 2), theme && p.theme ? second(p.theme, z, { ...LEFT, color: muted }) : null),
    tick(p)); };
const marks = v => HStack({ spacing: 6 }, v.posts.map(p => Circle({ fill: p.on ? accent : { color: "#FFFFFF", opacity: 0.25 }, width: 14, height: 14 })));
const heroBlock = v => VStack({ align: "leading", spacing: 6, ...LEFT },
  second(v.when.length <= 2 ? v.when + "の投稿　" + v.date : v.date + "の投稿", 15),
  HStack({ spacing: 12, align: "center" }, t(v.left ? "あと" + v.left + "本" : "予約完了", 34, "bold", { accentable: true, contentTransition: "numericText" }), Spacer(), marks(v)));
const STEPS = "投稿文をコピー → 画像を作る → 予約 → 返信・交流15分";
const noteBox = (v, o = {}) => box({ maxWidth: "infinity", frameAlign: "topLeading", margin: { horizontal: -4 }, spacing: 4, ...o },
  second("メモ", 13),
  t(v.note || "—", 15, "regular", { lineLimit: 3, height: 60, frameAlign: "topLeading", ...LEFT }),
  second("準備の流れ", 13, { padding: { top: 8 } }),
  t(STEPS, 15, "regular", { lineLimit: 2, height: 40, frameAlign: "topLeading", ...LEFT }));

const empty = (ctx, v) => {
  const f = ctx.family, small = f === "small", big = f === "large" || f === "extraLarge" || f === "extraWide";
  return VStack({ ...root, spacing: small ? 4 : 6, align: "leading", padding: { horizontal: 4, bottom: 4 } },
    Icon("calendar", { font: big ? 48 : 28, style: "duotone", color: S.ink, fill: accent, label: "投稿の予定" }),
    Spacer(),
    t(v.stale ? "次の準備待ち" : "準備はまだ", small ? 17 : big ? 28 : 20, "bold", { ...LEFT }),
    second(v.stale ? "前日の夜に次の投稿が届きます" : "前日の夜にここへ届きます", small ? 13 : 15, { lineLimit: 2, ...LEFT }));
};

widget = {
  layout: 2,
  initialState: { at: 0, day: "", posts: [], note: "", done: {} },
  refreshMinutes: 60,
  async load(ctx) {
    const s = ctx.state, d = storage.get("data", null), at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at;
    s.day = d && typeof d.day === "string" ? d.day : "";
    s.note = d ? text(d.note) : "";
    s.posts = (d && Array.isArray(d.posts) ? d.posts : []).filter(p => p && text(p.title)).slice(0, 4).map(p => ({ time: text(p.time) || "—", title: text(p.title), theme: text(p.theme) }));
    const old = s.done || {}, keep = {};
    for (const p of s.posts) { const k = keyOf(s.day, p); if (old[k]) keep[k] = true; }
    s.done = keep;
  },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    async tick(ctx, args) { const k = args?.key; if (!k) return; const d = ctx.state.done || (ctx.state.done = {}); if (d[k]) delete d[k]; else d[k] = true; },
  },
  render(ctx) {
    const f = ctx.family, H = ctx.height, v = view(ctx), small = f === "small";
    if (!v.posts.length) return empty(ctx, v);
    const base = { ...root, spacing: 0, align: "leading", padding: { horizontal: 4, bottom: 4 } };
    const list = (head, h, theme) => List({ id: "posts", spacing: 0 }, Header({ height: 32 }, t(head, small ? 15 : 17, "semibold", { minScale: 0.8, ...LEFT })), v.posts.map(p => row(p, h, theme)));
    if (small) {
      const h = H - 68, head = v.left ? "あと" + v.left + "本" : "予約完了";
      const one = p => VStack({ spacing: 4, height: h, ...LEFT, frameAlign: "topLeading" }, title(p, 13, 3), Spacer({ minLength: 0 }), HStack({ spacing: 8 }, timeChip(p, true), Spacer(), tick(p)));
      return VStack(base, List({ id: "posts", spacing: 0 }, Header({ height: 32 }, t(head, 15, "semibold", { minScale: 0.9, ...LEFT })), v.posts.map(one)));
    }
    if (f === "medium") return VStack(base, List({ id: "posts", spacing: 0 }, Header({ height: 32 }, t((v.when.length <= 2 ? v.when + "の投稿 " + v.date : v.date + "の投稿") + (v.left ? "　あと" + v.left + "本" : "　予約完了"), 15, "semibold", { minScale: 0.8, ...LEFT })), v.posts.map(p => row(p, (H - 68) / 2, false))));
    const top = { ...base, padding: { horizontal: 4, bottom: 4, top: 4 } }, n = Math.max(v.total, 2), hero = 65;
    if (f === "large") return VStack({ ...top, spacing: 16 }, heroBlock(v), list("予約する投稿", Math.floor((H - 44 - hero - 16 - 32) / n), true));
    if (f === "extraLarge") return VStack({ ...top, spacing: 16 }, heroBlock(v), noteBox(v, { height: 176 }), list("予約する投稿", Math.floor((H - 44 - hero - 16 - 176 - 16 - 32) / n), true));
    const col = (ctx.width - 40 - 32) / 2;
    return HStack({ ...top, spacing: 32, align: "top" },
      VStack({ align: "leading", spacing: 16, width: col, maxHeight: "infinity" }, heroBlock(v), Spacer({ minLength: 0 }), noteBox(v, { height: 176, margin: { leading: -4, bottom: -4 }, cornerRadius: "concentric" })),
      VStack({ width: col, maxHeight: "infinity" }, list("予約する投稿", Math.floor((H - 44 - 32) / n), true)));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = view(ctx); return v.total ? Gauge({ value: v.total - v.left, min: 0, max: v.total, label: "投稿", valueLabel: String(v.left), style: "circularCapacity" }) : Icon("calendar", { font: 24, label: "投稿の予定なし" }); },
    rectangular: ctx => { const v = view(ctx), next = v.posts.find(p => !p.on);
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(next ? next.time + "　あと" + v.left + "本" : v.total ? "予約完了" : "投稿の準備", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        Text(next ? next.title : v.total ? "全部予約済み" : "前日の夜に届きます", { font: 15, lineLimit: 2, minScale: 0.7, color: "secondary" })); },
    inline: ctx => { const v = view(ctx); return Text(v.total ? v.when + "の投稿 " + (v.left ? "あと" + v.left + "本" : "予約完了") : "投稿の準備待ち"); },
  },
};
