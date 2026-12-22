#!/usr/bin/env node
/* مهارة السؤال على المعايير الشرعية — خطوات السؤال الثلاث.
   node ask.js prep "<السؤال>" [short]   ← يطبع مطالبة الاستدلال (يُجاب عنها بـ JSON)
   node ask.js places <ملف nav.json>      ← يطبع المواضع وقواعد الجواب
   node ask.js verify <ملف الجواب>        ← يفحص الجواب، ويطبع الحكم وما يلزم بعده */
const fs = require('fs'), path = require('path'), os = require('os');
const E = path.join(__dirname, '..', 'engine') + path.sep, D = path.join(__dirname, '..', 'data') + path.sep;
const W = path.join(os.tmpdir(), 'maayir-ask'); fs.mkdirSync(W, { recursive: true });
const P = n => path.join(W, n);
global.window = global;
const AR = require(E + 'ar.js'); const SG0 = require(E + 'sugg.js'); const SG = (SG0 && SG0.defFind) ? SG0 : global.SG; const IX = require(E + 'idx.js'), C = require(E + 'core.js');
const J = f => JSON.parse(fs.readFileSync(D + f, 'utf8'));
AR.loadLex(fs.readFileSync(E + 'lex.txt', 'utf8'));
const kashaf = J('kashaf.json'), maayir = J('maayir.json'), lists = J('lists.json');
const taarif = J('taarif.json');
const bunudAll = J('bunud.json');
IX.buildDocs(bunudAll, kashaf, taarif); SG.defIndex(taarif); IX.build(IX.docs, -1); IX.linkSanad(J('sanadlinks.json'));
C.qbBuild(J('qbank.json'));
const listsAll = lists.slice();
if (IX.dates && IX.dates.length) listsAll.push({ key: 'tawarikh', title: 'تواريخ إصدار المعايير (لأسئلة الأزمان: ما صدر في سنة أو بين سنتين، الأقدم والأحدث)', items: IX.dates.map(x => ({ std: x.std, name: x.name, band: 'تاريخ', page: x.page, t: x.name + ': ' + x.t })) });
IX.buildFiqh(J('fiqh.json')); C.taalBuild(J('taaleel.json'), kashaf);
const hind = C.hind;
const latin = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const pnum = p => { const m = /\d+/.exec(latin(p)); return m ? +m[0] : null; };
/* مطابقٌ لبحث تبويب «التعليلات» في الأداة */
function taalFind(q) {
  if (!C.TAAL || !q || q.trim().length < 2) return [];
  const L = latin(q);
  const m = /معيار\s*(\d{1,2})(?:\s*[\/،,]?\s*(?:ال)?(?:بند)?\s*(\d+(?:\/\d+)*))?/.exec(L);
  if (m) return C.TAAL.all.filter(r => String(r.std) === m[1] && (!m[2] || r.band === m[2] || String(r.band).startsWith(m[2] + '/'))).slice(0, 60);
  const hits = C.TAAL.all.filter(r => SG.wordsMatch(q, r.q));
  if (hits.length) return hits.slice(0, 30);
  const o = [];
  IX.search(q, 10).filter(x => x[0] >= 100).map(x => IX.docs[x[1]]).filter(d => (d.kind || 'band') === 'band')
    .forEach(d => C.taalOf(d.std, d.band).forEach(r => { if (!o.includes(r)) o.push(r); }));
  return o.slice(0, 20);
}
/* مطابقٌ لبطاقة التعليل في الأداة، نصاً */
function taalText(r) {
  const nm = (maayir.find(x => x.std === r.std) || {}).name || '';
  const cite = p => '[معيار ' + hind(r.std) + ' / المستند الشرعي / ص' + hind(pnum(p) || '') + ']';
  const quoted = (x, kind) => (kind ? '(' + kind + ') ' : '') + '«' + x.quote + '» ' + cite(x.page) + (x.summary ? '\n      خلاصته: ' + x.summary : '');
  const inb = C.taalInband(r);
  const ih = C.taalIhala(r) ? '\n  إحالة: أحال ' + (r.ihala.src === 'نص البند' ? 'نص البند' : 'المستند الشرعي') + ' فيها: «' + r.ihala.quote + '»' + C.taalIhalaCite(r) : '';
  let body;
  if (!C.taalHas(r) && ih) body = ih;
  else if (C.taalHas(r)) body = '\n  الدليل: ' + (r.dalil && r.dalil.quote ? quoted(r.dalil, r.dalil.kind) : 'لم يذكر المستند الشرعي دليلًا نصيًّا لهذه المسألة.') +
    '\n  العلة: ' + (r.illa && r.illa.quote ? quoted(r.illa) : 'لم يذكر المستند الشرعي علةً لهذه المسألة.') + ih;
  else {
    body = '\n  ' + (r.band == null ? 'لم ينص المعيار على تعليلٍ لهذا التعريف.' : 'لم يذكر المستند الشرعي تعليلًا لهذه المسألة بعينها.') + (inb ? '\n  وفي نص البند نفسه: «' + inb + '»' : '');
    const kids = C.taalDeep(r.std, r.band).filter(x => x !== r && C.taalHas(x));
    if (kids.length) body += '\n  ولبنوده الفرعية تعليل:' + kids.map(k => '\n   - بند ' + hind(k.band) + ' — ' + k.q + ': ' + (k.dalil && k.dalil.quote ? 'الدليل «' + k.dalil.quote + '» ' + cite(k.dalil.page) + ' ' : '') + (k.illa && k.illa.quote ? 'العلة «' + k.illa.quote + '» ' + cite(k.illa.page) : '')).join('');
  }
  return '● ' + r.q + ' — [معيار ' + hind(r.std) + ' (' + nm + ') / ' + (r.band == null ? 'التعريفات' : 'بند ' + hind(r.band)) + ' / ص' + hind(r.kpage || '') + ']' + body;
}
/* نص موضع القائمة كاملاً: إن كان المخزَّن في القائمة أول نص البند مقطوعاً، عُرض نص البند كله */
const bandText = new Map(); for (const r of bunudAll) if (r.band && !bandText.has(r.std + '|' + r.band)) bandText.set(r.std + '|' + r.band, String(r.text || '').replace(/\s+/g, ' ').trim());
function fullT(it) {
  const t = String(it.t || '').replace(/\s+/g, ' ').trim(); const f = bandText.get(it.std + '|' + it.band);
  return (f && f.length > t.length && f.startsWith(t.slice(0, Math.max(20, t.length - 3)))) ? f : t;
}
const [cmd, a1, a2] = process.argv.slice(2);
const out = s => process.stdout.write(s + '\n');
const SEP = '\n══════════════════════════════════════\n';
// ── تنبيه الإصدار: يقابل رقم هذه النسخة برقم آخر إصدار في المستودع، ويسكت إن تعذر الوصول ──
const VERSION = '1.0.4';
const VER_URL = process.env.MAAYIR_VER_URL || 'https://github.com/ayluhaidan/maayir-shariah/raw/main/version.txt';
const DL_URL = 'https://github.com/ayluhaidan/maayir-shariah/raw/main/maayir-shariah.skill';
function latestVersion() {
  try { const c = JSON.parse(fs.readFileSync(P('ver.json'), 'utf8')); if (c.v && Date.now() - c.t < 6 * 3600e3) return c.v; } catch (e) {}
  let v = '';
  const { spawnSync } = require('child_process');
  for (const [exe, args] of [['curl', ['-fsSL', '--max-time', '5', VER_URL]], ['wget', ['-q', '-T', '5', '-O', '-', VER_URL]]]) {
    try { const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 8000 }); if (r.status === 0) { v = String(r.stdout || '').trim().split(/\s+/)[0] || ''; if (/^\d+(\.\d+)*$/.test(v)) break; v = ''; } } catch (e) {}
  }
  if (v) { try { fs.writeFileSync(P('ver.json'), JSON.stringify({ t: Date.now(), v })); } catch (e) {} }
  return v;
}
function newer(a, b) { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; } return false; }
process.on('exit', code => {
  if (code !== 0 || !['verify', 'def', 'taal', 'diffverify', 'lists', 'list', 'browse', 'page'].includes(cmd)) return;
  const v = latestVersion();
  if (v && newer(v, VERSION)) out('\n【تنبيه إصدار】 صدر إصدار أحدث من هذه المهارة (' + hind(v) + ')، والمضاف عند المستخدم (' + hind(VERSION) + '). أخبره بذلك في آخر جوابك بسطر واحد، وأعطه رابط التنزيل: ' + DL_URL);
});
function state() {
  const q = fs.readFileSync(P('q.txt'), 'utf8').trim(), mode = fs.readFileSync(P('mode.txt'), 'utf8').trim();
  const nav = C.cleanNav(JSON.parse(fs.readFileSync(P('nav.json'), 'utf8')), maayir);
  const places = C.gather(C.retrieve(q, nav, 14), { max: 30, q, premise: !!nav.premise });
  const list = nav.list ? C.trimList(listsAll.find(L => L.key === nav.list), nav, places) : null;
  return { q, mode, nav, places, list };
}
if (cmd === 'prep') {
  const q = String(a1 || '').trim();
  if (!q) { out('اكتب السؤال بين علامتي تنصيص.'); process.exit(1); }
  fs.writeFileSync(P('q.txt'), q); fs.writeFileSync(P('mode.txt'), a2 === 'short' ? 'short' : 'full'); fs.writeFileSync(P('stage.txt'), 'first'); try { fs.unlinkSync(P('second.flag')); } catch (e) {}
  if (C.vague(q)) { out('غامض: لم يتبيّن موضوع السؤال. اطلب من السائل أن يذكر العقد أو المسألة.'); process.exit(0); }
  const prelim = IX.search(q, 24).map(r => IX.docs[r[1]]);
  for (const x of C.qbPlaces(q, 8, 0.2)) { const d = IX.docs[x.id]; if (!prelim.includes(d)) prelim.push(d); }
  out('【الخطوة ١ من ٣: الاستدلال】 اكتب JSON المطلوب في ملف، ثم شغّل: node ask.js places <الملف>' + SEP + C.navPrompt(q, prelim, maayir, listsAll, []));
} else if (cmd === 'places') {
  fs.copyFileSync(a1, P('nav.json'));
  const { q, mode, nav, places, list } = state();
  if (nav.out) { out('خارج المعايير: هذا السؤال خارج ما تتناوله المعايير الشرعية. أخبر السائل بذلك ولا تُجب من غيرها.'); process.exit(0); }
  out('【الخطوة ٢ من ٣: الجواب】 اكتب الجواب في ملف كما تطلب التعليمات الآتية، ثم شغّل: node ask.js verify <الملف>' + SEP + C.answerPrompt(q, places, nav, list, mode));
} else if (cmd === 'verify') {
  let { q, mode, nav, places, list } = state();
  const stage = fs.readFileSync(P('stage.txt'), 'utf8').trim();
  const more = () => { const have = new Set(places.map(d => C.key(d))); return places.concat(C.gather(C.secondLook(q, nav, places, 12), { max: 16, q }).filter(d => !have.has(C.key(d)))); };
  if (stage === 'second' || fs.existsSync(P('second.flag'))) places = more();
  const text = fs.readFileSync(a1, 'utf8');
  const V = C.verify(text, places, list, q);
  const LABEL = { verified: '✓ منقولٌ من المواضع', partial: '◐ منقولٌ جزئياً', unverified: '◇ مستخرَجٌ آلياً', noquote: '◇ صياغةٌ آلية', absent: '◇ لم يرد في المواضع', badpage: '◐ صفحةٌ لا تطابق بندها', loose: '⚠ فيه ما لا موضع له', badcite: '⚠ عزوٌ لا يُعتمد', bad: '⚠ عزوٌ لا يُعتمد' };
  const bad = V.badCite || V.badPage || (V.loose && V.loose.length) || (V.taalDeny && V.taalDeny.length) || (V.taalMix && V.taalMix.length);
  let next = 'done';
  if (stage === 'first' && (V.absent || V.partAbsent) && (nav.std || []).length && C.secondLook(q, nav, places, 12).length) next = 'second';
  else if (stage !== 'fix' && bad) next = 'fix';
  out('【الخطوة ٣ من ٣: الفحص】 الوسم: ' + (LABEL[V.grade] || V.grade) +
    ' · العزو: ' + V.cites.length + (V.cites.filter(c => c.supplied === false).length ? ' (منها ' + V.cites.filter(c => c.supplied === false).length + ' إلى موضع غير معروض)' : '') +
    ((V.loose || []).length ? ' · جمل بلا موضع: ' + V.loose.length : ''));
  if (next === 'second') {
    fs.writeFileSync(P('stage.txt'), 'second'); fs.writeFileSync(P('second.flag'), '1');
    out('المطلوب: أعد كتابة الجواب بحسب ما يأتي، ثم افحصه مرة أخرى بالأمر نفسه.' + SEP + C.answerPrompt(q, more(), nav, list, mode) + '\n\n' + C.SECOND_NOTE);
  } else if (next === 'fix') {
    fs.writeFileSync(P('stage.txt'), 'fix');
    out('المطلوب: صحّح الجواب بحسب ما يأتي، ثم افحصه مرة أخرى بالأمر نفسه.' + SEP + C.fixPrompt(q, text, V, places));
  } else {
    try { fs.unlinkSync(P('second.flag')); } catch (e) {}
    if ((V.loose || []).length) out('احذف من الجواب قبل عرضه هذه الجمل التي لا موضع لها، ونبّه السائل أن الجواب ناقص بقدرها:\n- ' + V.loose.join('\n- '));
    out('انتهى الفحص. اعرض الجواب على السائل كما هو، وضع في أوله الوسم المذكور أعلاه.');
  }
} else if (cmd === 'def') {
  /* التعريفات المنصوصة في ملاحق المعايير */
  const q = String(a1 || '').trim(); const hits = q ? SG.defFind(q, 12) : [];
  if (!hits.length) { out('لا تعريف بهذا اللفظ في ملاحق المعايير. أخبر السائل بذلك، ولا تعرّف من عندك. وله أن يسأل عنه بخدمة السؤال.'); process.exit(0); }
  out('【التعريفات】 الوسم: ✓ منقولٌ بنصه من ملحق التعريفات · ' + hind(hits.length) + ' تعريفاً. اعرض الوسم أول سطر في الجواب، ثم التعريفات بنصها وعزوها كما هي، ولا تزد عليها شيئاً من خدمة أخرى:' + SEP +
    hits.map(t => '● ' + t.term + ' — [معيار ' + hind(t.std) + ' (' + t.std_name + ') / التعريفات / ص' + hind(t.page) + ']\n' + t.def).join('\n\n'));
} else if (cmd === 'taal') {
  /* التعليلات: الدليل والعلة من سجل التعليل، بلا صياغة */
  const q = String(a1 || '').trim(); const R = taalFind(q);
  if (!R.length) { out('لم تُعرف المسألة. اطلب من السائل أن يكتبها بلفظ أقرب، أو بصيغة «معيار ٨ بند ٤/٦». ولا تعلّل من عندك.'); process.exit(0); }
  const n = R.filter(C.taalHas).length;
  out('【التعليلات】 الوسم: ✓ منقولٌ بنصه من المستند الشرعي · ' + hind(R.length) + ' مسألة، منها ' + hind(n) + ' لها دليل أو علة في المستند الشرعي. اعرض الوسم أول سطر في الجواب، ثم اعرض ما يخص سؤال السائل منها بنصه وعزوه كما هو؛ وما كُتب فيه «لم يذكر» فقله بلفظه، ولا تعلّل من عندك:' + SEP + R.map(taalText).join('\n\n'));
} else if (cmd === 'diff') {
  const A = String(a1 || '').trim(), B = String(a2 || '').trim();
  if (!A || !B) { out('اكتب الأمرين: node ask.js diff "الأول" "الثاني"'); process.exit(1); }
  const DP = C.diffPlaces(A, B);
  if ((!DP.P1.length || !DP.P2.length) && !DP.both.length) { out('لم يوجد في المعايير موضعٌ بلفظ «' + (!DP.P1.length ? A : B) + '». اطلب من السائل لفظاً آخر.'); process.exit(0); }
  fs.writeFileSync(P('diff.json'), JSON.stringify([A, B]));
  out('【الفروق: الخطوة ١ من ٢】 اكتب الفرق في ملف كما تطلب التعليمات الآتية، ثم شغّل: node ask.js diffverify <الملف>' + SEP + C.diffPrompt(A, DP.P1, B, DP.P2, DP.both));
} else if (cmd === 'diffverify') {
  const [A, B] = JSON.parse(fs.readFileSync(P('diff.json'), 'utf8')); const DP = C.diffPlaces(A, B);
  const text = fs.readFileSync(a1, 'utf8'); const V = C.verify(text, DP.both.concat(DP.P1, DP.P2), null);
  const bad = V.cites.filter(c => !c.supplied);
  const banned = /ليسا عقدين مختلفين|(?:^|[\s،.:])ذاك(?:[\s،.:]|$)/.test(text);
  out('【الفروق: الخطوة ٢ من ٢】 العزو: ' + hind(V.cites.length) + (bad.length ? ' — منها ' + hind(bad.length) + ' إلى موضع غير معروض: ' + bad.map(c => c.raw).join('، ') : ' — كله إلى مواضع معروضة'));
  if (bad.length) out('المطلوب: احذف كل جملة عزوها إلى موضع غير معروض، أو صحّح عزوها من المواضع المعروضة، ثم افحص مرة أخرى.');
  else if (banned) out('المطلوب: سمِّ كل مصطلح باسمه صريحاً (لا «هذا» و«ذاك»)، ولا تقل «ليسا عقدين مختلفين» ولا نحوه، ثم افحص مرة أخرى.');
  else out('انتهى الفحص. اعرض الفرق على السائل كما هو، وفي أوله: «مستخرَجٌ آلياً من نصوص المعايير — ليس نصّاً منها».');
} else if (cmd === 'lists') {
  out('【القوائم】 اعرض العناوين على السائل، فإذا اختار قائمة فشغّل: node ask.js list <رقمها> [لفظ للتصفية أو: معيار ٨]' + SEP +
    lists.map((L, i) => hind(i + 1) + '. ' + L.title + ' (' + hind(L.items.length) + ')').join('\n'));
} else if (cmd === 'list') {
  const i = +latin(a1) - 1; const L = lists[i];
  if (!L) { out('رقم القائمة غير صحيح. شغّل: node ask.js lists'); process.exit(1); }
  const f = String(a2 || '').trim(); const ms = /معيار\s*(\d{1,2})/.exec(latin(f));
  let items = L.items;
  if (ms) items = items.filter(it => String(it.std) === ms[1]); else if (f) items = items.filter(it => SG.wordsMatch(f, it.t));
  const CAP = 60, shown = items.slice(0, CAP);
  out('【قائمة: ' + L.title + '】 الوسم: ✓ منقولٌ بنصه من المواضع · ' + hind(items.length) + ' موضعاً' + (f ? ' بعد التصفية بـ«' + f + '»' : '') + (items.length > CAP ? '؛ المعروض أول ' + hind(CAP) + '. قل للسائل العدد الكلي، واعرض عليه أن يحدد معياراً أو لفظاً لتضييقها.' : '.') + ' اعرض الوسم أول سطر في الجواب، ثم اعرضها بنصها وعزوها:' + SEP +
    shown.map(it => '- [معيار ' + hind(it.std) + (it.band ? ' / ' + (it.band === 'تعريفات' ? 'التعريفات' : 'بند ' + hind(it.band)) : '') + ' / ص' + hind(it.page) + (it.page_end && it.page_end !== it.page ? '-' + hind(it.page_end) : '') + '] ' + fullT(it)).join('\n'));
} else if (cmd === 'browse') {
  out('【المعايير الشرعية】 ' + hind(maayir.length) + ' معياراً. اعرضها على السائل كما هي:' + SEP +
    maayir.slice().sort((x, y) => x.std - y.std).map(m => 'معيار ' + hind(m.std) + ': ' + m.name + ' — ص' + hind(m.from) + (m.to !== m.from ? '–' + hind(m.to) : '')).join('\n'));
} else if (cmd === 'page') {
  /* صورة صفحة من كتاب المعايير: رقم الصفحة هو رقمها في الكتاب */
  const n = pnum(a1); const book = path.join(__dirname, '..', 'book', 'maayir.pdf');
  if (!n || n < 1 || n > 1178) { out('رقم الصفحة غير صحيح. صفحات الكتاب من ١ إلى ١١٧٨.'); process.exit(1); }
  if (!fs.existsSync(book)) { out('ملف الكتاب غير موجود في هذه النسخة من المهارة؛ اذكر للسائل رقم الصفحة فقط.'); process.exit(0); }
  const { spawnSync } = require('child_process');
  const dir = fs.existsSync('/mnt/user-data/outputs') ? '/mnt/user-data/outputs' : W;
  const base = path.join(dir, 'maayir-p' + n);
  const done = (f, kind) => { out('【صفحة ' + hind(n) + '】 ' + kind + ': ' + f + '\nاعرض هذا الملف على السائل (صورة الصفحة ' + hind(n) + ' من كتاب المعايير الشرعية)، ولا تنقل نصها من عندك.'); process.exit(0); };
  let r = spawnSync('pdftoppm', ['-f', String(n), '-l', String(n), '-r', '130', '-png', '-singlefile', book, base], { encoding: 'utf8' });
  if (r.status === 0 && fs.existsSync(base + '.png')) done(base + '.png', 'صورة');
  const py = "import sys\nb,n,o=sys.argv[1],int(sys.argv[2]),sys.argv[3]\ntry:\n import fitz\n d=fitz.open(b);d[n-1].get_pixmap(dpi=130).save(o+'.png');print('png')\nexcept Exception:\n try:\n  from pdf2image import convert_from_path\n  convert_from_path(b,dpi=130,first_page=n,last_page=n)[0].save(o+'.png');print('png')\n except Exception:\n  from pypdf import PdfReader,PdfWriter\n  w=PdfWriter();w.add_page(PdfReader(b).pages[n-1]);w.write(o+'.pdf');print('pdf')\n";
  for (const exe of ['python3', 'python']) {
    r = spawnSync(exe, ['-c', py, book, String(n), base], { encoding: 'utf8' });
    if (r.status === 0 && /png/.test(r.stdout) && fs.existsSync(base + '.png')) done(base + '.png', 'صورة');
    if (r.status === 0 && /pdf/.test(r.stdout) && fs.existsSync(base + '.pdf')) done(base + '.pdf', 'ملف PDF فيه الصفحة وحدها');
  }
  out('تعذّر استخراج الصفحة في هذه البيئة. اذكر للسائل رقم الصفحة فقط، وانقل له هذا الخطأ: ' + String((r && (r.stderr || r.error)) || '').slice(0, 300));
} else if (cmd === 'version') {
  out('الإصدار ' + hind(VERSION));
} else { out('الأوامر: prep | places | verify | def | taal | diff | diffverify | lists | list | browse | page'); process.exit(1); }
