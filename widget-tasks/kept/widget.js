// 明日やること: 前日にこのチャットで作った翌日のやること（投稿の予約・返信・日常の投稿など）を data.json で受け取り、1つずつチェックする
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

// 対象日・残りの件数などを1か所で計算する（ロック画面とホーム画面で共通）
const view = ctx => {
  const s = ctx.state, target = dayOf(s.day, ctx.timeZone), rel = target - dayOf(ctx.now, ctx.timeZone), done = s.done || {};
  const live = s.at > 0 && rel >= 0, list = Array.isArray(s.tasks) ? s.tasks : [];
  const tasks = live ? list.map(p => ({ ...p, key: keyOf(s.day, p), on: !!done[keyOf(s.day, p)] })) : [];
  const d = partsOf(target), date = isNaN(target) ? "" : d.month + "/" + d.n + "（" + WD[d.weekday] + "）";
  const when = rel === 0 ? "今日" : rel === 1 ? "明日" : isNaN(target) ? "" : d.month + "/" + d.n;
  const left = tasks.filter(p => !p.on).length;
  return { tasks, left, total: tasks.length, when, date, stale: s.at > 0 && !live, note: s.note };
};

const tick = p => round(p.on ? "check-circle" : "circle", p.on ? "済み" : "まだ", "tick", { key: p.key }, { font: 20, color: p.on ? accent : S.gray, style: p.on ? "fill" : undefined });
const timeChip = (p, small) => chip(p.time, small ? 13 : 15, { width: small ? 56 : 64, height: small ? 28 : 36, margin: EDGE, monospacedDigit: true, textAlign: "center", opacity: p.on ? 0.5 : 1 });
const words = (p, a, b) => VStack({ align: "leading", spacing: 4, ...LEFT },
  t(p.title, 13, "semibold", { lineLimit: a, ...LEFT, color: p.on ? muted : S.ink }),
  p.detail ? second(p.detail, 13, { lineLimit: b, ...LEFT, color: muted }) : null);
const row = (p, h) => HStack({ spacing: 12, height: h, ...LEFT }, timeChip(p, false), words(p, 1, 1), tick(p));
const leftText = v => (v.left ? "あと" + v.left + "件" : "全部完了");
const bar = (v, w) => ZStack({ align: "leading", width: w, height: 8 },
  Capsule({ fill: { color: "#FFFFFF", opacity: 0.2 }, width: w, height: 8 }),
  v.total > v.left ? Capsule({ fill: accent, width: Math.max(8, w * (v.total - v.left) / v.total), height: 8 }) : null);
const heroBlock = (v, w) => VStack({ align: "leading", spacing: 6, ...LEFT },
  second((v.when.length <= 2 ? v.when + "やること　" : "") + v.date, 15),
  t(leftText(v), 34, "bold", { accentable: true, contentTransition: "numericText" }),
  bar(v, w));
const noteBox = (v, o = {}) => box({ maxWidth: "infinity", frameAlign: "topLeading", spacing: 4, margin: { leading: -4, bottom: -4 }, cornerRadius: "concentric", ...o },
  second("メモ", 13),
  t(v.note || "—", 15, "regular", { lineLimit: 3, height: 60, frameAlign: "topLeading", ...LEFT }));

const empty = (ctx, v) => {
  const f = ctx.family, small = f === "small", big = f === "large" || f === "extraLarge" || f === "extraWide";
  return VStack({ ...root, spacing: small ? 4 : 6, align: "leading", padding: { horizontal: 4, bottom: 4 } },
    Icon("list-checks", { font: big ? 48 : 28, style: "duotone", color: S.ink, fill: accent, label: "やること" }),
    Spacer(),
    t(v.stale ? "次の準備待ち" : "準備はまだ", small ? 17 : big ? 28 : 20, "bold", { ...LEFT }),
    second(v.stale ? "前日の夜に次のやることが届きます" : "前日の夜にここへ届きます", small ? 13 : 15, { lineLimit: 2, ...LEFT }));
};

widget = {
  layout: 2,
  initialState: { at: 0, day: "", tasks: [], note: "", done: {} },
  refreshMinutes: 60,
  async load(ctx) {
    const s = ctx.state, d = storage.get("data", null), at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at;
    s.day = d && typeof d.day === "string" ? d.day : "";
    s.note = d ? text(d.note) : "";
    s.tasks = (d && Array.isArray(d.tasks) ? d.tasks : []).filter(p => p && text(p.title)).slice(0, 12).map(p => ({ time: text(p.time) || "—", title: text(p.title), detail: text(p.detail) }));
    delete s.posts;
    const old = s.done || {}, keep = {};
    for (const p of s.tasks) { const k = keyOf(s.day, p); if (old[k]) keep[k] = true; }
    s.done = keep;
  },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    async tick(ctx, args) { const k = args?.key; if (!k) return; const d = ctx.state.done || (ctx.state.done = {}); if (d[k]) delete d[k]; else d[k] = true; },
  },
  render(ctx) {
    const f = ctx.family, H = ctx.height, W = ctx.width, v = view(ctx);
    if (!v.tasks.length) return empty(ctx, v);
    const base = { ...root, spacing: 0, align: "leading", padding: { horizontal: 4, bottom: 4 } };
    const head = (s, z = 15) => Header({ height: 32 }, t(s, z, "semibold", { minScale: 0.8, ...LEFT }));
    const list = (s, h) => List({ id: "tasks", spacing: 0 }, head(s), v.tasks.map(p => row(p, h)));
    const title = (v.when.length <= 2 ? v.when + "やること　" : v.date.replace(/^(\d+)\/(\d+)/, "$1月$2日") + "　") + leftText(v);
    if (f === "small") {
      const h = H - 68;
      const one = p => VStack({ spacing: 4, height: h, ...LEFT, frameAlign: "topLeading" }, t(p.title, 13, "semibold", { lineLimit: 3, ...LEFT, color: p.on ? muted : S.ink }), Spacer({ minLength: 0 }), HStack({ spacing: 8 }, timeChip(p, true), Spacer(), tick(p)));
      return VStack(base, List({ id: "tasks", spacing: 0 }, head(leftText(v), 15), v.tasks.map(one)));
    }
    if (f === "medium") return VStack(base, list(title, (H - 68) / 2));
    if (f === "large") return VStack(base, list(title, Math.floor((H - 68) / 5)));
    const top = { ...base, padding: { horizontal: 4, bottom: 4, top: 4 } }, hero = 81;
    if (f === "extraLarge") return VStack({ ...top, spacing: 16 }, heroBlock(v, W - 40), List({ id: "tasks", spacing: 0 }, head("やることの一覧", 17), v.tasks.map(p => row(p, Math.floor((H - 44 - hero - 16 - 32) / 6)))));
    const col = (W - 40 - 32) / 2;
    return HStack({ ...top, spacing: 32, align: "top" },
      VStack({ align: "leading", spacing: 16, width: col, maxHeight: "infinity" }, heroBlock(v, col), Spacer({ minLength: 0 }), noteBox(v, { height: 110 })),
      VStack({ width: col, maxHeight: "infinity" }, List({ id: "tasks", spacing: 0 }, head("やることの一覧", 17), v.tasks.map(p => row(p, Math.floor((H - 44 - 32) / 5))))));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = view(ctx); return v.total ? Gauge({ value: v.total - v.left, min: 0, max: v.total, label: "やること", valueLabel: String(v.left), style: "circularCapacity" }) : Icon("list-checks", { font: 24, label: "やることなし" }); },
    rectangular: ctx => { const v = view(ctx), next = v.tasks.find(p => !p.on);
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(v.total ? (next ? next.time + "　" : "") + leftText(v) : "やることの準備", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        Text(next ? next.title : v.total ? "全部できました" : "前日の夜に届きます", { font: 15, lineLimit: 2, minScale: 0.7, color: "secondary" })); },
    inline: ctx => { const v = view(ctx); return Text(v.total ? "やること " + leftText(v) : "やることの準備待ち"); },
  },
};
