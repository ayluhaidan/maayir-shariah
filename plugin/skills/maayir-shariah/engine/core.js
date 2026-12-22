/* مسار السؤال في أداة المعايير الشرعية: استدلال ← انتقاء ← جمع ← جواب ← تحقق
   يعمل في المتصفح وفي node */
(function (root) {
  'use strict';
  const AR = (typeof require !== 'undefined') ? require('./ar.js') : root.AR;
  const IX = (typeof require !== 'undefined') ? require('./idx.js') : root.IX;
  const C = {};

  const hind = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
  C.hind = hind;
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();


  /* ---------- استخراج العزو بصوره كلها ---------- */
  const dig = x => String(x).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const CITE_RX = /\[\s*(?:ال)?معيار\s*(?:الشرعي\s*)?(?:رقم\s*)?\(?\s*([٠-٩\d]+)\s*\)?\s*(?:\((?:[^()\]]|\([^()\]]{0,40}\)){0,90}\)\s*)?(?:[\/،,]\s*(?:(?:ال)?بند\s*([٠-٩\d\/]+)|((?:ال)?تعريفات|(?:ال)?مستند(?:\s+الشرعي|\s+الأحكام\s+الشرعية)?|(?:ال)?حاشية|(?:ال)?غلاف|تاريخ\s+الإصدار)))?\s*(?:[\/،,]\s*ص\.?\s*([٠-٩\d]+)(?:\s*[-–]\s*[٠-٩\d]+)?)?[^\]]{0,20}\]/g;
  C.CITE_RX = CITE_RX;
  /* عزوٌ بلا معقوفين: «المعيار الشرعي رقم (٥٣)، البند ٣/٢» — يُشترط فيه ذكر البند أو القسم */
  const CITE_RX2 = /(?:ال)?معيار\s*(?:الشرعي\s*)?(?:رقم\s*)?\(?\s*([٠-٩\d]{1,2})\s*\)?\s*(?:\((?:[^()\]\n]|\([^()\]\n]{0,40}\)){0,90}\)\s*)?[\/،,]\s*(?:(?:ال)?بند\s*\(?\s*([٠-٩\d]+(?:\/[٠-٩\d]+)*)\s*\)?|((?:ال)?تعريفات|(?:ال)?مستند(?:\s+الشرعي|\s+الأحكام\s+الشرعية)?|(?:ال)?حاشية|(?:ال)?غلاف|تاريخ\s+الإصدار))(?:\s*[\/،,]\s*ص\.?\s*([٠-٩\d]+))?/g;
  C.cites = function (answer) {
    const out = []; let m;
    const mk = (m) => {
      const band = m[2] ? dig(m[2]) : (m[3] ? (/تعريف/.test(m[3]) ? 'تعريفات' : /حاشي/.test(m[3]) ? 'حاشية' : /غلاف/.test(m[3]) ? 'غلاف' : /تاريخ/.test(m[3]) ? 'تاريخ' : 'مستند') : null);
      return { std: +dig(m[1]), band, page: m[4] ? +dig(m[4]) : null, at: m.index, raw: m[0] };
    };
    CITE_RX.lastIndex = 0;
    const spans = [];
    while ((m = CITE_RX.exec(answer))) {
      const c = mk(m); out.push(c); spans.push([m.index, m.index + m[0].length]);
      /* (١١) بندٌ ثانٍ في العزو نفسه: «بند ٣/٢ و٩/٩» يُفحص كل بندٍ منه */
      if (m[2]) {
        const tail = m[0].slice(m[0].indexOf(m[2]) + m[2].length);
        if (!c.page) { const pm = /ص\.?\s*([٠-٩\d]+)/.exec(tail); if (pm) c.page = +dig(pm[1]); }
        const XR = /(?:^|[\s،,])(?:و|،|,)\s*(?:(?:ال)?بند\s*)?([٠-٩\d]+(?:\/[٠-٩\d]+)+|[٠-٩\d]+(?=\s*(?:[\/،,]\s*ص|\])))/g;
        let x; while ((x = XR.exec(tail.split(/ص\.?\s*[٠-٩\d]/)[0]))) out.push({ std: c.std, band: dig(x[1]), page: c.page, at: m.index, raw: m[0] });
      }
    }
    CITE_RX2.lastIndex = 0;
    while ((m = CITE_RX2.exec(answer))) {
      if (spans.some(([a, b]) => m.index >= a && m.index < b)) continue;
      out.push(mk(m));
    }
    out.sort((a, b) => a.at - b.at);
    return out;
  };

  /* ---------- الجمل الحكمية المرسلة (بلا موضع) ---------- */
  const RULE_RX = /(?:^|[\s«(])[وف]?(?:لا\s+)?(?:يجوز|تجوز|يجب|تجب|يشترط|تشترط|يمتنع|يمنع|تمنع|يحرم|تحرم|يصح|تصح|ينعقد|يلزم|تلزم|يستحق|يُعتبر|يعتبر|تلتزم|يلتزم|ينبغي|يتعين|يحق|يبطل|يفسد|يكره|يستحب|لا بد|لا مانع|لا بأس|الأصل أن|الأصل في|الضابط|بشرط|على المؤسسة|للمؤسسة أن|ليس للمؤسسة|ليس له|جائز|جائزة|محرم|محرمة|ممنوع|ممنوعة|واجب|باطل|مشروع|مشروعة)(?=[\s،.؛:]|$)/;
  const SKIP_RX = /(?:لم يرد|لم تتعرض|لم يتناول|لا يوجد في المواضع|المواضع المعروضة|هذا مفهوم النص|^\s*السؤال\s*:|الشواهد:|المواضع ذات العلاقة:|الجواب:)/;   /* (١١) يُستثنى عنوان «السؤال:» لا كل جملةٍ فيها لفظ السؤال */
  C.sentences = function (text) {
    return String(text || '')
      .split(/(?<=[.؟!])\s+(?!\[)|\n+(?!\s*\[)/)
      .map(x => x.trim()).filter(x => x.length > 12);
  };
  C.audit = function (answer) {
    /* يُفحص متن الجواب فقط، دون قسمي الشواهد والمواضع ذات العلاقة */
    const cut = String(answer || '').split(/\n\s*(?:الشواهد\s*:|المواضع ذات العلاقة\s*:)/)[0];
    const out = [];
    const S = C.sentences(cut);
    const bare = x => String(x).replace(/[\u064B-\u0652\u0640]/g, '');   /* (١١) التشكيل يُخفي الفعل الحكمي: «يُمنع»، «يُلزَم» */
    const neg = x => /(?:^|[\s،؛])(?:لا|ليس|ليست|غير|يمنع|تمنع|يحرم|تحرم|ممنوع|ممنوعة|محرم|محرمة|باطل|يبطل|يفسد)(?=[\s،.؛:]|$)/.test(AR.words(bare(x)).slice(0, 5).join(' ').replace(/^/, ' '));
    S.forEach((s, i) => {
      if (SKIP_RX.test(s)) return;
      if (!RULE_RX.test(bare(s))) return;
      if (/[:：]\s*$/.test(s)) return;            /* تمهيدٌ لما بعده من بنودٍ معزوّة */
      if (C.cites(s).length) return;
      /* سطر الحكم المجمل («نعم يصح»، «لا يجوز») يتبعه تفصيله المعزوّ مباشرةً: عزوُ التفصيل عزوٌ له */
      const nx = S[i + 1];
      /* (١١) بشرط ألا يخالفه: فإن كان أحدهما نفياً والآخر إثباتاً فهو جملةٌ مرسلة */
      if (AR.words(s).length <= 8 && nx && C.cites(nx).length && neg(s) === neg(nx)) return;
      out.push(s);
    });
    return out;
  };

  /* ضعف المطابقة: أقل من نصف الألفاظ المفتاحية للسؤال وارد في أعلى المواضع */
  C.weak = function (q, places, nav) {
    const stop = new Set(['هل','ما','ماذا','يجوز','حكم','الحكم','في','من','على','الي','عن','او','ان','اذا','ثم','مع','هو','هي','كان','لو','ذلك','هذا','هذه','التي','الذي','لا','نعم','بعد','قبل','كل','عند','له','لها','به','بها']);
    const kw = [...new Set(AR.words(q).filter(w => w.length > 2 && !stop.has(w)))];
    if (kw.length < 3) return false;
    const txt = ' ' + places.slice(0, 8).map(d => AR.norm(d.text + ' ' + (d.masail || []).map(m => m.q || m).join(' '))).join(' ') + ' ';
    const stem = w => w.replace(/^(?:وال|بال|فال|كال|لل|ال|و|ف|ب)/, '');
    const found = kw.filter(w => txt.includes(' ' + w) || txt.includes(stem(w))).length;
    return found / kw.length < 0.5;
  };

  /* ---------- الموضع ---------- */
  C.pg = d => hind(d.page) + (d.page_end && d.page_end !== d.page ? '-' + hind(d.page_end) : '');
  C.bandLabel = d => d.kind === 'def' ? 'التعريفات' : d.kind === 'sanad' ? 'المستند الشرعي' : d.kind === 'note' ? (d.band === 'غلاف' ? 'الغلاف' : 'الحاشية') : d.kind === 'date' ? 'تاريخ الإصدار' : 'بند ' + hind(d.band);
  C.place = d => 'معيار ' + hind(d.std) + ' (' + d.name + ') / ' + C.bandLabel(d) + ' / ص' + C.pg(d);
  C.key = d => d.key || (d.std + '|' + d.band);        /* مفتاح الموضع بعينه */
  C.ck = d => d.ck || (d.std + '|' + d.band);          /* مفتاح العزو كما يكتبه الجواب */

  /* ---------- فهرس المعايير للاستدلال ---------- */
  C.stdIndex = function (maayir) {
    return maayir.slice().sort((a, b) => a.std - b.std)
      .map(m => hind(m.std) + '. ' + m.name + ' [ص' + hind(m.from) + '-' + hind(m.to) + ']').join('\n');
  };

  /* ---------- أمر الاستدلال ---------- */
  C.navPrompt = function (q, cands, maayir, lists, sim) {
    const L = [];
    L.push('أنت مُوجِّهٌ لأداة سؤال على «المعايير الشرعية» الصادرة عن هيئة المحاسبة والمراجعة للمؤسسات المالية الإسلامية (أيوفي).');
    L.push('مهمتك: تحديد موضع السؤال من المعايير، لا الجواب عنه. أجب بـ JSON فقط بلا أي كلام آخر.');
    L.push('');
    L.push('السؤال: ' + q);
    L.push('');
    L.push('فهرس المعايير:');
    L.push(C.stdIndex(maayir));
    L.push('');
    L.push('مواضع مرشَّحة من البحث اللفظي (قد يكون فيها الصواب وقد لا يكون). هذه القائمة للاستدلال فقط ونصوصها مقطوعة: لا تنقل منها شيئاً إلى الجواب، ولا تعرضها على السائل:');
    cands.forEach((d, i) => L.push((i + 1) + '. ' + C.place(d) + ' — ' + norm(d.text).slice(0, 150)));
    if (sim && sim.length) {
      L.push('');
      L.push('أسئلة سابقة قريبة من السؤال ومواضعها (للاستئناس في الموضع فقط):');
      sim.forEach(s => L.push('- ' + s.q + ' → ' + s.m.map(x => 'معيار ' + hind(x.std) + ' بند ' + hind(x.band)).join('، ')));
    }
    if (lists && lists.length) {
      L.push('');
      L.push('القوائم الجامعة (اختر مفتاحها إن كان السؤال سؤال حصرٍ عام):');
      lists.forEach(x => L.push('- ' + x.key + ': ' + x.title + ' (' + hind(x.items.length) + ' موضعاً)'));
    }
    L.push('');
    L.push('أعد هذا الشكل:');
    L.push('{"q":["صياغة بألفاظ المعايير","صياغة أخرى"],"std":[أرقام المعايير المحتملة],"bands":[["رقم معيار","رقم بند"]],"k":["مصطلحات مفتاحية"],"list":"مفتاح قائمة أو null","parts":[{"q":"شق من السؤال","std":[أرقام]}],"out":false,"premise":"افتراض خاطئ في السؤال إن وُجد وإلا null"}');
    L.push('ملاحظات: «out» تعني أن السؤال خارج موضوع المعايير. و«parts» تُملأ إذا كان في السؤال أكثر من مسألة (واقعةٌ فيها عدة أسئلة، أو سؤالٌ ذو شقين، أو فرقٌ بين أمرين): لكل مسألةٍ شقٌّ بصياغته ومعياره، حتى ستة، ولا تُسقط مسألةً منها. ولا تضع في «bands» إلا ما تراه موضعاً ظاهراً. و«list» لا تُختار إلا لسؤال حصرٍ عامٍّ يطلب جمع مواضع موضوع القائمة (مثل: ما المحظورات في المرابحة؟)، لا لسؤالٍ عن حكم مسألةٍ بعينها ولا عن فرقٍ بين أمرين ولا عن تعريف.');
    return L.join('\n');
  };

  C.cleanNav = function (raw, maayir) {
    const o = { q: [], std: [], bands: [], k: [], list: null, parts: [], out: false, premise: null };
    if (!raw || typeof raw !== 'object') return o;
    const nums = new Set(maayir.map(m => m.std));
    if (Array.isArray(raw.q)) o.q = raw.q.filter(x => typeof x === 'string' && x.trim()).slice(0, 4);
    if (Array.isArray(raw.std)) o.std = raw.std.map(Number).filter(n => nums.has(n)).slice(0, 8);
    if (Array.isArray(raw.bands)) o.bands = raw.bands.filter(a => Array.isArray(a) && a.length >= 2)
      .map(a => [Number(a[0]), String(a[1]).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))])
      .filter(a => nums.has(a[0])).slice(0, 10);
    if (Array.isArray(raw.k)) o.k = raw.k.filter(x => typeof x === 'string').slice(0, 10);
    if (typeof raw.list === 'string') o.list = raw.list;
    if (Array.isArray(raw.parts)) o.parts = raw.parts.filter(p => p && typeof p.q === 'string').slice(0, 6);
    o.out = !!raw.out;
    if (typeof raw.premise === 'string' && raw.premise.trim()) o.premise = raw.premise.trim();
    return o;
  };

  /* ---------- بنك الأسئلة: أسئلةٌ بلسان الناس معروفةُ المواضع — مصدرٌ إضافي للمواضع المرشّحة فقط، لا يغيّر ترتيب البحث ---------- */
  const QB = { rows: null };
  C.qbBuild = function (rows) {
    const feats = q => { const P = IX.parse(q); const f = new Set();
      for (const t of P.toks) { if (t.weak) continue; f.add('w' + t.w); const r = (t.roots && t.roots[0]) || (t.stems && t.stems[0]); if (r) f.add('r' + r); }
      return [...f]; };
    const df = new Map(), F = rows.map(r => { const f = feats(r[0]); f.forEach(k => df.set(k, (df.get(k) || 0) + 1)); return f; });
    const N = rows.length, idf = k => Math.log(1 + N / (df.get(k) || 0.5));
    const inv = new Map(), nrm = new Float64Array(N);
    F.forEach((f, i) => { let x = 0; f.forEach(k => { const w = idf(k); x += w * w; let a = inv.get(k); if (!a) inv.set(k, a = []); a.push(i); }); nrm[i] = Math.sqrt(x) || 1; });
    const key = new Map(); IX.docs.forEach((d, i) => key.set(C.key(d), i));
    Object.assign(QB, { rows, feats, idf, inv, nrm, key });
  };
  /* أقرب أسئلة البنك إلى السؤال ← مواضعها (بلا تكرار) */
  C.qbPlaces = function (q, k, thr) {
    if (!QB.rows) return [];
    const f = QB.feats(q); let qn = 0; const sc = new Map();
    f.forEach(x => { const w = QB.idf(x); qn += w * w; (QB.inv.get(x) || []).forEach(i => sc.set(i, (sc.get(i) || 0) + w * w)); });
    qn = Math.sqrt(qn) || 1;
    const top = [...sc.entries()].map(([i, v]) => [v / (qn * QB.nrm[i]), i]).sort((a, b) => b[0] - a[0]).slice(0, (k || 8) * 2);
    const out = [], seen = new Set();
    for (const [v, i] of top) {
      if (v < (thr || 0.2)) break;
      const id = QB.key.get(QB.rows[i][1]); if (id === undefined || seen.has(id)) continue;
      seen.add(id); out.push({ id, sim: v, q: QB.rows[i][0] });
      if (out.length >= (k || 8)) break;
    }
    return out;
  };

  /* ---------- الانتقاء ---------- */
  C.retrieve = function (q, nav, limit) {
    const n = limit || 14;
    const bag = new Map();          /* id → score */
    const add = (res, w) => { for (const [s, id] of res) bag.set(id, (bag.get(id) || 0) + s * w); };
    add(IX.search(q, 40), 1.0);
    (nav.q || []).forEach(x => add(IX.search(x, 30), 0.8));
    (nav.parts || []).forEach(p => add(IX.search(p.q, 25), 0.7));
    /* تعزيز ما وقع في المعايير أو البنود التي رشّحها الاستدلال */
    const stdSet = new Set(nav.std || []);
    const bandSet = new Set((nav.bands || []).map(a => a[0] + '|' + a[1]));
    for (const [id, s] of bag) {
      const d = IX.docs[id];
      let f = 1;
      if (stdSet.has(d.std)) f *= 1.6;
      if (bandSet.has(C.ck(d))) f *= 3;
      bag.set(id, s * f);
    }
    /* البنود التي عيّنها الاستدلال تدخل ولو لم يبلغها البحث */
    for (const [std, band] of (nav.bands || [])) {
      const id = IX.byKey.get(std + '|' + band);
      if (id !== undefined && !bag.has(id)) bag.set(id, 1e3);
    }
    const out = [...bag.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(e => e[0]);
    /* لكل شقٍّ من السؤال المركّب أقربُ موضعيه، فلا تستأثر مسألةٌ واحدة بالمواضع */
    for (const p of (nav.parts || [])) {
      const ps = new Set((Array.isArray(p.std) ? p.std : []).map(Number));
      let res = IX.search(p.q, 8);
      if (ps.size) { const inStd = res.filter(r => ps.has(IX.docs[r[1]].std)); if (inStd.length) res = inStd; }
      for (const [, id] of res.slice(0, 2)) if (!out.includes(id)) out.push(id);
    }
    /* (١٦) البحث داخل المعايير التي عيّنها الاستدلال: أفضل بنودها للسؤال ولصياغاته تدخل ولو غلبتها نتائج معايير أخرى */
    for (const s of (nav.std || []).slice(0, 3)) {
      const sc = new Map();
      /* (١٦) وتُضاف الألفاظ المفتاحية التي استخرجها الاستدلال، فهي مرادفات السائل بلفظ المعايير */
      const kk = (nav.k || []).length ? [nav.k.join(' '), q + ' ' + nav.k.join(' ')] : [];
      for (const qq of [q].concat(nav.q || [], kk)) for (const [v, id] of IX.search(qq, 400)) {
        const d = IX.docs[id]; if (d.std !== s || (d.kind || 'band') !== 'band') continue;
        sc.set(id, (sc.get(id) || 0) + v);
      }
      [...sc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([id]) => { if (!out.includes(id)) out.push(id); });
    }
    /* غلاف المعيار الذي طُوِّر إلى رقمٍ آخر (٢ ← ٦١، ٣٣ ← ٦٠): يدخل متى عيّن الاستدلال معياره، ليُحال منه إلى المعيار الجديد */
    for (const s of (nav.std || [])) { const id = IX.byKey.get(s + '|غلاف'); if (id !== undefined && !out.includes(id)) out.push(id); }
    /* مواضع أقرب أسئلة البنك تُلحق بآخر المنتقى إن لم تكن فيه (لا تتقدم على نتائج البحث) */
    for (const x of C.qbPlaces(q, 4, 0.3)) if (!out.includes(x.id)) out.push(x.id);
    /* صمّام أمان: أفضل نتيجتين للسؤال الأصلي لا تسقطان */
    for (const [, id] of IX.search(q, 2)) if (!out.includes(id)) out.push(id);
    return out.map(id => IX.docs[id]);
  };

  /* ---------- الجمع: البند وجيرانه ومستنده ---------- */
  /* (٢٢) التعليلات: لكل مسألةٍ من الكشاف سجلٌ بدليلها وعلتها من «مستند الأحكام الشرعية» للمعيار نفسه، أو بأن المستند لم يعلّلها */
  C.TAAL = null;
  const pnum = p => { const m = /\d+/.exec(dig(String(p || ''))); return m ? +m[0] : null; };
  C.taalBuild = function (taal, kashaf) {
    const byI = new Map((kashaf || []).map(k => [k.i, k]));
    const byBand = new Map(), all = [];
    for (const [i, r] of Object.entries(taal || {})) {
      const k = byI.get(+i); if (!k) continue;
      const rec = Object.assign({ i: +i, q: k.q, kpage: k.page }, r);
      all.push(rec);
      const key = r.std + '|' + r.band;
      if (!byBand.has(key)) byBand.set(key, []);
      byBand.get(key).push(rec);
    }
    C.TAAL = { byBand, all };
    return all.length;
  };
  C.taalOf = (std, band) => (C.TAAL && C.TAAL.byBand.get(std + '|' + band)) || [];
  /* بندٌ عنوانٌ لا تعليل له في نفسه: تُضمّ إليه تعليلات بنوده الفرعية (مسقطات كذا، شروط كذا، آثار كذا) */
  C.taalDeep = function (std, band) {
    const own = C.taalOf(std, band);
    if (!C.TAAL || own.some(C.taalHas)) return own;
    const kids = [];
    for (const [k, rs] of C.TAAL.byBand) if (k.startsWith(std + '|' + band + '/')) rs.filter(C.taalHas).forEach(r => kids.push(r));
    return own.concat(kids.slice(0, 8));
  };
  C.taalHas = r => !!(r && ((r.dalil && r.dalil.quote) || (r.illa && r.illa.quote)));
  C.taalIhala = r => !!(r && r.ihala && r.ihala.quote);
  /* عزو الإحالة: من المستند الشرعي أو من نص البند نفسه */
  C.taalIhalaCite = r => r.ihala.src === 'نص البند' ? ' [معيار ' + hind(r.std) + ' / بند ' + hind(r.band) + ' / ص' + hind(pnum(r.ihala.page) || '') + ']' : ' [معيار ' + hind(r.std) + ' / المستند الشرعي / ص' + hind(pnum(r.ihala.page) || '') + ']';
  C.taalInband = r => { const m = r && r.inband && /«([^»]{6,400})»/.exec(r.inband); return m ? m[1] : ''; };
  /* موضع المستند الذي فيه نصُّ الدليل أو العلة: من المعيار نفسه، في صفحته، ويُقدَّم ما احتوى أول النص */
  C.taalDocs = function (rec) {
    const out = [];
    for (const part of ['dalil', 'illa', 'ihala']) {
      const x = rec[part]; if (!x || !x.quote || (part === 'ihala' && x.src === 'نص البند')) continue;
      const p = pnum(x.page); if (!p) continue;
      const head = norm(x.quote).replace(/[^\u0621-\u064A]/g, '').slice(0, 24);
      let best = -1, near = -1;
      IX.docs.forEach((d, i) => {
        if (d.std !== rec.std || (d.kind !== 'sanad' && d.kind !== 'note')) return;
        const t = norm(d.text).replace(/[^\u0621-\u064A]/g, '');
        if (head && t.includes(head) && best < 0) best = i;
        else if (near < 0 && d.kind === 'sanad' && d.page <= p + 1 && p <= (d.page_end || d.page) + 1) near = i;
      });
      if (best < 0) best = near;
      if (best >= 0 && !out.includes(best)) out.push(best);
    }
    return out;
  };
  C.taalLine = function (r) {
    const P = p => ' [معيار ' + hind(r.std) + ' / المستند الشرعي / ص' + hind(pnum(p) || '') + ']';
    let s = '- مسألة «' + norm(r.q) + '» [معيار ' + hind(r.std) + ' / بند ' + hind(r.band) + ']: ';
    const parts = [];
    if (r.dalil && r.dalil.quote) parts.push('الدليل (' + (r.dalil.kind || 'أخرى') + '): «' + norm(r.dalil.quote) + '»' + P(r.dalil.page));
    if (r.illa && r.illa.quote) parts.push('العلة: «' + norm(r.illa.quote) + '»' + P(r.illa.page));
    if (C.taalIhala(r)) parts.push((parts.length ? 'وأحال نص المعيار فيها: «' : 'لم يذكر المستند الشرعي لها دليلًا ولا علة، وأحال نص المعيار فيها: «') + norm(r.ihala.quote) + '»' + C.taalIhalaCite(r));
    if (!parts.length) parts.push('لم يذكر المستند الشرعي لها تعليلًا' + (C.taalInband(r) ? '؛ وفي نص البند نفسه: «' + C.taalInband(r) + '» [معيار ' + hind(r.std) + ' / بند ' + hind(r.band) + ']' : ''));
    return s + parts.join(' — ');
  };

  C.gather = function (docs, opts) {
    opts = opts || {};
    const seen = new Set(), out = [];
    const push = d => { const k = C.key(d); if (seen.has(k)) return; seen.add(k); out.push(d); };
    /* (١٥) سؤال العلة والدليل: مسألة المستند المقابلة لكل بندٍ من أعلى البنود تأتي عقبه، ثم أقرب مسائل المستند للسؤال في معاييرها */
    /* (١٥) السؤال ذو المقدمة الخاطئة يُجاب بالدليل كذلك، وإن لم يُصَغ سؤالَ علّة */
    const WS = opts.q && ((IX.wantSanad && IX.wantSanad(opts.q)) || opts.premise);
    if (WS) {
      const top = docs.filter(x => (x.kind || 'band') === 'band').slice(0, 4);
      const stds = new Set(top.map(x => x.std));
      docs.forEach(d => {
        push(d);
        if (top.includes(d)) {
          const own = IX.sanadOf.get(d.std + '|' + d.band) || [];
          const par = own.length ? [] : (IX.sanadOf.get(d.std + '|' + d.band.split('/').slice(0, -1).join('/')) || []);
          own.concat(par).slice(0, 2).forEach(i => push(IX.docs[i]));
          /* (٢٢) ومواضع المستند التي فيها دليل مسائل هذا البند وعلتها بحسب سجل التعليل */
          if (C.TAAL) C.taalDeep(d.std, d.band).filter(C.taalHas).flatMap(C.taalDocs).slice(0, 4).forEach(i => push(IX.docs[i]));
        }
      });
      IX.search(opts.q, 300).map(r => IX.docs[r[1]]).filter(d => d.kind === 'sanad' && stds.has(d.std)).slice(0, 2).forEach(push);
    } else docs.forEach(push);
    /* الإخوة والأب: الحكم الخاص كثيراً ما يكون في بندٍ مجاور */
    const extra = [];
    for (const d of docs.filter(x => (x.kind || 'band') === 'band').slice(0, 6)) {
      const segs = d.band.split('/');
      const parent = segs.slice(0, -1).join('/');
      for (const [k, id] of IX.byKey) {
        const o = IX.docs[id];
        if (o.std !== d.std || (o.kind || 'band') !== 'band') continue;
        const os = o.band.split('/');
        const sameParent = os.length === segs.length && os.slice(0, -1).join('/') === parent;
        const isParent = o.band === parent;
        const isChild = os.length === segs.length + 1 && o.band.startsWith(d.band + '/');
        if (sameParent || isParent || isChild) extra.push(o);
      }
    }
    extra.forEach(push);
    const bands = new Set(out.filter(d => (d.kind || 'band') === 'band').map(d => d.std + '|' + d.band));
    const hasChild = d => [...bands].some(k => k.startsWith(d.std + '|' + d.band + '/'));
    const kept = out.filter(d => (d.kind || 'band') !== 'band' || !(norm(d.text).length < 70 && /[:：]\s*$/.test(norm(d.text)) && hasChild(d)));
    return kept.slice(0, opts.max || 34);
  };

  /* ---------- القائمة الجامعة: تُقصر على معايير السؤال ولا تُرفق كلها ---------- */
  C.trimList = function (list, nav, places) {
    if (!list || !list.items) return null;
    if (list.key === 'tawarikh') return { key: list.key, title: list.title, items: list.items, total: list.items.length, cut: false };
    const stds = new Set([...(nav.std || []), ...places.slice(0, 8).map(d => d.std)]);
    let items = list.items.filter(it => stds.has(it.std));
    if (!items.length) items = list.items;
    return { key: list.key, title: list.title, items: items.slice(0, 90), total: list.items.length, cut: items.length < list.items.length || items.length > 90 };
  };

  /* ---------- أمر الجواب ---------- */
  C.answerPrompt = function (q, places, nav, list, mode) {
    const L = [];
    L.push('أنت تجيب عن سؤالٍ من «المعايير الشرعية» (أيوفي) من المواضع المرفقة وحدها.');
    L.push('');
    L.push('قواعد لازمة:');
    L.push('١. مصدر الجواب المواضع المرفقة أدناه فقط. ولا تنقل حرفاً من علمك السابق ولو كنت موقناً به.');
    L.push('١/أ. **كل جملةٍ فيها حكمٌ أو قيدٌ أو شرطٌ أو تعريف** يجب أن ينتهي سطرُها بموضعه هكذا [معيار … / بند … / ص…]. والجملة الحكمية بلا موضعٍ مخالفةٌ صريحة، وستُعلَّم آلياً وتُعرض على أنها مرسلة لا يُعتمد عليها.');
    L.push('١/ب. لا تكتب جملةً حكميةً من حفظك البتة، ولو كانت عندك من المعلوم الذي لا يُشك فيه، ولو كانت في المعايير قطعاً. فإن لم تجدها في المرفق فقل: «لم يرد في المعايير ما يتناول هذا».');
    L.push('١/ج. العزو لا يصحّ إلا إلى معيارٍ وبندٍ **موجودين في المرفق أدناه بأرقامهما**. ولا تستحضر رقم بندٍ من ذاكرتك ولو ظننته صواباً؛ فالرقم المستحضر خطأٌ وإن طابق.');
    L.push('١/د. التوطئة والتمهيد والتحليل: اجعلها قليلة، وما كان منها خبراً عن المعايير فله حكم الجملة الحكمية في وجوب الموضع.');
    L.push('٢. الحكم يؤخذ من «نص المعيار». وأما «مستند الأحكام الشرعية» فللتعليل والدليل لا للحكم؛ وإذا نقلت منه فابدأ الجملة بـ«ومستنده:» مرةً واحدة، ولا تكرر كلمة «المستند» في الجملة نفسها.');
    L.push('٣. كل حكمٍ مقرونٌ بموضعه هكذا: [معيار ٨ / بند ٢/١ / ص١٨٣]، ولا تذكر موضعاً ليس في المرفق. وانقل العزو من عنوان الموضع المرفق كما هو: فما عنوانه «التعريفات» يُعزى [معيار ٨ / التعريفات / ص١٨٢]، وما عنوانه «المستند الشرعي» يُعزى [معيار ٨ / المستند الشرعي / ص١٧٧].');
    L.push('٣/أ. المواضع المعنونة «المستند الشرعي» للتعليل والدليل فقط: لا تأخذ منها حكماً لم يرد في نص المعيار. والمواضع المعنونة «التعريفات» لبيان معنى المصطلح.');
    L.push('٤. لا تنسب إلى المعايير ما لم يرد فيها نصاً أو معنىً ظاهراً. وإن ترددت فلا تذكره.');
    L.push('٥. لا تخلط بين حكمين متقاربين، ولا تجعل الاستثناء أصلاً، واذكر القيد المؤثر.');
    L.push('٦. إن كان الجواب يختلف باختلاف ما لم يذكره السائل ففصّل الحالات.');
    L.push('٧. إذا أخذت حكماً من مفهوم النص لا من لفظه فقل في آخر الجواب سطراً واحداً: «وهذا مفهوم النص لا منطوقه». وإن كان الحكم منصوصاً بلفظه أو بمعناه الظاهر فلا تقل ذلك البتة.');
    L.push('٨. لا تحترز عن صورةٍ لم يذكرها السائل، ولا تكتب «النص يتناول كذا، ولم يتعرض لكذا» إلا إذا ذكر السائلُ نفسُه في سؤاله وصفاً مؤثراً لا يتناوله أي موضعٍ مرفق؛ فتقول حينئذٍ في سطرٍ واحد: «ولم يرد في المعايير حكمُ كذا». وما نصّ عليه موضعٌ مرفق ولو بعمومه فهو داخلٌ فيه.');
    L.push('٩. إن سأل السائل بلفظٍ غير لفظ المعايير وكان معناه داخلاً في مصطلحٍ من المعايير فأجب به مباشرةً («هذا من الجائحة…»). فإن وافقه في اللفظ وخالفه في المعنى (كالتمويل الجماعي في المعايير وهو تمويلٌ مجمّع بين مؤسسات) فبيّن الفرق ولا تُنزل أحدهما على الآخر.'); L.push('٩/أ. ولا تقل «لم يرد هذا اللفظ» إلا إذا كان المصطلح نفسه محلَّ السؤال (كتعريفه أو حكمه باسمه)، فتقولها مرة واحدة.');
    L.push('١٠. لا تقل «لم أجد» ولا «لم يتعرض» حتى تقرأ كل موضعٍ مرفقٍ إلى آخره، وتراجع البنود المجاورة.');
    L.push('١١. النصوص مستخرَجة آلياً، فلا تنقل رقماً أو مدةً إلا إن كان واضحاً.');
    L.push('١١/ب. لا تتكلم عن نفسك ولا عن الأداة: لا ضمير متكلم («لم أجد»، «أوردته»، «لم أستخرج»)، ولا ألفاظ «المواضع المرفقة» و«المرفق» و«القائمة الجامعة» و«المعايير المعروضة». وإن لم يرد شيءٌ فقل: «لم يرد في المعايير ما يتناول كذا».');
    L.push('١١/د. اقتصر على ما يجيب السؤال: لا تسرد بنوداً لم يُسأل عنها، ولا تكرر الحكم بعبارتين. ولا تبدأ الجواب بـ«ومستنده:»، بل بالحكم، ثم «ومستنده:» مرةً واحدة بعده. وما استنبطته أنت فلا تعزه إلى بند، بل قل قبله: «ويُفهم منه».');
    L.push('١١/ج. ما نقلته من المستند الشرعي فعزوه إلى [معيار … / المستند الشرعي / ص…] بصفحته المذكورة، لا إلى البند وصفحته.');
    L.push('١١/أ. اكتب بعبارة الفقهاء المحرَّرة: جملٌ تامة موجزة بألفاظ المعايير ومصطلحاتها، بلا حشوٍ ولا ركاكة ولا أسلوبٍ صحفي أو مترجَم، ولا عباراتٍ مثل «بشكل» و«يتم» و«عبارة عن» و«بمعنى أن». وسمِّ كل عقدٍ أو طرفٍ باسمه الصريح، ولا تُشِر إليه بـ«هذا» و«ذاك» و«الأول» و«الثاني».');
    if (nav && nav.premise) L.push('١٢. قد يكون في السؤال افتراضٌ خاطئ: ' + nav.premise + ' — فلا تكتب «تصحيح الافتراض» إلا إذا ناقض السؤالُ نصَّ موضعٍ مرفق صراحةً، فتصحّحه في سطر واحد بموضعه.');
    L.push('١٢/أ. إن اعترض السائل بأمرٍ («مع أن…»، «بما أن…»، «قيل…») فأجب عن اعتراضه من المستند الشرعي إن وُجد في المرفق.');
    if (nav && nav.parts && nav.parts.length) L.push('١٣. السؤال ذو شقوق، فاجعل لكل شقٍّ رقمه وجوابه، ولا تترك شقاً ما دام في المرفق ما يتناوله.');
    const WS0 = (IX.wantSanad ? IX.wantSanad(q) : false) || !!(nav && nav.premise);
    const TREC = (WS0 && C.TAAL) ? places.filter(d => (d.kind || 'band') === 'band').flatMap(d => C.taalDeep(d.std, d.band)).filter((r, j, a) => a.indexOf(r) === j) : [];   /* كل البنود المعروضة بلا حدّ: عددها محدود بالمواضع نفسها */
    if (TREC.length) {
      L.push('١٥. هذا سؤالٌ عن الدليل أو العلة: خذهما من «سجل التعليل» المرفق ومن مواضع المستند المرفقة وحدها. اكتب «الدليل:» في سطر ثم «العلة:» في سطر، كلًّا بعزوه [معيار … / المستند الشرعي / ص…] كما في السجل. الدليل نصٌّ يُحتجّ به (آيةٌ أو حديثٌ أو إجماعٌ أو قرارُ مجمعٍ أو قاعدة)، والعلة وجه الحكم ومعناه الذي بُني عليه؛ فلا تجعل أحدهما مكان الآخر.');
      L.push('١٥/أ. ما كان سجله «لم يذكر المستند الشرعي لها تعليلًا» فقل ذلك بلفظه: «لم يذكر المستند الشرعي تعليلًا لهذا الحكم»، ولا تعلّل من عندك ولا من مستند مسألةٍ أخرى. وإن كان في السجل تعليلٌ من نص البند نفسه فانسبه إلى البند لا إلى المستند.');
      L.push('١٥/ب. لا تقل «لم يذكر المستند تعليلًا» لمسألةٍ في سجلها دليلٌ أو علة.');
      L.push('١٥/د. انقل كل نصٍّ تحت الاسم الذي له في السجل: ما سُجّل «الدليل» يُكتب تحت «الدليل:» كاملًا، ولو كان قول فقيهٍ أو قاعدةً أو قرارًا أو قول بعض الفقهاء؛ وما سُجّل «العلة» يُكتب تحت «العلة:». ولا تقسم نصًّا واحدًا بين الدليل والعلة، ولا تنقل جملةً من أحدهما إلى الآخر. وإن خلا السجل من أحدهما فاكتب في سطره: «لم يذكر المستند الشرعي دليلًا نصيًّا» أو «لم يذكر المستند الشرعي علة»، ولا تملأه من غير السجل.');
      L.push('١٥/هـ. ما كان في سجله «أحال نص المعيار فيها» فاذكر الإحالة بنصها وعزوها، بصيغة: «أحال المعيار في تعليلها إلى …»؛ ولا تقل «لم يذكر تعليلًا» وتسكت، ولا تجعل نص الإحالة دليلًا ولا علة، ولا تأتِ بتعليلٍ من المعيار المحال إليه إلا أن يكون في المواضع المرفقة فتنسبه إليه صراحة.');
    }
    if (WS0) L.push('١٥/ج. إن كانت المسألة المسؤول عن دليلها أو علتها تعريفًا أو بيانَ معنى مصطلح (موضعها «التعريفات» أو سجلها «مسألة تعريف»): فقل أولًا: «لم ينص المعيار على تعليلٍ لهذا التعريف». ثم إن كان في المواضع المرفقة دليلٌ أو علة لمشروعية العقد أو المعاملة التي يُعرَّف بها المصطلح، فقل: «وقد نص المعيار في مشروعية [اسم العقد أو المعاملة] على …» وانقلهما بعزوهما، منسوبَين إلى المشروعية لا إلى التعريف. ولا تكتب «الدليل:» و«العلة:» للتعريف نفسه.');
    if (list) L.push('١٤. هذا سؤال حصر، والقائمة المرفقة هي أساس الحصر، فلا تُسقط منها ما يتصل بالسؤال، واجعل كل بندٍ في سطر بموضعه.' + (list.cut ? ' والقائمة المرفقة مقصورةٌ على معايير السؤال، فإن كان السؤال أعمّ فنبّه على أن الحصر في حدود المعروض.' : ''));
    L.push('');
    L.push('شكل الجواب:');
    L.push('الجواب:');
    L.push('(أول سطرٍ تحت «الجواب:» هو الحكم: نعم/لا/يجوز/لا يجوز…، وينتهي هو نفسه بموضعه بين معقوفين، ولا يُترك عزوه للسطر الذي بعده. ولا تكتب شيئاً قبل «الجواب:»)');
    L.push('… ' + (mode === 'short' ? '(سطر إلى ثلاثة)' : '(مفصَّل بقدر الحاجة)'));
    L.push('');
    L.push('الشواهد:');
    L.push('- [معيار … / بند … / ص…] «عبارة منقولة حرفاً من نص الموضع»');
    L.push('');
    L.push('المواضع ذات العلاقة:');
    L.push('- [معيار … / بند … / ص…] وجه العلاقة في سطر');
    L.push('');
    L.push('السؤال: ' + q);
    L.push('');
    L.push('المواضع المرفقة:');
    const WS = (IX.wantSanad ? IX.wantSanad(q) : false) || !!(nav && nav.premise);
    places.forEach(d => {
      L.push('');
      L.push('【' + C.place(d) + '】' + (d.minor && d.kind !== 'band' && d.kind ? ' — ' + d.minor : '') + (d.kind === 'sanad' ? ' (للتعليل لا للحكم)' : ''));
      L.push(norm(d.text).slice(0, 4000));
      if (d.sanad && d.sanad.trim()) L.push('(المستند الشرعي لهذا البند — للتعليل لا للحكم' + (d.sanadPage ? '؛ يُعزى إليه هكذا: [معيار ' + hind(d.std) + ' / المستند الشرعي / ص' + hind(d.sanadPage) + ']' : '') + '): ' + norm(d.sanad).slice(0, WS ? 3000 : 900));
    });
    if (TREC.length) {
      L.push('');
      L.push('【سجل التعليل: دليل مسائل البنود المرفقة وعلتها من «مستند الأحكام الشرعية» للمعيار نفسه】');
      TREC.forEach(r => L.push(C.taalLine(r)));
    }
    if (list && list.items) {
      L.push('');
      L.push('【القائمة الجامعة: ' + list.title + '】');
      list.items.forEach(it => L.push('- [معيار ' + hind(it.std) + (it.band === 'تاريخ' ? ' / تاريخ الإصدار' : it.band === 'تعريفات' ? ' / التعريفات' : it.band ? ' / بند ' + hind(it.band) : '') + ' / ص' + hind(it.page) + '] ' + norm(it.t).slice(0, 300)));
    }
    /* (١٧) حصر ما يجوز العزو إليه نصاً، فلا يُحال إلى بندٍ من الذاكرة */
    const allowed = [], seenA = new Set();
    places.forEach(d => {
      const a = 'معيار ' + hind(d.std) + ' / ' + C.bandLabel(d); if (!seenA.has(a)) { seenA.add(a); allowed.push(a); }
      /* (١٩) والمستند الملحق بالبند يُعزى إليه أيضاً */
      const b = 'معيار ' + hind(d.std) + ' / المستند الشرعي';
      if (d.sanad && d.sanad.trim() && !seenA.has(b)) { seenA.add(b); allowed.push(b); }
    });
    TREC.filter(C.taalHas).forEach(r => { const b = 'معيار ' + hind(r.std) + ' / المستند الشرعي'; if (!seenA.has(b)) { seenA.add(b); allowed.push(b); } });
    L.push('');
    L.push('【لا تُحِل إلا إلى هذه المواضع، ولا تذكر رقم بندٍ أو معيارٍ غيرها ولو ذكره السؤال أو ظننته】');
    L.push(allowed.join(' — '));
    /* (١٦) إن ضعفت مطابقة المواضع لألفاظ السؤال نُبِّه المحرِّر */
    if (C.weak(q, places, nav)) {
      L.push('');
      L.push('【تنبيه: المواضع المرفقة قد لا تتناول واقعة السؤال. فإن لم تجد حكمها فيها بنصه أو بمعنى ظاهر منه فاكتب: «لم يرد في المعايير ما يتناول هذه الصورة» ثم اذكر أقرب موضعٍ مرفق إن وُجد، ولا تُكمل من علمك】');
    }
    return L.join('\n');
  };

  /* (٢٠) النظرة الثانية: إذا قال الجواب «لم يرد» والاستدلال عيّن معياراً، يُبحث داخل ذلك المعيار وحده
     بالسؤال وصياغاته وألفاظه المفتاحية معاً، وتُعرض أفضل بنوده مما لم يُعرض قبلُ */
  C.secondLook = function (q, nav, places, n) {
    n = n || 12;
    const have = new Set(places.map(d => C.key(d)));
    const qs = [q].concat(nav.q || []);
    if ((nav.k || []).length) { qs.push(nav.k.join(' ')); qs.push(q + ' ' + nav.k.join(' ')); qs.push((nav.q || []).join(' ') + ' ' + nav.k.join(' ')); }
    const out = [];
    for (const s of (nav.std || []).slice(0, 3)) {
      const sc = new Map();
      for (const qq of qs) {
        const res = IX.search(qq, 600).filter(r => IX.docs[r[1]].std === s);
        res.slice(0, 40).forEach(([v, id], i) => sc.set(id, (sc.get(id) || 0) + 1 / (i + 3)));   /* دمجٌ بالرتبة لا بالدرجة */
      }
      [...sc.entries()].sort((a, b) => b[1] - a[1]).map(e => IX.docs[e[0]])
        .filter(d => !have.has(C.key(d))).slice(0, n).forEach(d => out.push(d));
    }
    return out;
  };
  C.SECOND_NOTE = '【قلتَ في جوابٍ سابق إن المعايير لم يرد فيها ما يتناول السؤال، ثم أُضيفت مواضع من المعيار نفسه لم تُعرض عليك أول مرة. اقرأها كلها، فإن وجدت فيها حكم الواقعة بنصه أو بمعنى ظاهر منه فأجب به على الشكل المطلوب، وإلا فأبقِ «لم يرد في المعايير ما يتناول هذه الصورة»】';

  /* ---------- التحقق الآلي ---------- */
  const strip = s => AR.norm(s || '').replace(/\s+/g, ' ');
  /* ---------- أمر التصحيح عند ضبط عزوٍ غير مرفق أو جملةٍ مرسلة ---------- */
  C.fixPrompt = function (q, answer, V, places) {
    const L = [];
    L.push('جوابُك السابق خالف القاعدة الأولى. صحِّحه الآن، ولا تعتذر ولا تشرح، بل أعد الجواب كاملاً مصحَّحاً على الشكل نفسه.');
    L.push('');
    const bad = V.cites.filter(c => !c.supplied);
    if (bad.length) {
      L.push('أولاً: عزوتَ إلى مواضع **لم تُعرض عليك**، فهي من حفظك لا مما قرأت:');
      bad.forEach(c => L.push('- ' + c.raw));
      L.push('احذف كل حكمٍ بُني عليها، أو أبدِله بما يقابله في المواضع المرفقة إن وُجد. ولا تُبقِ منها شيئاً.');
      L.push('');
    }
    const bp = V.cites.filter(c => c.supplied && !c.pageOk);
    if (bp.length) {
      L.push('ثانياً: أرقام صفحاتٍ لا تطابق بنودها:');
      bp.forEach(c => L.push('- ' + c.raw));
      L.push('خُذ رقم الصفحة من عنوان الموضع المرفق نفسه، لا من تقديرك.');
      L.push('');
    }
    if (V.loose && V.loose.length) {
      L.push('ثالثاً: جملٌ حكميةٌ بلا موضع — وهذه مظنّة النقل من الحفظ:');
      V.loose.slice(0, 8).forEach(x => L.push('- ' + x.slice(0, 160)));
      L.push('لكل واحدةٍ منها: إمّا أن تُلحق بها موضعها من المرفق، وإمّا أن تحذفها. ولا ثالث.');
      L.push('');
    }
    if (V.taalDeny && V.taalDeny.length) {
      L.push('رابعاً: قلتَ إن المستند الشرعي لم يذكر تعليلًا، وفي سجل التعليل لهذه المسألة دليلٌ أو علة:');
      V.taalDeny.forEach(r => L.push(C.taalLine(r)));
      L.push('فاذكره بنصه وعزوه، ولا تنفِه. وإن كان في السجل إحالةٌ فاذكر الإحالة بنصها وعزوها.');
      L.push('');
    }
    if (V.taalMix && V.taalMix.length) {
      L.push('خامساً: وضعتَ نصًّا تحت غير اسمه؛ فما في السجل «دليلًا» كتبتَه علة، أو العكس. وهذا سجل المسألة:');
      V.taalMix.forEach(r => L.push(C.taalLine(r)));
      L.push('فاكتب ما سُجّل دليلًا تحت «الدليل:» كاملًا، وما سُجّل علةً تحت «العلة:»، ولا تقسم نصًّا بينهما.');
      L.push('');
    }
    L.push('المواضع المرفقة هي هذه وحدها، فلا تعزُ إلى غيرها (وانقل العزو منها كما هو):');
    places.forEach(d => L.push('- 【' + C.place(d) + '】 ' + norm(d.text).slice(0, 260)));
    L.push('');
    L.push('السؤال: ' + q);
    L.push('');
    L.push('جوابك السابق:');
    L.push(answer);
    return L.join('\n');
  };

  /* ---------- الفروق: أمر الاستنباط المقيَّد ---------- */
  /* ---------- مواضع المقارنة: لكل طرفٍ مواضعه، ومعها المواضع التي تذكر الأمرين معاً (وفيها الفرق المنصوص غالباً) ---------- */
  /* مواضع أحد طرفي الفرق (يُمتحن بها اقتراح خانتي الفروق أيضاً) */
  C.diffSide = function (term) {
    const res = IX.search(term, 6).map(r => IX.docs[r[1]]);
    const defs = IX.search('تعريف ' + term, 6).map(r => IX.docs[r[1]]).filter(d => d.kind === 'def').slice(0, 2);
    return C.gather(defs.concat(res), { max: 12 });
  };
  C.diffPlaces = function (a, b) {
    const side = C.diffSide;
    const core = t => AR.norm(t).split(' ').map(w => w.replace(/^(?:وال|بال|لل|ال)/, '')).filter(w => w.length > 2 && !AR.STOP.has(w) && !AR.WEAK.has(w));
    const A = core(a), B = core(b);
    const onlyA = A.filter(w => !B.includes(w)), onlyB = B.filter(w => !A.includes(w));
    const both = [];
    if (A.length && B.length) {
      const need = (onlyA.length ? onlyA : A), need2 = (onlyB.length ? onlyB : B);
      for (const d of IX.docs) {
        if (d.kind === 'date' || d.kind === 'note') continue;
        const t = ' ' + AR.norm(d.text) + ' ';
        const hasAll = ws => ws.every(w => t.includes(w));
        if (hasAll(A) && hasAll(B) && hasAll(need) && hasAll(need2)) both.push(d);
      }
      const topStd = new Set([a, b].flatMap(t => IX.search(t, 3).map(r => IX.docs[r[1]].std)));
      const sc = d => { const t = AR.norm(d.text);
        return (/(فرق|يفترق|تفترق|تمييز|يتميز|تتميز|تختلف|يختلف|بخلاف|ليست|شبيه|تشبه|يشبه)/.test(t) ? 3 : 0) + (topStd.has(d.std) ? 2 : 0) + (d.kind === 'def' ? 1 : 0) - (t.length < 60 ? 4 : 0) - Math.min(2, t.length / 1500); };
      both.sort((x, y) => sc(y) - sc(x) || x.text.length - y.text.length);
    }
    const seen = new Set(); const uniq = arr => arr.filter(d => { const k = C.key(d); if (seen.has(k)) return false; seen.add(k); return true; });
    const S = uniq(both.slice(0, 6)), P1 = uniq(side(a)), P2 = uniq(side(b));
    return { P1, P2, both: S };
  };

  C.diffPrompt = function (aName, aPlaces, bName, bPlaces, both) {
    const L = [];
    L.push('بيِّن **الفرق الجوهري** بين «' + aName + '» و«' + bName + '» من المواضع المرفقة وحدها من المعايير الشرعية (أيوفي).');
    L.push('');
    L.push('المطلوب فرقٌ دقيق، لا مقابلةٌ بين أحكام الطرفين:');
    L.push('١. ابدأ بسطرٍ عنوانه «الفرق الجوهري:» تذكر فيه — في جملةٍ أو جملتين — ما يفترق به أحدهما عن الآخر في حقيقته (محل العقد، أو طبيعة الالتزام، أو صفة أحد الطرفين، أو من تؤول إليه السلعة…). ادخل في الفرق مباشرة، مسمِّياً كلَّ طرفٍ باسمه: «' + aName + ' كذا، و' + bName + ' كذا».');
    L.push('١/أ. لا تقل إنهما «ليسا عقدين مختلفين» ولا إن أحدهما «ليس عقداً مغايراً» أو «صورةٌ من الآخر» أو «تطبيقٌ له»، ولا تصدِّر الجواب بنفيٍ من هذا الجنس؛ المطلوب بيان ما يفترقان فيه لا الحكم على جنسهما.');
    L.push('١/ب. سمِّ كلَّ طرفٍ باسمه الصريح («' + aName + '»، «' + bName + '») في كل جملة، ولا تُشِر إليهما بـ«هذا» و«ذاك» ولا «الأول» و«الثاني» ولا «الأخير» ولا بضميرٍ يحتمل الطرفين.');
    L.push('١/ج. اكتب بعبارة الفقهاء المحرَّرة: جملٌ تامة موجزة بألفاظ المعايير ومصطلحاتها (العقد، المحل، العوض، الذمة، القبض، الضمان، اللزوم…)، بلا حشوٍ ولا ركاكة ولا أسلوبٍ صحفي أو مترجَم، ولا عباراتٍ مثل «بشكل» و«يتم» و«عبارة عن» و«بمعنى أن».');
    L.push('٢. ثم تحت «ما يترتب عليه:» اذكر من فرقين إلى خمسة من الفروق المؤثرة في الحكم فقط، كل فرقٍ في جملةٍ واحدة تنصّ على الفرق نفسه، مع تسمية كل طرفٍ باسمه («' + aName + ' يجوز فيه كذا، و' + bName + ' لا يجوز فيه»)، وتنتهي بموضع كل جانب.');
    L.push('٣. لا جدول، ولا سرد لأحكام كل طرفٍ على حدة، ولا ذكر لما يشتركان فيه، ولا تعريف لكلٍّ منهما منفرداً.');
    L.push('٤. المصدر المواضع المرفقة وحدها؛ لا تستعمل علمك الفقهي السابق البتة. كل جملةٍ تنتهي بموضعها بين معقوفين كما في رأس نصّه: [معيار … / بند … / ص…].');
    L.push('٥. ما نصّت عليه المعايير صدِّره بـ«نصّاً:»، وما ظهر لك من مقابلة نصّين صدِّره بـ«استنباطاً:».');
    L.push('٦. إن لم يكن في المواضع ما يبيّن الفرق فاكتب: «لم يرد في المعايير ما يبيّن الفرق بينهما» ولا تزد.');
    L.push('٧. لا تُرجِّح ولا تُفتِ.');
    L.push('');
    if (both && both.length) {
      L.push('【مواضع تذكر الأمرين معاً — ابدأ منها، ففيها الفرق المنصوص إن وُجد】');
      both.forEach(d => { L.push(''); L.push('﴿' + C.place(d) + '﴾'); L.push(norm(d.text).slice(0, 1400)); });
      L.push('');
    }
    L.push('【مواضع ' + aName + '】');
    aPlaces.forEach(d => { L.push(''); L.push('﴿' + C.place(d) + '﴾'); L.push(norm(d.text)); });
    L.push('');
    L.push('【مواضع ' + bName + '】');
    bPlaces.forEach(d => { L.push(''); L.push('﴿' + C.place(d) + '﴾'); L.push(norm(d.text)); });
    return L.join('\n');
  };

  C.verify = function (answer, places, list, q) {
    const supplied = new Map();
    const pagesOf = new Map();
    const put = (k, txt, p0, p1) => {
      supplied.set(k, (supplied.get(k) || '') + ' ' + txt);
      const set = pagesOf.get(k) || new Set();
      for (let p = p0; p && p <= (p1 || p0); p++) set.add(p);
      pagesOf.set(k, set);
    };
    places.forEach(d => {
      /* (٢٢) فقرة المستند كثيرًا ما تتم في الصفحة التالية، فتُقبل صفحتها التالية أيضًا */
      put(C.ck(d), strip(d.text + ' ' + (d.sanad || '')), d.page, d.kind === 'sanad' ? Math.max(d.page_end || d.page, d.page + 1) : d.page_end);
      /* (١٩) المستند الملحق بالبند يُعرض على النموذج بعزو [معيار … / المستند الشرعي / ص…]؛ فيُقبل هذا العزو بنصه وصفحته */
      if ((d.kind || 'band') !== 'sanad' && d.sanad && d.sanad.trim()) put(d.std + '|مستند', strip(d.sanad), d.sanadPage || d.page, d.sanadPage || d.page);
    });
    if (list && list.items) list.items.forEach(it =>
      put(it.std + '|' + (it.band || (list.key === 'taarif' ? 'تعريفات' : it.band)), strip(it.t), it.page, it.page));

    const cites = C.cites(answer).map(c => {
      const k = c.std + '|' + c.band;
      const ok = supplied.has(k);
      let pageOk = true;
      if (ok && c.page) {
        const set = pagesOf.get(k);
        pageOk = !set || !set.size || set.has(c.page);
      }
      return { ...c, supplied: ok, pageOk };
    });
    const quotes = [];
    let m;
    const qrx = /[«"]([^»"]{8,400})[»"]/g;
    /* المطابقة الحرفية تُطلب من قسم «الشواهد» وحده؛ وما بين علامتي التنصيص في متن الجواب قد يكون لفظ السائل أو اسم مصطلح */
    const sh = /\n\s*الشواهد\s*:([\s\S]*?)(?:\n\s*المواضع ذات العلاقة\s*:|$)/.exec(answer);
    const qsrc = sh ? sh[1] : answer;
    /* كل شاهدٍ يُطابَق على **الموضع الذي نُسب إليه** في سطره؛ فإن لم يُنسب فعلى المعروض كله.
       ويُشترط أن يوجد الشاهد كله: كل قطعةٍ منه (بين علامات الحذف) متصلةً في موضعٍ واحد. */
    const qcites = C.cites(qsrc);
    const lineOf = (pos) => { const a = qsrc.lastIndexOf('\n', pos - 1) + 1; let b = qsrc.indexOf('\n', pos); if (b < 0) b = qsrc.length; return [a, b]; };
    const ns = x => x.replace(/ /g, '');
    const has = (body, t) => body.includes(t) || ns(body).includes(ns(t));   /* النص المستخرج قد ينفصل فيه حرفٌ عن كلمته */
    const inBody = (body, rawq) => {
      const pieces = String(rawq).split(/\s*(?:…|\.{3,}|\[\s*\.{2,}\s*\])\s*/).map(strip).filter(Boolean);
      if (!pieces.length) return false;
      if (pieces.length === 1) return has(body, pieces[0]);
      return pieces.every(pc => pc.split(' ').length >= 2 && has(body, pc));
    };
    while ((m = qrx.exec(qsrc))) {
      if (!sh && m[1].trim().split(/\s+/).length < 4) continue;
      const text = m[1];
      const [la, lb] = lineOf(m.index);
      const lc = qcites.filter(c => c.at >= la && c.at < lb);
      let found = false, where = null, wrongPlace = false;
      if (lc.length) {
        for (const c of lc) { const k = c.std + '|' + c.band; const body = supplied.get(k); if (body && inBody(body, text)) { found = true; where = k; break; } }
        if (!found) for (const [k, body] of supplied) if (inBody(body, text)) { wrongPlace = true; where = k; break; }
      } else {
        for (const [k, body] of supplied) if (inBody(body, text)) { found = true; where = k; break; }
      }
      quotes.push({ q: m[1], ok: found, where, wrongPlace });
    }
    const badCite = cites.some(c => !c.supplied);
    const badPage = cites.some(c => c.supplied && !c.pageOk);
    const loose = C.audit(answer);
    const okQ = quotes.filter(q => q.ok).length;
    const body = String(answer).split(/\n\s*الشواهد\s*:/)[0];
    const absent = /(لم يرد في المواضع|لم يرد في المعايير|لم يرد في المعروض|لم تتعرض|لم تتناول|لا تتناول|لم يتناول|لا يوجد في المواضع|ليس في المواضع)/.test(C.sentences(body).slice(0, 2).join(' '));
    let grade = 'verified';
    if (!cites.length) grade = absent ? 'absent' : 'nocite';
    else if (badCite) grade = 'badcite';
    else if (badPage) grade = 'badpage';
    else if (loose.length) grade = 'loose';
    else if (!quotes.length) grade = 'noquote';
    else if (okQ === quotes.length) grade = 'verified';
    else if (okQ > 0) grade = 'partial';
    else grade = 'unverified';
    if (absent && cites.length <= 1 && (grade === 'verified' || grade === 'partial' || grade === 'noquote' || grade === 'unverified')) grade = 'absent';
    /* (٢١) نفيٌ جزئي: جملة «لم يرد» في غير صدر الجواب — تستدعي البحث الثاني أيضًا */
    const partAbsent = !absent && /(لم يرد في المواضع|لم يرد في المعايير|لم يرد في المعروض|لم تتعرض|لم تتناول|لا تتناول|لم يتناول|لا يوجد في المواضع|ليس في المواضع)/.test(body);
    /* (٢٢) نفي التعليل عن مسألةٍ في سجلها تعليل: يُردّ الجواب للتصحيح مرة */
    let taalDeny = [];
    if (C.TAAL && q && IX.wantSanad && IX.wantSanad(q)) {
      /* البند الأول من المواضع، وكل بندٍ عزا إليه الجواب: فالنفي يُقابَل بسجل ما تكلّم عنه الجواب فعلًا */
      /* البنود المعزوّ إليها في متن الجواب وحده، لا في «الشواهد» و«المواضع ذات العلاقة» */
      const bodyA = answer.split(/\n\s*\**\s*(?:الشواهد|المواضع ذات العلاقة)\s*\**\s*:/)[0];
      const citedB = new Set(C.cites(bodyA).filter(c => c.band).map(c => c.std + '|' + c.band));
      const bandsP = places.filter(d => (d.kind || 'band') === 'band');
      const top = bandsP.slice(0, 1).concat(bandsP.filter((d, i) => i > 0 && citedB.has(d.std + '|' + d.band)));
      /* يُفحص كل بندٍ على حدة: يكفي أن يكون في سجل بندٍ تكلّم عنه الجواب ما نفاه */
      const groups = top.map(d => C.taalDeep(d.std, d.band)).filter(g => g.length);
      const recs = groups.flat().filter((r, j, a) => a.indexOf(r) === j);
      /* (٢٤) النفي يُقابَل بما نفاه: نفي «التعليل» جملةً، أو «الدليل» وحده، أو «العلة» وحدها */
      const NEG = /لم (?:يذكر|ينص)(?: المستند(?: الشرعي)?| المعيار)? (?:له |لها |في تعليلها )?(?:على )?(تعليل|دليل|علة)/g;
      const said = new Set(); let m; while ((m = NEG.exec(answer))) { if (/^ٍ?ا?\s*(?:ل|عن )?(?:هذا )?التعريف/.test(answer.slice(m.index + m[0].length).replace(/^[ًٌٍ]?ا?\s*/, ''))) continue; said.add(m[1]); }
      const hasD = r => !!(r.dalil && r.dalil.quote), hasI = r => !!(r.illa && r.illa.quote);
      const hit = groups.find(g =>
        (said.has('تعليل') && g.every(r => C.taalHas(r))) ||
        (said.has('دليل') && g.every(hasD)) ||
        (said.has('علة') && g.every(hasI)));
      if (hit) taalDeny = hit.slice(0, 4);
      /* مسألةٌ أحال نص المعيار في تعليلها: لا يُكتفى بنفي التعليل دون ذكر الإحالة */
      else if (said.size && recs.length && recs.every(r => C.taalHas(r) || C.taalIhala(r)) && recs.some(C.taalIhala) && !/أحال|ينظر|وارد في معاييرها|راجع/.test(answer)) taalDeny = recs.slice(0, 4);
    }
    /* (٢٥) خلط الدليل بالعلة: نصٌّ سجّله السجل دليلًا كُتب تحت «العلة:»، أو العكس */
    let taalMix = [];
    if (C.TAAL && q && IX.wantSanad && IX.wantSanad(q)) {
      const L8 = s => norm(s || '').replace(/[^\u0621-\u064A]/g, '');
      const sh = s => { const t = L8(s), o = new Set(); for (let k = 0; k + 8 <= t.length; k += 2) o.add(t.slice(k, k + 8)); return o; };
      const cover = (line, quote) => { const a = sh(line.replace(/^[-*•\s]*\**(?:الدليل|العلة)\**\s*(?:\([^)]*\))?\s*:/, '')); if (a.size < 4) return 0; const b = L8(quote); let n = 0; for (const x of a) if (b.includes(x)) n++; return n / a.size; };
      const lines = (rx) => answer.split('\n').filter(l => rx.test(l.trim())).map(l => l.replace(/\[[^\]]*\]/g, ''));
      const DL = lines(/^[-*•]?\s*\**الدليل\**\s*[:(]/), IL = lines(/^[-*•]?\s*\**العلة\**\s*:/);
      const recs = places.filter(d => (d.kind || 'band') === 'band').slice(0, 8).flatMap(d => C.taalDeep(d.std, d.band)).filter((r, j, a) => a.indexOf(r) === j);
      for (const r of recs) {
        const dq = r.dalil && r.dalil.quote, iq = r.illa && r.illa.quote;
        const bad = (dq && IL.some(l => cover(l, dq) >= 0.5 && (!iq || cover(l, iq) < 0.3))) ||
                    (iq && DL.some(l => cover(l, iq) >= 0.5 && (!dq || cover(l, dq) < 0.3)));
        if (bad && !taalMix.includes(r)) taalMix.push(r);
      }
      /* سجلُّ المسألة الأولى فيه أحدهما فقط، وفي الجواب سطرٌ للآخر لا يقابله نصٌّ في أي سجل: فقد قُسم نصٌّ واحد بينهما أو مُلئ من غير السجل */
      const NEG = /لم (?:يذكر|ينص)|لا (?:دليل|علة)|خلا/;
      const top = places.filter(d => (d.kind || 'band') === 'band').slice(0, 1).flatMap(d => C.taalOf(d.std, d.band)).filter(C.taalHas);
      const anyQ = (part, l) => recs.some(r => r[part] && r[part].quote && cover(l, r[part].quote) >= 0.3);
      /* ما حول نصِّ السجل في فقرة المستند نفسها (الجملة السابقة واللاحقة): فإن جاء منه السطرُ الآخر فهو قسمةُ نصٍّ واحد */
      const around = (r, part) => { const x = r[part]; const ids = C.taalDocs({ std: r.std, [part]: x }); const h = L8(x.quote).slice(0, 24);
        for (const i of ids) { const t = L8(IX.docs[i].text), k = t.indexOf(h); if (k >= 0) return t.slice(Math.max(0, k - 160), k + L8(x.quote).length + 160); } return ''; };
      const near = (l, r, part) => { const t = around(r, part); return t && cover(l, t) >= 0.6; };
      for (const r of top) {
        const dq = r.dalil && r.dalil.quote, iq = r.illa && r.illa.quote;
        const orphan = (dq && !iq && IL.some(l => !NEG.test(l) && !anyQ('illa', l) && near(l, r, 'dalil'))) || (iq && !dq && DL.some(l => !NEG.test(l) && !anyQ('dalil', l) && near(l, r, 'illa')));
        if (orphan && !taalMix.includes(r)) taalMix.push(r);
      }
      taalMix = taalMix.slice(0, 4);
    }
    return { grade, cites, quotes, loose, badCite, badPage, absent, partAbsent, taalDeny, taalMix };
  };

  /* ---------- السؤال الذي لا يُعرف موضوعه («ما حكمه؟») ---------- */
  C.vague = function (q) {
    const P = IX.parse(q);
    if (P.std || P.band) return false;
    if (IX.fiqhHits && IX.fiqhHits(q).length) return false;
    const strong = P.toks.filter(t => !t.weak && !(t.stems || []).some(x => AR.WEAK.has(x) || AR.STOP.has(x)));
    return strong.length === 0;
  };

  root.C = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
