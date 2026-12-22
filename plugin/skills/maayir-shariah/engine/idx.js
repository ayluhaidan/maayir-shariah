/* فهرس المعايير الشرعية: الوحدة المستهدفة هي «البند» (الموضع)
   يُبنى من: نص البند، ومسائل الكشاف المعزوّة إليه، وعنوانه واسم معياره، ومستنده الشرعي.
   يعمل في المتصفح وفي node. يعتمد محرّك المطابقة AR في ar.js */
(function (root) {
  'use strict';
  const AR = (typeof require !== 'undefined') ? require('./ar.js') : root.AR;
  const IX = {};

  const FW = [1.0, 0.92, 0.5, 0.3];   /* نص البند، مسائل الكشاف، العنوان واسم المعيار، المستند الشرعي */
  const TW = [10, 7, 3.6, 2.4];       /* كلمة، ساق، جذر ثلاثي، جذر ثنائي */

  /* يبني مجموعة المستندات من بيانات المعايير */
  const nd = x => String(x).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  /* في بعض المواضع المستخرجة يتكرر الرقم ولاحقته: «١٤٢١ ١٤٢١ه ه» ← «١٤٢١ه» */
  const dedupe = t => String(t)
    .replace(/([٠-٩\d]+)[ ]+\1(?=[^٠-٩\d])/g, '$1')
    .replace(/([٠-٩\d]+)-[ ]*\1/g, '$1')
    .replace(/(ه|هـ)[ ]+ه(?=[ .،]|$)/g, 'هـ').replace(/م\.[ ]+م\./g, 'م.')
    .replace(/\)\.\)\./g, ').').replace(/،\)،/g, '،').replace(/\s+/g, ' ').trim();
  IX.buildDocs = function (bunud, kashaf, taarif) {
    const key = (s, b) => s + '|' + b;
    const docs = [];
    const byKey = new Map();
    const mk = (r, o) => Object.assign({
      std: r.std, name: r.std_name, band: r.band, page: r.page, page_end: r.page_end || null,
      sec: r.sec, major: r.major || '', minor: r.minor || '', kind: 'band',
      text: r.text, masail: [], sanad: ''
    }, o || {});
    /* (١) بنود نص المعيار وعناوينه المرقّمة، وتُلحق بكلٍّ منها فقراتُه غير المرقّمة */
    let last = -1, lastStd = null;
    for (const r of bunud) {
      if (r.std !== lastStd) { lastStd = r.std; last = -1; }
      if (r.sec !== 'نص المعيار') { if (r.type === 'عنوان') last = -1; continue; }
      const isDoc = r.band && (r.type === 'بند' || (r.type === 'عنوان' && r.kind === 'قسم مرقّم'));
      if (isDoc) {
        const k = key(r.std, r.band);
        if (byKey.has(k)) {                       /* بند امتد على صفحتين */
          const d = docs[byKey.get(k)];
          d.text += ' ' + r.text; last = byKey.get(k);
          continue;
        }
        byKey.set(k, docs.length);
        docs.push(mk(r, { key: k, ck: k }));
        last = docs.length - 1;
        continue;
      }
      if (r.type === 'عنوان' && r.kind === 'قسم') { last = -1; continue; }
      if ((r.type === 'فقرة' || r.type === 'عنوان') && last >= 0) {
        /* فقرةٌ أو عنوانٌ فرعيٌّ بلا رقم: من تمام البند الذي قبله */
        const d = docs[last];
        d.text += (r.type === 'عنوان' ? ' — ' + r.text + ': ' : ' ') + r.text.replace(/^$/, '');
        if (r.type === 'عنوان') d.text = d.text.replace(/: [^:]*$/, ': ');
        const pe = r.page_end || r.page;
        if (pe > (d.page_end || d.page)) d.page_end = pe;
      }
    }
    for (const d of docs) d.text = d.text.replace(/\s+/g, ' ').trim();
    /* (٢) المستند الشرعي: يُقطَّع بمسائله لا بصفحاته — كل مسألةٍ تبدأ بـ«مستند …» أو بعنوان — فتكون موضعاً مستقلاً «للتعليل لا للحكم».
       وما حمل منها رقم بندٍ أُلحق ببنده؛ والباقي يُربط ببنده بعد بناء الفهرس (IX.linkSanad) */
    let sub = '', n = 0; lastStd = null;
    const SAN_START = /^\s*(?:[•\uf09f\-–]\s*)?(?:مستند|المستند)\s/;
    for (const r of bunud) {
      if (r.sec !== 'مستند الأحكام الشرعية') continue;
      if (r.std !== lastStd) { lastStd = r.std; sub = ''; }
      if (r.type === 'عنوان') { sub = r.kind === 'قسم' ? '' : r.text; if (docs.length) docs[docs.length - 1]._closed = true; continue; }
      if (r.type === 'حاشية') continue;
      if (r.band) {
        const i = byKey.get(key(r.std, r.band));
        if (i !== undefined) { docs[i].sanad += ' ' + r.text; if (!docs[i].sanadPage) docs[i].sanadPage = r.page; }
      }
      /* تُقسم الفقرة عند كل «مستند …» يبدأ جملةً جديدة */
      const pieces = String(r.text || '').split(/(?<=[.!؟»)\]])\s+(?=(?:[•\uf09f\-–]\s*)?مستند\s)/);
      pieces.forEach((tx, j) => {
        const pv = docs[docs.length - 1];
        const fresh = SAN_START.test(tx) || (j === 0 && r.band);
        if (pv && pv.kind === 'sanad' && pv.std === r.std && !pv._closed && !fresh) {
          pv.text += ' ' + tx; pv.page_end = (r.page_end || r.page) !== pv.page ? (r.page_end || r.page) : pv.page_end; return;
        }
        if (tx.trim().length < 25 && pv && pv.kind === 'sanad' && pv.std === r.std) { pv.text += ' ' + tx; return; }
        if (tx.trim().length < 25) return;
        docs.push(mk(Object.assign({}, r, { page_end: null }), { kind: 'sanad', band: 'مستند', key: r.std + '|مستند|' + (n++), ck: r.std + '|مستند',
          minor: sub, ref: r.band || null, text: tx }));
      });
    }
    for (const d of docs) if (d.kind === 'sanad') { delete d._closed; d.text = d.text.replace(/\s+/g, ' ').trim(); }
    /* (٣) التعريفات المنصوصة في الملاحق */
    (taarif || []).forEach((t, i) => {
      docs.push({ std: t.std, name: t.std_name, band: 'تعريفات', page: t.page, page_end: null,
        sec: 'التعريفات', major: 'التعريفات', minor: t.term, kind: 'def',
        key: t.std + '|تعريفات|' + i, ck: t.std + '|تعريفات',
        text: t.term + ': ' + t.def, masail: [], sanad: '' });
    });
    /* (٣/ب) تعريفاتٌ وردت فقراتٍ بلا عنوان مصطلح (كمعيار ٢٩: الفرق بين الفتوى والقضاء) */
    {
      const has = new Set((taarif || []).map(t => t.std)); let k = 0;
      for (const r of bunud) {
        if (r.sec !== 'التعريفات' || r.type !== 'فقرة' || has.has(r.std) || (r.text || '').length < 25) continue;
        docs.push(mk(r, { kind: 'def', band: 'تعريفات', key: r.std + '|تعريفات|p' + (k++), ck: r.std + '|تعريفات', minor: '' }));
      }
    }
    /* (٤) الحواشي: مواضعُ مستقلة (بيان مراد، أو تخريج) */
    {
      let k = 0;
      for (const r of bunud) {
        if (r.type !== 'حاشية') continue;
        const t = dedupe(r.text || '');
        if (t.length < 25 || /^\(?[١1]\)?\s*استخدمت كلمة/.test(t)) continue;
        docs.push(mk(r, { kind: 'note', band: 'حاشية', key: r.std + '|حاشية|' + (k++), ck: r.std + '|حاشية',
          minor: r.sec + (r.minor ? ' · ' + r.minor : ''), text: t }));
      }
    }
    /* (٤/ب) غلاف معيارٍ طُوِّر إلى رقمٍ آخر (كمعياري ٢ و٣٣): موضعٌ مستقل يُحال منه إلى المعيار الجديد */
    {
      const by = new Map();
      for (const r of bunud) {
        if (r.sec !== 'الغلاف') continue;
        const o = by.get(r.std); if (o) o.text += (r.type === 'عنوان' ? '' : ' — ') + r.text; else by.set(r.std, { r, text: r.text });
      }
      for (const [std, o] of by) {
        if (!/تطويره/.test(o.text)) continue;
        docs.push(mk(o.r, { kind: 'note', band: 'غلاف', key: std + '|غلاف', ck: std + '|غلاف', minor: 'صفحة الغلاف', text: o.text }));
        byKey.set(std + '|غلاف', docs.length - 1);
      }
    }
    /* (٥) تاريخ الإصدار: موضعٌ لكل معيار، لأسئلة الأزمان (ما صدر بين عامين…) */
    {
      const by = new Map();
      for (const r of bunud) {
        if (r.sec !== 'تاريخ الإصدار' || r.type === 'عنوان' || r.type === 'حاشية') continue;
        const o = by.get(r.std); if (o) o.text += ' ' + r.text; else by.set(r.std, { r, text: r.text });
      }
      IX.dates = [];
      for (const [std, o] of by) {
        const t = dedupe(o.text);
        const d = mk(o.r, { kind: 'date', band: 'تاريخ', key: std + '|تاريخ', ck: std + '|تاريخ', minor: 'تاريخ الإصدار', text: t });
        docs.push(d);
        const m = /(\d{4})\s*ه/.exec(nd(t)), g = /(\d{4})\s*م/.exec(nd(t));
        IX.dates.push({ std, name: d.name, page: d.page, t, h: m ? +m[1] : null, g: g ? +g[1] : null });
      }
      IX.dates.sort((a, b) => a.std - b.std);
    }
    /* مسائل الكشاف */
    for (const m of kashaf) {
      if (!m.std || !m.band) continue;
      const i = byKey.get(key(m.std, m.band));
      if (i !== undefined) docs[i].masail.push({ i: m.i, q: m.q });
    }
    IX.docs = docs;
    IX.byKey = byKey;
    /* أسماء المعايير (مطبّعة بلا «أل») لقراءة «معيار كذا» بالاسم؛ ومعها الشطر الأول من الاسم المركّب */
    IX.stdNames = new Map();
    const nn = x => AR.norm(x).split(' ').map(w => w.replace(/^(?:وال|بال|لل|ال)/, '')).join(' ');
    for (const d of IX.docs) {
      if (!d.name) continue;
      const full = nn(d.name);
      if (!IX.stdNames.has(full)) IX.stdNames.set(full, d.std);
      const head = nn(String(d.name).split(/[(،:–-]/)[0]);
      if (head && head.length >= 4 && !IX.stdNames.has(head)) IX.stdNames.set(head, d.std);
    }
    return docs;
  };

  /* يبني الفهرس المعكوس. skipMasala: رقم مسألة تُستبعد (للقياس) */
  IX.build = function (docs, skipMasala) {
    const N = docs.length;
    const M0 = new Map(), M1 = new Map(), M2 = new Map(), MC = new Map();
    const add = (map, k, id, f) => {
      let o = map.get(k); if (!o) map.set(k, o = new Map());
      const c = o.get(id);
      if (c === undefined || FW[f] > FW[c]) o.set(id, f);
    };
    const docW = new Array(N), docLen = new Array(N);
    let tot = 0;
    for (let i = 0; i < N; i++) {
      const d = docs[i];
      const f0 = AR.words(d.text);
      const f1 = AR.words(d.masail.filter(m => m.i !== skipMasala).map(m => m.q).join(' . '));
      const f2 = AR.words(d.minor + ' ' + d.major + ' ' + d.name);
      const f3 = AR.words(d.sanad);
      docW[i] = f0; docLen[i] = f0.length || 1; tot += docLen[i];
      const fields = [f0, f1, f2, f3];
      for (let f = 0; f < 4; f++) {
        for (const w of fields[f]) {
          if (AR.STOP.has(w) || w.length < 2) continue;
          add(M0, w, i, f);
          for (const s of AR.stems(w)) if (s.length >= 2) add(M1, s, i, f);
          for (const rt of AR.roots(w)) add(M2, rt, i, f);
        }
        for (const c of AR.concepts(fields[f], false)) add(MC, 'g' + c.g, i, f);
      }
    }
    IX.ix = { N, M0, M1, M2, MC, docW, docLen, avg: tot / N };
    return IX.ix;
  };


  /* ـــــ طبقة الأسماء الفقهية: المصطلح ومرادفاته تُوصِل إلى موضعه ـــــ */
  IX.fiqh = [];
  IX.fiqhIdx = new Map();   /* لفظ مطبَّع -> [{std, band, page, term, rel}] */
  IX.buildFiqh = function (rows) {
    IX.fiqh = rows || [];
    const M = new Map();
    const put = (phrase, ref) => {
      const n = AR.norm(phrase || '');
      if (!n || n.length < 3) return;
      if (!M.has(n)) M.set(n, []);
      const a = M.get(n);
      if (!a.some(x => x.std === ref.std && x.band === ref.band)) a.push(ref);
    };
    for (const f of IX.fiqh) {
      if (f.rel === 'لم تنظمه المعايير' || f.weak || !f.band) continue;
      const refs = [{ std: f.std, band: f.band, page: f.page, term: f.term, rel: f.rel, main: 1 }];
      (f.more || []).forEach(m => refs.push({ std: m.std, band: m.band, page: m.page, term: f.term, rel: f.rel, main: 0 }));
      for (const r of refs) { put(f.term, r); (f.aliases || []).forEach(a => put(a, r)); }
    }
    IX.fiqhIdx = M;
    return M.size;
  };
  /* أطول لفظ مصطلحي يقع في السؤال */
  IX.fiqhHits = function (q) {
    const n = AR.norm(q || '');
    if (!n) return [];
    const out = [];
    for (const [k, refs] of IX.fiqhIdx) {
      if ((' ' + n + ' ').includes(' ' + k + ' ') || n === k ||
          (k.length >= 5 && n.includes(k))) out.push([k.length, k, refs]);
    }
    out.sort((a, b) => b[0] - a[0]);
    /* نُسقط اللفظ الذي هو جزء من لفظٍ أطول أُخذ قبله */
    const taken = [], res = [];
    for (const [, k, refs] of out) {
      if (taken.some(t => t.includes(k))) continue;
      taken.push(k); res.push({ key: k, refs });
      if (res.length >= 3) break;
    }
    return res;
  };

  /* ---------- قراءة «معيار كذا بند كذا» بالأرقام وبالألفاظ ---------- */
  const ONES = { 'اول': 1, 'اولي': 1, 'واحد': 1, 'حادي': 1, 'حاديه': 1, 'ثاني': 2, 'ثانيه': 2, 'اثنين': 2, 'اثنان': 2, 'ثالث': 3, 'ثالثه': 3, 'ثلاثه': 3, 'رابع': 4, 'رابعه': 4, 'اربعه': 4,
    'خامس': 5, 'خامسه': 5, 'خمسه': 5, 'سادس': 6, 'سادسه': 6, 'سته': 6, 'سابع': 7, 'سابعه': 7, 'سبعه': 7, 'ثامن': 8, 'ثامنه': 8, 'ثمانيه': 8, 'تاسع': 9, 'تاسعه': 9, 'تسعه': 9, 'عاشر': 10, 'عاشره': 10, 'عشره': 10 };
  const TENS = { 'عشر': 10, 'عشره': 10, 'عشرون': 20, 'عشرين': 20, 'ثلاثون': 30, 'ثلاثين': 30, 'اربعون': 40, 'اربعين': 40, 'خمسون': 50, 'خمسين': 50, 'ستون': 60, 'ستين': 60 };
  function ordinal(words) {           /* «الخامس»، «الحادي عشر»، «الثامن والثلاثين» */
    const w = words.map(x => x.replace(/^(?:و)?ال/, ''));
    const a = ONES[w[0]], t0 = TENS[w[0]];
    if (a === undefined && t0 === undefined) return null;
    if (a !== undefined) {
      const t = w[1] !== undefined ? TENS[w[1]] : undefined;
      if (t !== undefined && /^(?:و)?(?:ال)?(?:عشر|عشره|عشرون|عشرين|ثلاث|اربع|خمس|ست)/.test(words[1])) return a + t;
      return a;
    }
    return t0;
  }
  IX.refs = function (q) {
    const s = String(q || '').normalize('NFKC')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
    let std = null, band = null, m;
    m = /(?:ال)?معيار(?: الشرعي)?(?: رقم)? ?\(? ?(\d{1,2}) ?\)?(?![\d\/])/.exec(s);
    if (m) std = +m[1];
    else {
      m = /(?:ال)?معيار(?: الشرعي)? ((?:و?ال)?[ء-ي]+)(?: ((?:و?ال)?[ء-ي]+))?/.exec(s);
      if (m) { const v = ordinal([m[1], m[2]].filter(Boolean)); if (v && v <= 61) std = v; }
    }
    if (!std && IX.stdNames) {          /* «من معيار الجعالة»: المعيار مسمّى باسمه */
      const i = s.search(/(?:ال)?معيار /);
      if (i >= 0) {
        const tail = ' ' + AR.norm(s.slice(i).replace(/^(?:ال)?معيار /, '')).split(' ').map(w => w.replace(/^(?:وال|بال|لل|ال)/, '')).join(' ') + ' ';
        let best = null;
        for (const [nm, n] of IX.stdNames) if (tail.startsWith(' ' + nm + ' ') && (!best || nm.length > best[0].length)) best = [nm, n];
        if (best) std = best[1];
      }
    }
    const slash = /(?:^|[ (])(\d+(?:\/\d+)+)(?=[ )]|$|[؟?.،])/.exec(s);
    m = /(?:ال)?(?:بند|فقره)(?: رقم)? ?\(? ?(\d+(?: ?\/ ?\d+)*) ?\)?/.exec(s);
    if (m) band = m[1].replace(/ /g, '');
    else if (slash && /(?:بند|فقره)/.test(s)) band = slash[1];      /* «البند الخامس عشر (3/15)» */
    else {
      m = /(?:ال)?(?:بند|فقره) ((?:و?ال)?[ء-ي]+)(?: ((?:و?ال)?[ء-ي]+))?/.exec(s);
      if (m && std) { const v = ordinal([m[1], m[2]].filter(Boolean)); if (v && v <= 30) band = String(v); }
    }
    if (!band && std && slash) band = slash[1];   /* «4/5 من المعيار 8» */
    /* البند يُكتب أحياناً معكوس الترتيب؛ يُصحَّح إن لم يوجد كما كُتب ووُجد معكوسه */
    if (std && band && IX.byKey && !IX.byKey.has(std + '|' + band)) {
      const rv = band.split('/').reverse().join('/');
      if (IX.byKey.has(std + '|' + rv)) band = rv;
    }
    return { std, band };
  };

  IX.parse = function (q) {
    const all = AR.qwords(q);
    const toks = [];
    all.forEach((w, i) => {
      if (AR.STOP.has(w) || w.length < 2 || /^\d+$/.test(w)) return;
      toks.push({ w, i, weak: AR.WEAK.has(w), stems: AR.stems(w), roots: AR.roots(w) });
    });
    /* رقم معيار أو بند مذكور صراحة — يُقرأ من النص قبل التطبيع (التطبيع يحذف «/») */
    const R = IX.refs(q);
    const std = R.std, band = R.band;
    const cs = AR.concepts(all, true);
    return { raw: q, all, toks, std, band, cs: [...new Set(cs.map(c => c.g))] };
  };

  IX.search = function (q, limit) {
    const ix = IX.ix, N = ix.N, P = (typeof q === 'string') ? IX.parse(q) : q;
    if (!P.toks.length && !P.std && !P.band) return [];
    const RAWQ = AR.norm(P.raw || (typeof q === 'string' ? q : ''));
    /* تُطابق الكلمة كاملةً: «نهاية» ليست «آية»، و«المستندات» ليست «مستند» */
    const PADQ = ' ' + RAWQ + ' ';
    const WANT_DEF = /(?: )(?:و|ف|ب)?(?:ال)?(?:تعريف|تعريفه|تعريفها|معني|معناه|معناها|مقصود|مراد|مفهوم)(?= )| (?:ما|وما) (?:هو|هي) | ماذا يعني /.test(PADQ);
    const WANT_SANAD = /(?: )(?:و|ف|ب|ل)?(?:ال)?(?:دليل|دليله|دليلها|ادله|ادلته|ادلتها|مستند|مستنده|مستندها|تعليل|تعليله|عله|علته|علتها|حجه|حجته|استدلال|استدل|حديث|ايه|توجيه|توجيهه)(?= )| (?:و|ف)?لماذا | (?:و|ف)?(?:ليش|ليه) | (?:ما|وما) وجه /.test(PADQ);
    const WANT_NOTE = / (?:و|ف|ب)?(?:ال)?(?:حاشيه|حواشي|هامش|هوامش|تخريج|اخرجه|خرجه) /.test(PADQ);
    const WANT_DATE = / (?:و|ف|ب)?(?:ال)?(?:تاريخ|صدر|صدرت|صدور|اصدار|اصداره|اعتمد|اعتماد|اعتماده|اجتماع|اجتماعه) | (?:عام|سنه) \d| متي (?:صدر|اعتمد)/.test(PADQ);
    /* مواضع طبقة الأسماء الفقهية */
    let FB = null; const FS = new Set();
    if (IX.fiqhIdx.size) {
      const rawq = P.raw || (typeof q === 'string' ? q : '');
      const hits = IX.fiqhHits(rawq);
      if (hits.length) {
        FB = new Map();
        const qn = AR.norm(rawq).length || 1;
        hits.forEach((h, hi) => h.refs.forEach(r => {
          /* كلما استغرق المصطلح السؤال كان الترجيح أقوى */
          const cov = Math.min(1, h.key.length / qn);
          const w = (r.main ? 1 : 0.6) * (hi === 0 ? 1 : 0.7) * (0.55 + 0.45 * cov);
          const k = r.std + '|' + (r.band || '');
          const o = FB.get(k);
          if (!o || o.w < w) FB.set(k, { w, term: r.term });
          FS.add(r.std);
        }));
      }
    }
    const score = new Float64Array(N), hit = new Float64Array(N), hit0 = new Float64Array(N);
    const cand = new Set();
    const strong = P.toks.filter(t => !t.weak).length;
    let nUnits = 0;
    for (const t of P.toks) {
      const best = new Map();
      const feed = (map, k, tw) => {
        const o = map.get(k); if (!o) return;
        const w = tw * Math.log(1 + N / o.size) * (t.weak ? 0.4 : 1);
        for (const [id, f] of o) {
          const v = w * FW[f]; const c = best.get(id);
          if (c === undefined || v > c[0]) best.set(id, [v, f]);
        }
      };
      feed(ix.M0, t.w, TW[0]);
      for (const s of t.stems) if (s.length >= 2 && s !== t.w) feed(ix.M1, s, TW[1] * (s.length >= 3 ? 1 : 0.6));
      if (ix.M1.has(t.w)) feed(ix.M1, t.w, TW[1]);
      for (const r of t.roots) feed(ix.M2, r, r.length >= 3 ? TW[2] : TW[3]);
      const counts = strong ? !t.weak : true;
      let u = 0; for (const v of best.values()) if (v[0] > u) u = v[0];
      u = Math.sqrt(u);
      if (counts) nUnits += u;
      for (const [id, v] of best) {
        score[id] += v[0];
        if (counts) { hit[id] += u; if (v[1] <= 1) hit0[id] += u; }
        cand.add(id);
      }
    }
    /* المفاهيم من المعجم */
    if (P.cs && P.cs.length) {
      for (const g of P.cs) {
        const o = ix.MC.get('g' + g); if (!o) continue;
        const gw = 8.5 * (AR.lex[g] && AR.lex[g].w || 1) * Math.log(1 + N / o.size);
        let u = Math.sqrt(gw);
        nUnits += u * 0.6;
        for (const [id, f] of o) {
          const v = gw * FW[f];
          score[id] += v; hit[id] += u * 0.6; if (f <= 1) hit0[id] += u * 0.6;
          cand.add(id);
        }
      }
    }
    if (!nUnits) nUnits = 1;
    const out = [];
    for (const id of cand) {
      let s = score[id];
      const cov = hit[id] / nUnits, cov0 = hit0[id] / nUnits;
      s *= (0.35 + 0.65 * cov * cov);
      s *= (1 + 0.35 * cov0);
      s /= (0.8 + 0.2 * ix.docLen[id] / ix.avg);
      const d = IX.docs[id];
      if (d.kind === 'def') s *= (WANT_DEF ? 1.35 : 0.8);
      else if (d.kind === 'sanad') s *= (WANT_SANAD ? 1.3 : 0.5);
      else if (d.kind === 'note') s *= (WANT_NOTE ? 1.3 : d.sec === 'نص المعيار' ? 0.9 : (WANT_SANAD ? 0.7 : 0.4));
      else if (d.kind === 'date') s *= (WANT_DATE ? 1.6 : 0.25);
      if (P.std && d.std === P.std) s = s * 1.5 + 25;
      if (P.band && d.band === P.band) s = s * 2 + 60;
      if (FB) {
        const b = d.kind === 'band' ? FB.get(d.std + '|' + (d.band || '')) : null;
        if (b) s = s * (1 + 0.7 * b.w) + 95 * b.w * b.w;
        else if (FS.has(d.std)) s = s * 1.12 + 5;
      }
      out.push([s, id]);
    }
    /* البند المسمّى بعينه لا يُتجاهل بحال: يتصدّر ولو لم يبلغه البحث اللفظي، وتتبعه فروعه */
    if (P.std && P.band && IX.byKey) {
      const top = out.reduce((mx, e) => Math.max(mx, e[0]), 0) + 1000;
      const exact = IX.byKey.get(P.std + '|' + P.band);
      const inOut = new Map(out.map((e, i) => [e[1], i]));
      const lift = (id, sc) => { const i = inOut.get(id); if (i === undefined) { inOut.set(id, out.length); out.push([sc, id]); } else out[i][0] = Math.max(out[i][0], sc); };
      if (exact !== undefined) lift(exact, top + 500);
      let n = 0;
      for (const [k, id] of IX.byKey) {
        const d = IX.docs[id];
        if (d.std === P.std && (d.kind || 'band') === 'band' && d.band.startsWith(P.band + '/')) lift(id, top + 400 - (n++));
      }
    }
    out.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    return out.slice(0, limit || 20);
  };

  root.IX = IX;
  /* ربط كل مسألةٍ من المستند ببندها: أقرب بندٍ من المعيار نفسه إلى مطلع المسألة (موضوعها) */
  IX.sanadOf = new Map();          /* مفتاح البند ← [فهارس مسائل المستند] */
  IX.wantSanad = function (q) {
    const P = ' ' + AR.norm(q || '') + ' ';
    return /(?: )(?:و|ف|ب|ل)?(?:ال)?(?:دليل|دليله|دليلها|ادله|ادلته|ادلتها|مستند|مستنده|مستندها|تعليل|تعليله|عله|علته|علتها|حجه|حجته|استدلال|استدل|توجيه|توجيهه)(?= )| (?:و|ف)?لماذا | (?:و|ف)?(?:ليش|ليه) | (?:ف|و)?ما (?:هو )?وجه | مع (?:ان|انها|انه|كون) | بما ان | رغم ان | قيل /.test(P);
  };
  IX.linkSanad = function (pre) {
    IX.sanadOf = new Map();
    let linked = 0;
    IX.docs.forEach((d, i) => {
      if (d.kind !== 'sanad') return;
      let band = d.ref;
      if (!band && pre) band = pre[d.key] || null;           /* الربط المحسوب سلفاً (data/sanadlinks.json) */
      else if (!band) {
        const topic = d.text.replace(/^\s*(?:[•\uf09f\-–]\s*)?(?:ال)?مستند\s*/, '').split(/[:؛.]| هو | هي | أن | ما رواه | لما | لأن /)[0].split(' ').slice(0, 16).join(' ');
        if (topic.length < 6) return;
        const res = IX.search(topic, 60).map(r => [r[0], IX.docs[r[1]]]).filter(x => x[1].std === d.std && (x[1].kind || 'band') === 'band' && x[1].sec !== 'مستند الأحكام الشرعية');
        if (!res.length) return;
        const top = res[0][0], second = res[1] ? res[1][0] : 0;
        if (top < 100) return;                     /* لا ربط بلا مطابقةٍ ظاهرة (معايَر على عينة) */
        band = res[0][1].band; d.linkScore = +top.toFixed(2); d.linkGap = +(top - second).toFixed(2);
      }
      if (!band) return;
      d.ref = band; linked++;
      const k = d.std + '|' + band;
      if (!IX.sanadOf.has(k)) IX.sanadOf.set(k, []);
      IX.sanadOf.get(k).push(i);
    });
    return linked;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = IX;
})(typeof window !== 'undefined' ? window : globalThis);
