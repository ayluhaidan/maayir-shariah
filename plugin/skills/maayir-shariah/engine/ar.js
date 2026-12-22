/* محرّك المطابقة العربي لكشاف المعاملات المدنية
   ثلاث درجات: الكلمة بعينها ← ساقها بعد نزع اللواصق و«أل» ← جذرها
   يعمل في المتصفح وفي node معاً */
(function (root) {
  'use strict';
  const AR = {};

  /* ---------- التطبيع ---------- */
  /* المصطلحات الإنجليزية: تُردّ إلى مقابلها العربي قبل التطبيع (في السؤال وفي النص معاً).
     القسم الأول ألفاظٌ وردت في نصّ المعايير نفسها؛ والثاني أسماء العقود بحروف لاتينية. */
  const LATIN = [];
  ('futures:المستقبليات|options:الاختيارات|option:الاختيارات|swaps:المبادلات المؤقتة المقايضة|swap:المبادلات المؤقتة المقايضة|factoring:شراء الفواتير بالخصم الفاكتورنغ|' +
   'bank draft:الشيك المصرفي|banker s cheque:الشيك المصرفي|personal cheque:الشيك الشخصي|certified cheque:الشيك المصدق|cheque:الشيك|check:الشيك|market cap:القيمة السوقية|' +
   'libor:الليبور|time sharing:المهايأة الزمانية|timeshare:المهايأة الزمانية|hire purchase:البيع الإيجاري|build operate transfer:البناء والتشغيل والإعادة|bot:البناء والتشغيل والإعادة|' +
   'memorandum of understanding:مذكرة تفاهم|mou:مذكرة تفاهم|incoterms:المصطلحات التجارية الدولية|bill of lading:بوليصة الشحن|commodities:السلع|derivatives:المشتقات|' +
   'spot contracts:العقود الحالة|spot:العقود الحالة|forward contracts:العقود الآجلة|forward:العقود الآجلة|margin:بيع الهامش|short sale:البيع القصير|short selling:البيع القصير|' +
   'settlement:التسوية|benchmark:المؤشرات|custodian:خدمات الحفظ|custody:خدمات الحفظ|trust:العهدة المالية|unallocated gold:الذهب غير المخصص|allocated gold:الذهب المخصص|' +
   'unallocated:غير المخصص|allocated:المخصص|reverse repo:اتفاقية إعادة الشراء الريبو العكسي|repo:اتفاقية إعادة الشراء الريبو|collateral:رهن|securitization:توريق|securitisation:توريق|' +
   'debit card:بطاقة الحسم|prepaid card:بطاقة الدفع المقدم|charge card:بطاقة الائتمان غير المتجدد|credit card:بطاقة الائتمان|cost of fund:تكلفة الأموال|cost of funds:تكلفة الأموال|' +
   'opportunity cost:الفرصة الضائعة|capital gain:الزيادة الرأسمالية|set off:المقاصة|agreement to sell:الاتفاقية على إبرام عقد بيع|' +
   'commodity murabaha:التورق المرابحة في السلع|murabaha:المرابحة|murabahah:المرابحة|tawarruq:التورق|ijara:الإجارة|ijarah:الإجارة|sukuk:الصكوك|mudaraba:المضاربة|mudarabah:المضاربة|' +
   'diminishing musharaka:المشاركة المتناقصة|musharaka:المشاركة|musharakah:المشاركة|salam:السلم|istisna:الاستصناع|wakala:الوكالة|wakalah:الوكالة|kafala:الكفالة|kafalah:الكفالة|' +
   'hawala:الحوالة|hawalah:الحوالة|rahn:الرهن|takaful:التأمين الإسلامي|retakaful:إعادة التأمين الإسلامي|reinsurance:إعادة التأمين|zakat:الزكاة|zakah:الزكاة|waqf:الوقف|' +
   'qard:القرض|riba:الربا|gharar:الغرر|arbun:العربون|urbun:العربون|overdraft:السحب على المكشوف|letter of credit:الاعتماد المستندي|documentary credit:الاعتماد المستندي|' +
   'letter of guarantee:خطاب الضمان|mortgage:الرهن|lease:الإجارة|shares:الأسهم|stocks:الأسهم|bonds:السندات|forex:المتاجرة في العملات|bitcoin:البتكوين')
    .split('|').forEach(x => { const i = x.indexOf(':'); LATIN.push([x.slice(0, i), x.slice(i + 1)]); });
  LATIN.sort((a, b) => b[0].length - a[0].length);
  const LATIN_RX = new RegExp('(?:^|[^a-z])(' + LATIN.map(x => x[0].replace(/ /g, ' +')).join('|') + ')(?![a-z])', 'g');
  const LATIN_MAP = new Map(LATIN);
  AR.latin = function (s) {
    if (!/[A-Za-z]/.test(s)) return s;
    const t = s.toLowerCase().replace(/[-'’_\/.]/g, ' ').replace(/\s+/g, ' ');
    return t.replace(LATIN_RX, (m, k) => ' ' + (LATIN_MAP.get(k.replace(/ +/g, ' ')) || '') + ' ');
  };
  AR.norm = function (s) {
    return AR.latin(s || '').normalize('NFKC')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))      /* قبل حذف التشكيل: نطاقه يشمل الأرقام الهندية */
      .replace(/[ً-ٰٟـۖ-ۭ]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^ء-ي0-9\s]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  };

  /* كلمات وظيفية لا وزن لها في المطابقة (مطبَّعة) */
  const STOP = new Set(('في من علي الي عن ان اذا التي الذي الذين اللذين اللتين ما ماذا هو هي هم هما مع او ام و ثم قد لا لم لن بين كل هذا هذه ذلك تلك ' +
    'به له فيه منه عليه عليها لها بها فيها منها اليه اليها عنه عنها لهم لديه عند عندما حين حيث كان كانت يكون تكون ليس ' +
    'اي ايضا فقط حتي بعض غير دون انه انها بان لان كما مما عما فيما ولو لو اما الا ال يا هل ام ذات ذو ذي نحو لدي كذلك ' +
    'ايش وش هناك هنا لي لك انا انت نحن يعني طيب لو سمحت ممكن ارجو اريد ابغي ابي اود سوال استفسار').split(' '));
  AR.STOP = STOP;
  /* ألفاظ الاستفهام والصياغة: تُرجِّح بين المسائل المتقاربة ولا تقود الانتقاء */
  const WEAK = new Set(('متي كيف كيفيه لماذا كم اين حكم الحكم احكام الاحكام اثر الاثر اثار تعريف مفهوم مقصود المقصود مراد المراد معني ' +
    'ضابط معيار شروط يشترط صور انواع اقسام حالات امثله فرق الفرق الفروق يجوز يصح يحق يمكن يعد يعتبر يترتب المترتب مترتب ' +
    'ماهي ماهو يكون تكون حال حاله يلزم يجب عرف اشرح اذكر بين وضح هو').split(' '));
  AR.WEAK = WEAK;

  AR.words = s => { const n = AR.norm(s); return n ? n.split(' ') : []; };
  /* ألفاظ عامية شائعة في السؤال: تُردّ إلى مقابلها الفصيح قبل المطابقة، وما لا معنى له في البحث يُحذف */
  const DIALECT = {};
  ('وش:ما|ايش:ما|شنو:ما|مين:من|منو:من|وين:اين|فين:اين|ليش:لماذا|ليه:لماذا|شلون:كيف|' +
   'ابغي:|ابغا:|ابي:|نبي:|يبي:يطلب|تبي:تطلب|يبغي:يطلب|اقدر:يجوز|نقدر:يجوز|يقدر:يجوز|تقدر:يجوز|' +
   'اللي:الذي|الي:الذي|عشان:|علشان:|الحين:|هالحين:|دحين:|لين:حتي|مره:|مرره:|بس:|برضه:|كمان:|زي:|' +
   'طاح:سقط|طاحت:سقطت|خرب:تعطل|خربت:تعطلت|خربان:معطل|طلع:ظهر|طلعت:ظهرت|حطيت:وضعت|حط:وضع|حاط:وضع|لقيت:وجدت|لقي:وجد|' +
   'اسوي:|نسوي:|يسوي:|سويت:احدثت|فلوس:مال|فلوسي:مالي|قروش:مال|مصاري:مال|ماسك:حابس|ماسكه:حابسه|ماسكين:حابسين|' +
   'رافض:يرفض|رافضه:ترفض|شارط:اشترط|شارطين:اشترطوا|خلاص:|ياخي:|والله:|صراحه:|بالله:|تكفي:|لازم:يلزم|ولا:|' +
   'ثاني:اخر|ثانيه:اخري|واحد:شخص|حرامي:سارق|' +
   'يمدي:يجوز|يمديه:يجوز|يمديني:يجوز|يمدينا:يجوز|يصير:يجوز|ينفع:يصح|يمشي:يصح|يضبط:يصح|ياها:|اياها:|ياه:|بكره:غدا|باجر:غدا|' +
   'مو:ليس|مب:ليس|موب:ليس|مهو:ليس|ماني:لست|كاش:نقدا|قسط:تقسيط|اقساط:تقسيط|جير:تظهير|جيرت:تظهير|تجيير:تظهير|يطلبني:دائن|اطلبه:مدين|' +
   'دايني:دائني|داين:دائن|سلف:قرض|سلفه:قرض|تسليف:قرض|عربون:عربون|بيعه:بيع|شريت:اشتريت|شاري:مشتري|مأجر:مؤجر|ماجر:مؤجر|مستاجر:مستأجر|').split('|').forEach(x => { if (!x) return; const [a, b] = x.split(':'); DIALECT[a] = (b || '').split(' ').filter(Boolean); });
  AR.DIALECT = DIALECT;
  /* «الظروف الراهنة» وصفٌ للزمن لا للرهن: تُردّ إلى «الحالية» حتى لا يجرّها الجذر إلى باب الرهن */
  const RAHIN = /(الظروف|ظروف|الاوضاع|اوضاع|الوضع|وضع|الوقت|الحاله|الازمه|الاحوال|المرحله) (ال)?راهن[هة]?(?= |$)/g;
  AR.qwords = function (s) {
    const out = [];
    for (const w of AR.norm(s).replace(RAHIN, '$1 $2طاريه $2حاليه').split(' ').filter(Boolean)) {
      if (Object.prototype.hasOwnProperty.call(DIALECT, w)) { for (const r of DIALECT[w]) out.push(r); continue; }
      /* مع ضمير متصل: ولدي، سيارته ... */
      out.push(w);
    }
    return out;
  };

  /* ---------- السوق (نزع اللواصق) ---------- */
  const PRE_AL = /^(وبال|وكال|فبال|فكال|ولل|فلل|وال|فال|بال|كال|لل|ال)/;
  const PRON = ['هما', 'كما', 'هم', 'هن', 'كم', 'نا', 'ها', 'ه', 'ك', 'ي'];
  const INFL = ['يات', 'ات', 'ون', 'ين', 'وا', 'يه', 'ه', 'ي', 'ا'];

  const stemCache = new Map();
  /* يعيد مجموعة السوق المحتملة للكلمة (تشمل الكلمة نفسها) */
  AR.stems = function (w) {
    let c = stemCache.get(w); if (c) return c;
    const out = new Set([w]);
    const bases = [w];
    const m = PRE_AL.exec(w);
    if (m && w.length - m[0].length >= 3) bases.push(w.slice(m[0].length));
    else {
      /* لواصق الحرف الواحد: و ف (ثم ب ل ك) — احتمالٌ لا قطع */
      if (/^[وف]/.test(w) && w.length >= 4) {
        const r = w.slice(1); bases.push(r);
        const m2 = PRE_AL.exec(r);
        if (m2 && r.length - m2[0].length >= 3) bases.push(r.slice(m2[0].length));
        else if (/^[بلك]/.test(r) && r.length >= 5) bases.push(r.slice(1));
      }
      if (/^[بلك]/.test(w) && w.length >= 5) bases.push(w.slice(1));
    }
    for (let bi = 0; bi < bases.length; bi++) {
      const b = bases[bi];
      out.add(b);
      /* الكلمة التي نُزعت منها «أل» في احتمالٍ آخر: لا تُنزع لواحقها إلا إن بقي منها خمسة أحرف */
      const min = (bi === 0 && m) ? 5 : 3;
      /* ضمير متصل واحد */
      const lvl1 = [b];
      for (const p of PRON) if (b.length - p.length >= min && b.endsWith(p)) { lvl1.push(b.slice(0, -p.length)); break; }
      for (const x of lvl1) {
        out.add(x);
        for (const f of INFL) if (x.length - f.length >= min && x.endsWith(f)) out.add(x.slice(0, -f.length));
      }
    }
    c = [...out]; stemCache.set(w, c); return c;
  };

  /* ---------- الجذر (هيكل الحروف الأصلية) ---------- */
  const rootCache = new Map();
  function skel(x) { return x.replace(/[اويء]/g, ''); }
  function addRoot(set, x, depth) {
    if (x.length < 2 || x.length > 5) return;
    if (x.length <= 3) set.add(x);
    if (x.length === 3) {
      if (x[1] === 'ت') set.add(x[0] + x[2]);          /* افتعل من الأجوف والناقص: اشترى ← شر */
      if (x[0] === 'م' || x[0] === 'ت') set.add(x.slice(1)); /* مبيع ← بع ، توكيل ← كل */
    }
    if (x.length >= 4 && depth < 3) {
      for (const p of ['مست', 'ست', 'مت', 'من', 'م', 'ت', 'ن', 'س'])
        if (x.startsWith(p) && x.length - p.length >= 2) addRoot(set, x.slice(p.length), depth + 1);
      if (x[1] === 'ت') addRoot(set, x[0] + x.slice(2), depth + 1);   /* افتعل: التزم ← لزم */
      if (/[نته]$/.test(x)) addRoot(set, x.slice(0, -1), depth + 1);
    }
  }
  AR.roots = function (w) {
    let c = rootCache.get(w); if (c) return c;
    const set = new Set();
    for (const s of AR.stems(w)) {
      if (s.length < 2) continue;
      addRoot(set, skel(s), 0);
    }
    c = [...set]; rootCache.set(w, c); return c;
  };

  /* تساوٍ مرِن بين كلمتين: يتقاطع سوقاهما */
  AR.eq = function (a, b) {
    if (a === b) return true;
    const sa = AR.stems(a), sb = AR.stems(b);
    for (const x of sa) if (x.length >= 3 && sb.includes(x)) return true;
    return false;
  };

  /* ---------- المعجم: مجموعات المفاهيم ---------- */
  /* كل مجموعة: canon = ألفاظ الكشاف ، alias = ألفاظ المستعملين والقوانين الأخرى */
  AR.loadLex = function (text) {
    const groups = [];
    for (let line of text.split('\n')) {
      line = line.trim(); if (!line || line[0] === '#') continue;
      let w = 1;
      const mw = /^@([\d.]+)\s+/.exec(line); if (mw) { w = +mw[1]; line = line.slice(mw[0].length); }
      const [c, a] = line.split('||');
      const rawC = c.split('|').map(x => x.trim()).filter(Boolean), rawA = (a || '').split('|').map(x => x.trim()).filter(Boolean);
      /* النجمة في العبارة فجوةٌ تتسع لأربع كلمات: «جاري * باع» */
      const ph = x => { const o = []; for (const seg of x.split('*')) { const ws = AR.words(seg); if (o.length && ws.length) o.push(null); for (const w of ws) o.push(w); } return o; };
      const canon = rawC.map(x => AR.words(x)).filter(x => x.length);
      const alias = rawA.map(ph).filter(x => x.length);
      groups.push({ canon, alias, w, rawC, rawA });
    }
    AR.lex = groups;
    /* فهرس العبارات بأول كلمة منها (بكل سوقها) */
    const idxC = new Map(), idxA = new Map();
    const put = (map, phrase, gid) => {
      for (const s of AR.stems(phrase[0])) {
        if (s.length < 2) continue;
        let arr = map.get(s); if (!arr) map.set(s, arr = []);
        arr.push([phrase, gid]);
      }
    };
    groups.forEach((g, gid) => {
      g.canon.forEach(p => { put(idxC, p, gid); put(idxA, p, gid); });
      g.alias.forEach(p => put(idxA, p, gid));
    });
    AR.lexC = idxC; AR.lexA = idxA;
    AR.rootIndex();
    return groups;
  };
  /* فهرس جذري للعبارات المفردة: «كفلت» ← الكفالة ، «تصالحنا» ← الصلح */
  AR.rootIndex = function () {
    const map = new Map();
    AR.lex.forEach((g, gid) => {
      if (g.w < 1) return;
      for (const ph of g.canon.concat(g.alias)) {
        if (ph.length !== 1 || !ph[0] || ph[0].length < 4) continue;
        for (const r of AR.roots(ph[0])) { if (r.length < 3) continue; let a = map.get(r); if (!a) map.set(r, a = new Set()); a.add(gid); }
      }
    });
    AR.lexR = map;
  };
  /* مطابقة عبارة (قد تتضمن فجوات) ابتداءً من الموضع i؛ تعيد موضع آخر كلمة مطابقة أو -1 */
  function matchPh(ws, i, ph, k) {
    let last = i - 1;
    for (; k < ph.length; k++) {
      if (ph[k] === null) {
        for (let skip = 0; skip <= 4; skip++) { const e = matchPh(ws, i + skip, ph, k + 1); if (e >= 0) return e; }
        return -1;
      }
      if (i >= ws.length || !AR.eq(ws[i], ph[k])) return -1;
      last = i; i++;
    }
    return last;
  }
  /* يستخرج المفاهيم الواردة في تسلسل كلمات؛ يعيد [{g, from, to}] */
  AR.concepts = function (ws, useAlias) {
    const map = useAlias ? AR.lexA : AR.lexC; const out = [];
    if (!map) return out;
    for (let i = 0; i < ws.length; i++) {
      const seen = new Set();
      for (const s of AR.stems(ws[i])) {
        const arr = map.get(s); if (!arr) continue;
        for (const [ph, gid] of arr) {
          if (seen.has(gid + ':' + ph.length)) continue;
          const end = matchPh(ws, i, ph, 0);
          if (end >= 0) { seen.add(gid + ':' + ph.length); out.push({ g: gid, from: i, to: end }); }
        }
      }
    }
    return out;
  };

  /* ---------- الفهرس المعكوس ---------- */
  const FW = [1.0, 0.55, 0.35];        /* وزن الحقل: نص المسألة، عنوان المادة، السياق */
  const TW = [10, 7, 3.6, 2.4];        /* وزن الدرجة: كلمة، ساق، جذر ثلاثي، جذر ثنائي */

  AR.build = function (K) {
    const N = K.rows.length;
    const M0 = new Map(), M1 = new Map(), M2 = new Map(), MC = new Map();
    const add = (map, key, id, f) => {
      let o = map.get(key); if (!o) map.set(key, o = new Map());
      const cur = o.get(id); if (cur === undefined || FW[f] > FW[cur]) o.set(id, f);
    };
    const artWords = {}; for (const k in K.arts) artWords[k] = AR.words(K.arts[k]);
    const ctxWords = K.s.map(x => AR.words(x.replace(/\[[^\]]*\]/g, ' ')));
    const rowW = new Array(N), rowLen = new Array(N);
    let tot = 0;
    for (let i = 0; i < N; i++) {
      const r = K.rows[i];
      const fields = [AR.words(r[11]), artWords[r[6]] || [], []];
      for (const k of [0, 1, 2, 3, 4, 5]) if (r[k] >= 0) fields[2] = fields[2].concat(ctxWords[r[k]]);
      rowW[i] = fields[0]; rowLen[i] = fields[0].length; tot += rowLen[i];
      for (let f = 0; f < 3; f++) {
        const ws = fields[f];
        for (const w of ws) {
          if (STOP.has(w) || w.length < 2) continue;
          add(M0, w, i, f);
          for (const s of AR.stems(w)) if (s.length >= 2) add(M1, s, i, f);
          for (const rt of AR.roots(w)) add(M2, rt, i, f);
        }
        for (const c of AR.concepts(ws, false)) add(MC, c.g, i, f);
      }
    }
    AR.ix = { K, N, M0, M1, M2, MC, rowW, rowLen, avg: tot / N };
    return AR.ix;
  };
  const idf = (map, key, N) => { const o = map.get(key); return o ? Math.log(1 + N / o.size) : 0; };

  /* ---------- تحليل السؤال ---------- */
  AR.parse = function (q) {
    const all = AR.qwords(q);
    /* رقم مادة مذكور صراحة */
    let art = null;
    const ma = /(?:^|\s)(?:الماده|ماده|م)\s*(\d{1,3})(?:\s|$)/.exec(AR.norm(q));
    if (ma) art = ma[1];
    const cs = AR.concepts(all, true);
    /* مفاهيم بالجذر: للكلمة التي لم تدخل في عبارة مطابقة */
    const soft = new Map();
    all.forEach((w, i) => {
      if (STOP.has(w) || WEAK.has(w) || w.length < 4) return;
      if (cs.some(c => i >= c.from && i <= c.to && AR.lex[c.g].w >= 1)) return;
      for (const r of AR.roots(w)) { if (r.length < 3) continue; const gs = AR.lexR.get(r); if (!gs) continue; for (const g of gs) { if (!soft.has(g)) soft.set(g, i); } }
    });
    const toks = [];
    all.forEach((w, i) => {
      if (STOP.has(w) || w.length < 2 || /^\d+$/.test(w)) return;
      if (art && (w === 'الماده' || w === 'ماده' || w === 'م')) return;
      const cg = cs.filter(c => i >= c.from && i <= c.to).map(c => c.g);
      for (const [g, wi] of soft) if (wi === i) cg.push(g);
      toks.push({ w, i, weak: WEAK.has(w), stems: AR.stems(w), roots: AR.roots(w), cg });
    });
    const hard = new Set(cs.map(c => c.g));
    return { all, toks, cs: [...new Set([...hard, ...soft.keys()])], soft: new Set([...soft.keys()].filter(g => !hard.has(g))), art };
  };

  /* ---------- البحث ---------- */
  AR.search = function (q, limit, opts) {
    const ix = AR.ix, N = ix.N, P = (typeof q === 'string') ? AR.parse(q) : q;
    opts = opts || {};
    if (!P.toks.length && !P.cs.length && !P.art) return [];
    const score = new Float64Array(N), hit = new Float32Array(N), hit0 = new Float32Array(N);
    const strong = P.toks.filter(t => !t.weak).length;
    const tokBest = P.toks.map(() => new Map());   /* لكل كلمة: الصف ← أفضل درجة */
    P.toks.forEach((t, ti) => {
      const best = tokBest[ti];
      const feed = (map, key, tw) => {
        const o = map.get(key); if (!o) return;
        const w = tw * Math.log(1 + N / o.size) * (t.weak ? 0.4 : 1);
        for (const [id, f] of o) { const v = w * FW[f]; const c = best.get(id); if (c === undefined || v > c[0]) best.set(id, [v, f]); }
      };
      feed(ix.M0, t.w, TW[0]);
      for (const s of t.stems) if (s.length >= 2 && s !== t.w) feed(ix.M1, s, TW[1] * (s.length >= 3 ? 1 : 0.6));
      if (ix.M1.has(t.w)) feed(ix.M1, t.w, TW[1]);
      for (const r of t.roots) feed(ix.M2, r, r.length >= 3 ? TW[2] : TW[3]);
    });
    /* المفاهيم */
    const conBest = P.cs.map(() => new Map());
    P.cs.forEach((g, ci) => {
      const o = ix.MC.get(g); if (!o) return;
      const w = 8.5 * (AR.lex[g].w || 1) * (P.soft && P.soft.has(g) ? 0.6 : 1) * Math.log(1 + N / o.size);
      for (const [id, f] of o) conBest[ci].set(id, [w * FW[f], f]);
    });
    /* الجمع: الكلمة التي تنتمي إلى مفهوم تأخذ أعلى القيمتين */
    let nUnits = 0;
    const cand = new Set();
    P.toks.forEach((t, ti) => {
      const merged = new Map(tokBest[ti]);
      for (const g of t.cg) {
        const ci = P.cs.indexOf(g); if (ci < 0) continue;
        for (const [id, v] of conBest[ci]) { const c = merged.get(id); if (c === undefined || v[0] > c[0]) merged.set(id, v); }
      }
      const counts = strong ? !t.weak : true;
      /* قيمة الكلمة = أعلى ما تبلغه في أي صف؛ فما لا وجود له في الكشاف لا يُحسب على التغطية */
      let u = 0; for (const v of merged.values()) if (v[0] > u) u = v[0];
      u = Math.sqrt(u);
      if (counts) nUnits += u;
      for (const [id, v] of merged) { score[id] += v[0]; if (counts) { hit[id] += u; if (v[1] === 0) hit0[id] += u; } cand.add(id); }
    });
    if (!nUnits) nUnits = 1;
    /* مفاهيم لا كلمات لها بعد الحذف (نادر) */
    P.cs.forEach((g, ci) => { if (!P.toks.some(t => t.cg.includes(g))) for (const [id, v] of conBest[ci]) { score[id] += v[0]; cand.add(id); } });
    const out = [];
    if (P.art) ix.K.rows.forEach((r, id) => { if (r[6] === P.art) cand.add(id); });
    for (const id of cand) {
      let s = score[id];
      const cov = hit[id] / nUnits, cov0 = hit0[id] / nUnits;
      s *= (0.35 + 0.65 * cov * cov);                 /* تغطية كلمات السؤال */
      s *= (1 + 0.35 * cov0);                         /* تغطيتها في نص المسألة نفسه */
      s /= (0.8 + 0.2 * ix.rowLen[id] / ix.avg);      /* تفضيل المسألة المركَّزة */
      const r = ix.K.rows[id];
      if (r[10] === 0) s *= 1.04;                     /* عنوان المادة */
      if (P.art && r[6] === P.art) s = s * 1.6 + (r[10] === 0 ? 60 : 40);  /* رقم مادة مذكور */
      out.push([s, id]);
    }
    out.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    /* مكافأة التجاور: كلمتان متتاليتان في السؤال متتاليتان في المسألة */
    const top = out.slice(0, 120);
    if (P.toks.length > 1) {
      for (const e of top) {
        const rw = ix.rowW[e[1]]; let bg = 0;
        for (let k = 0; k + 1 < P.toks.length; k++) {
          if (P.toks[k + 1].i - P.toks[k].i > 2) continue;
          const a = P.toks[k].w, b = P.toks[k + 1].w;
          for (let j = 0; j + 1 < rw.length; j++) {
            if (AR.eq(rw[j], a) && (AR.eq(rw[j + 1], b) || (j + 2 < rw.length && AR.eq(rw[j + 2], b)))) { bg++; break; }
          }
        }
        if (bg) e[0] *= (1 + 0.12 * Math.min(bg, 4));
      }
      top.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    }
    const res = top.concat(out.slice(120)).slice(0, limit || 20);
    return opts.scores ? res : res.map(x => x[1]);
  };

  root.AR = AR;
  if (typeof module !== 'undefined' && module.exports) module.exports = AR;
})(typeof window !== 'undefined' ? window : globalThis);
