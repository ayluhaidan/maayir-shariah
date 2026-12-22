/* sugg.js — محرك الإكمال و«هل تقصد؟»
   يعتمد على AR (ar.js) في التطبيع والسوق والجذور.
   وجهان لمحرك واحد:
     SG.complete(q, k)     ← القائمة المنسدلة أثناء الكتابة
     SG.didYouMean(q, k)   ← «هل تقصد؟» إذا خاب البحث أو ضعف
   ولكلٍّ منهما معاملٌ ثالث (valid): لا يُقترح إلا ما يُعيد البحثُ الذي يُجريه اختيارُه نتيجةً.
     SG.defFind(q)         ← البحث في التعريفات (يتجاوز «ال» واللواصق اليسيرة)
*/
(function (root) {
  const AR = root.AR || require('./ar.js');
  const SG = {};

  /* ـــــ مفردات المشروع ـــــ */
  /* كل مدخل: s النص المعروض، n المطبَّع، k نوعه، w وزنه، r مرجعه */
  SG.entries = [];
  SG.words = new Map();     /* كلمة مطبَّعة -> تكرارها */
  SG.termWords = new Set(); /* كلمات أسماء المعايير والمصطلحات والتعريفات */
  SG.byFirst = new Map();   /* أول حرف -> [كلمات] */

  const addWords = (txt) => {
    for (const w of AR.words(txt)) {
      if (w.length < 3 || AR.STOP.has(w)) continue;
      SG.words.set(w, (SG.words.get(w) || 0) + 1);
    }
  };

  SG.build = function (D) {
    const E = [];
    const push = (s, k, w, r) => {
      s = (s || '').trim();
      if (!s || s.length < 2) return;
      const n = AR.norm(s);
      if (!n) return;
      E.push({ s, n, k, w, r: r || null });
    };

    /* أسماء المعايير */
    (D.maayir || []).forEach(m => {
      const nm = m.name || m.std_name;
      const r = { std: m.std, page: m.from };
      push(nm, 'معيار', 10, r);
      push('معيار ' + nm, 'معيار', 9, r);
    });

    /* المصطلحات الفقهية ومرادفاتها */
    (D.fiqh || []).forEach(f => {
      push(f.term, 'مصطلح', 9.5, { std: f.std, band: f.band, page: f.page });
      (f.aliases || []).forEach(a => push(a, 'مرادف', 8.5, { std: f.std, band: f.band, page: f.page, of: f.term }));
    });

    /* التعريفات المنصوصة في المعايير */
    (D.taarif || []).forEach(t => push(t.term, 'تعريف', 8, { std: t.std, page: t.page }));
    SG.defIndex(D.taarif || []);

    /* عناوين البنود */
    (D.bunud || []).forEach(b => {
      if (b.type === 'عنوان' && b.text && b.text.length <= 70)
        push(b.text, 'عنوان', 6, { std: b.std, band: b.band, page: b.page });
      addWords(b.text);
    });

    /* مسائل الكشاف — إكمالات سؤال كاملة */
    (D.kashaf || []).forEach(r => {
      push(r.q, 'مسألة', 4, { std: r.std, band: r.band, page: r.page });
      addWords(r.q);
    });

    /* إزالة التكرار: نُبقي الأعلى وزناً */
    const seen = new Map();
    for (const e of E) {
      const key = e.k + '|' + e.n;
      const old = seen.get(key);
      if (!old || e.w > old.w) seen.set(key, e);
    }
    SG.entries = [...seen.values()];

    /* كلمات المفردات من المداخل أيضاً */
    for (const e of SG.entries) addWords(e.s);

    SG.termWords = new Set();
    for (const e of SG.entries) {
      if (e.k === 'معيار' || e.k === 'مصطلح' || e.k === 'مرادف' || e.k === 'تعريف')
        for (const w of AR.words(e.s)) if (w.length >= 3) SG.termWords.add(w);
    }

    SG.byFirst = new Map();
    for (const w of SG.words.keys()) {
      const c = w[0];
      if (!SG.byFirst.has(c)) SG.byFirst.set(c, []);
      SG.byFirst.get(c).push(w);
    }
    return SG.entries.length;
  };

  /* ـــــ الإكمال أثناء الكتابة ـــــ */
  /* valid (اختياري): لا يُعرض مدخلٌ إلا إذا أعاد البحثُ الذي يُجريه اختيارُه نتيجةً */
  /* opts.words: لا يُطابَق إلا من بداية الكلمة بعد نزع «ال» واللواصق اليسيرة (خانة التعريفات) */
  SG.complete = function (q, k, valid, opts) {
    k = k || 8;
    const words = !!(opts && opts.words);
    const n = AR.norm(q || '');
    if (n.length < 2) return [];
    const Q = n.split(' ').map(lite);
    const out = [];
    for (const e of SG.entries) {
      let sc = 0;
      if (!words) {
        if (e.n === n) sc = 4;
        else if (e.n.startsWith(n)) sc = 3;
        else if ((' ' + e.n).includes(' ' + n)) sc = 2.2;   /* بداية كلمة */
        else if (e.n.includes(n)) sc = 1.2;
      }
      if (!sc) {   /* المطابقة بتجاوز «ال» واللواصق: «استصناع موازي» ← «الاستصناع الموازي» */
        const p = seqPos(Q, entryToks(e));
        if (p === 0) sc = e.t.length === Q.length ? 4 : 3;
        else if (p > 0) sc = 2.2;
      }
      if (!sc) continue;
      /* الأقصر أولى عند التساوي، والأعلى وزناً أولى */
      sc = sc * e.w - Math.min(e.n.length, 120) * 0.02;
      out.push([sc, e]);
    }
    out.sort((a, b) => b[0] - a[0]);
    /* تنويع: لا نُغرق القائمة بمسائل معيار واحد */
    const res = [], perStd = new Map(), shown = new Set();
    let tries = 0;
    for (const [, e] of out) {
      const s = e.r && e.r.std;
      if (e.k === 'مسألة' && s != null) {
        const c = perStd.get(s) || 0;
        if (c >= 2) continue;
      }
      if (valid) {
        const kn = AR.norm(e.s);
        if (shown.has(kn)) continue;              /* النص نفسه بنوعين: اختياره واحد */
        if (++tries > SG.MAX_TRIES) break;
        if (!valid(e.s)) continue;
        shown.add(kn);
      }
      if (e.k === 'مسألة' && s != null) perStd.set(s, (perStd.get(s) || 0) + 1);
      res.push(e);
      if (res.length >= k) break;
    }
    return res;
  };

  /* ـــــ المسافة (Damerau–Levenshtein) بسقف ـــــ */
  function dl(a, b, cap) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > cap) return cap + 1;
    const d = [];
    for (let i = 0; i <= la; i++) { d.push(new Array(lb + 1).fill(0)); d[i][0] = i; }
    for (let j = 0; j <= lb; j++) d[0][j] = j;
    for (let i = 1; i <= la; i++) {
      let rowBest = Infinity;
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(d[i][j - 1] + 1, d[i - 1][j] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          v = Math.min(v, d[i - 2][j - 2] + 1);
        d[i][j] = v;
        if (v < rowBest) rowBest = v;
      }
      if (rowBest > cap) return cap + 1;
    }
    return d[la][lb];
  }
  SG.dl = dl;

  /* أقرب كلمة في المفردات (بذاكرة) */
  const nearCache = new Map();
  SG.nearWord = function (w) {
    if (nearCache.has(w)) return nearCache.get(w);
    const v = nearWordRaw(w);
    nearCache.set(w, v);
    return v;
  };
  function nearWordRaw(w) {
    if (SG.words.has(w)) return null;
    const cap = w.length <= 4 ? 1 : (w.length <= 7 ? 2 : 3);
    const stems = AR.stems(w), roots = AR.roots(w);
    let best = null, bestSc = -1;
    const pools = new Set();
    const firsts = [w[0]];
    /* الحروف التي يكثر فيها الخطأ في أول الكلمة بعد التطبيع: ت/ط، س/ص، ذ/ز، ح/ه */
    const near = { 'ت': 'ط', 'ط': 'ت', 'س': 'ص', 'ص': 'س', 'ذ': 'ز', 'ز': 'ذ', 'ض': 'د', 'د': 'ض', 'ق': 'ك', 'ك': 'ق' };
    if (near[w[0]]) firsts.push(near[w[0]]);
    for (const c of firsts) (SG.byFirst.get(c) || []).forEach(x => pools.add(x));
    /* ومن طريق السوق والجذر */
    for (const cand of pools) {
      if (Math.abs(cand.length - w.length) > cap) continue;
      /* إن كانت الكلمة بداية كلمةٍ في المفردات فالإكمال أرجح من التصحيف */
      if (cand.length > w.length && cand.startsWith(w)) {
        const f0 = SG.words.get(cand) || 1;
        let s0 = 40 + Math.log(1 + f0) - (cand.length - w.length);
        if (SG.termWords.has(cand)) s0 += 5;
        if (s0 > bestSc) { bestSc = s0; best = cand; }
        continue;
      }
      const d = dl(w, cand, cap);
      if (d > cap) continue;
      const f = SG.words.get(cand) || 1;
      let sc = (cap + 1 - d) * 10 + Math.log(1 + f);
      if (cand.length === w.length) sc += 4;          /* تصحيف حرفٍ بحرف أرجح من حذفه */
      else if (cand.length < w.length) sc -= 2;
      if (SG.termWords.has(cand)) sc += 5;            /* كلمة من أسماء المعايير والمصطلحات */
      /* مشاركة الجذر تقوّي الترشيح */
      if (stems.some(s => AR.stems(cand).includes(s))) sc += 6;
      else if (roots.some(r => AR.roots(cand).includes(r))) sc += 3;
      if (sc > bestSc) { bestSc = sc; best = cand; }
    }
    return best;
  }

  /* ـــــ «هل تقصد؟» ـــــ */
  /* opts.words: لا يُقترح مدخلٌ إلا إذا طابقت كلمةٌ من السؤال (أو تصحيحها أو ساقها) كلمةً منه من بدايتها بعد نزع «ال» */
  SG.didYouMean = function (q, k, valid, opts) {
    k = k || 5;
    const words = !!(opts && opts.words);
    const out = [];
    const n = AR.norm(q || '');
    if (!n) return out;

    /* ١) تصحيح الكلمات المجهولة */
    const ws = AR.words(q);
    const fixes = [];
    const corrected = ws.map(w => {
      if (w.length < 3 || AR.STOP.has(w) || AR.WEAK.has(w)) return w;
      const c = SG.nearWord(w);
      if (c && c !== w) { fixes.push([w, c]); return c; }
      return w;
    });
    if (fixes.length && (!valid || valid(corrected.join(' ')))) {
      out.push({
        text: corrected.join(' '),
        kind: 'تصحيح',
        why: fixes.map(([a, b]) => `${a} ← ${b}`).join('، ')
      });
    }

    /* ٢) أقرب المداخل إلى السؤال كله أو إلى كلماته المفتاحية */
    const key = ws.filter(w => w.length >= 3 && !AR.STOP.has(w) && !AR.WEAK.has(w));
    /* يُحسب لكل كلمة مفتاحية مرة واحدة لا لكل مدخل */
    const KEY = key.map(w => ({
      w,
      st: AR.stems(w).filter(s => s.length >= 3),
      nw: SG.nearWord(w)
    }));
    const scored = [];
    for (const e of SG.entries) {
      if (e.k === 'مسألة' && e.n.length > 90) continue;
      const en = e.n;
      let sc = 0;
      /* تغطية الكلمات المفتاحية */
      let hit = 0;
      for (const K of KEY) {
        if (en.includes(K.w)) { hit += 1; continue; }
        if (K.st.some(s => en.includes(s))) { hit += 0.8; continue; }
        if (K.nw && en.includes(K.nw)) hit += 0.6;
      }
      if (hit) sc = (hit / Math.max(KEY.length, 1)) * e.w;
      else {
        /* قرب حرفي للسؤال القصير */
        if (n.length <= 24 && Math.abs(en.length - n.length) <= 4) {
          const d = dl(n, en, 3);
          if (d <= 3) sc = (4 - d) * 0.6 * e.w / 10;
        }
      }
      if (sc > 0) scored.push([sc, e]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    const seen = new Set(out.map(o => AR.norm(o.text)));
    let tries = 0;
    for (const [, e] of scored) {
      const kn = AR.norm(e.s);
      if (seen.has(kn)) continue;
      seen.add(kn);
      if (words && !KEY.some(K => [K.w].concat(K.st, K.nw ? [K.nw] : []).some(x => entryToks(e).some(t => wordMatch(lite(x), t))))) continue;
      if (valid) {
        if (++tries > SG.MAX_TRIES) break;
        if (!valid(e.s)) continue;
      }
      out.push({ text: e.s, kind: e.k, ref: e.r });
      if (out.length >= k) break;
    }
    return out;
  };

  /* ـــــ البحث في التعريفات ـــــ
     يطابق كلمةً بكلمة بعد التطبيع (AR.norm: الهمزات والتاء المربوطة والألف المقصورة والتشكيل والتطويل)
     وبعد نزع اللواصق اليسيرة من أول الكلمة: «ال» وما يتصل بها (وال، بال، فال، كال، لل…)
     وحرفٍ واحد من «و ف ب ك ل» احتمالاً. فـ«استصناع موازي» يطابق «الاستصناع الموازي».
     وكلمات السؤال متتابعةٌ في النص كما كانت المطابقة الحرفية، وآخر كل كلمةٍ مفتوح (شيك ← الشيكات). */
  SG.MAX_TRIES = 60;       /* أقصى ما يُمتحن من المرشحين في كل إكمال أو «هل تقصد؟» */
  const AL_RX = /^(وبال|وكال|فبال|فكال|ولل|فلل|وال|فال|بال|كال|لل|ال)/;
  const liteCache = new Map();
  /* صور الكلمة: w الكلمة نفسها، c بعد نزع «ال» وأخواتها، o بعد نزع حرفٍ واحد (احتمال، ولا يُقبل إلا مساوياً أو طويلاً) */
  function lite(w) {
    let v = liteCache.get(w); if (v) return v;
    v = { w, c: null, o: null };
    const m = AL_RX.exec(w);
    if (m && w.length - m[0].length >= 2) v.c = w.slice(m[0].length);
    if (/^[وفبكل]/.test(w) && w.length - 1 >= 2 && w.slice(1) !== v.c) v.o = w.slice(1);
    liteCache.set(w, v); return v;
  }
  SG.lite = lite;
  /* هل تطابق كلمةُ السؤال q كلمةَ النص t؟ */
  function wordMatch(q, t) {
    const T = [t.w]; if (t.c) T.push(t.c);
    /* الكلمة كما كُتبت: بدايةُ صورةٍ من صور كلمة النص */
    for (const x of T) if (x.startsWith(q.w)) return true;
    if (t.o && q.w.length >= 3 && t.o.startsWith(q.w)) return true;
    const all = t.o ? T.concat(t.o) : T;
    /* بعد نزع «ال»: تساوٍ، أو بداية إن بقي ثلاثة أحرف */
    if (q.c) for (const x of all) if (x === q.c || (q.c.length >= 3 && x.startsWith(q.c))) return true;
    /* بعد نزع حرفٍ واحد: تساوٍ، أو بداية إن بقي أربعة أحرف */
    if (q.o) for (const x of all) if (x === q.o || (q.o.length >= 4 && x.startsWith(q.o))) return true;
    return false;
  }
  const toks = s => { const n = AR.norm(s || ''); return n ? n.split(' ').map(lite) : []; };
  /* موضع أول تتابعٍ لكلمات السؤال في كلمات النص، أو -1 */
  function seqPos(Q, T) {
    for (let i = 0; i + Q.length <= T.length; i++) {
      let ok = true;
      for (let j = 0; j < Q.length; j++) if (!wordMatch(Q[j], T[i + j])) { ok = false; break; }
      if (ok) return i;
    }
    return -1;
  }
  const seqMatch = (Q, T) => seqPos(Q, T) >= 0;
  const entryToks = e => e.t || (e.t = e.n.split(' ').map(lite));
  SG.wordsMatch = (q, s) => { const Q = toks(q); return Q.length > 0 && seqMatch(Q, toks(s)); };
  SG.defs = [];
  const defCache = new Map();
  SG.defIndex = function (taarif) {
    /* term2: المصطلح بلا ما بين القوسين، فـ«السند لأمر» يطابق «السند لأمر (السند الإذني)» كلَّه */
    SG.defs = (taarif || []).map(t => ({ t, term: toks(t.term), term2: toks((t.term || '').replace(/\([^)]*\)/g, ' ')), def: toks(t.def) }));
    defCache.clear();
  };
  /* يعيد التعريفات المطابقة: ما طابق لفظُه المصطلحَ كلَّه أولاً، ثم ما في المصطلح، ثم ما في نص التعريف */
  SG.defFind = function (q, max) {
    max = max || 60;
    const Q = toks((q || '').trim());
    if (!Q.length) return SG.defs.slice(0, max).map(x => x.t);
    const key = Q.map(x => x.w).join(' ') + '|' + max;
    if (defCache.has(key)) return defCache.get(key);
    const r0 = [], r1 = [], r2 = [];
    for (const x of SG.defs) {
      const a = seqMatch(Q, x.term), b = !a && seqMatch(Q, x.term2);
      if (a || b) ((a ? x.term : x.term2).length === Q.length ? r0 : r1).push(x.t);
      else if (seqMatch(Q, x.def)) r2.push(x.t);
    }
    const res = r0.concat(r1, r2).slice(0, max);
    defCache.set(key, res);
    return res;
  };
  /* ذاكرةٌ لدالة الامتحان: يُمتحن النص الواحد مرة */
  SG.memo = function (fn) {
    const m = new Map();
    return s => { const k = AR.norm(s || ''); if (!m.has(k)) m.set(k, !!fn(s)); return m.get(k); };
  };

  root.SG = SG;
  if (typeof module !== 'undefined' && module.exports) module.exports = SG;
})(typeof window !== 'undefined' ? window : globalThis);
