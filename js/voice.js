/* ============================================================
   الأوامر الصوتية — «🎤 أمر صوتي»
   ------------------------------------------------------------
   بتتكلم (أو تكتب) جملة عادية بالمصري، والبرنامج بيفهم منها:
     • إضافة مهمة: «مهمة جديدة نادي سانتوس الساعة 4 سواق عم عزت ممرض هدى
       كورة قدم بالمرسيدس التكلفة 1500 جنيه»
       → نموذج المهمة بيتفتح متملّي وبيدوس «إضافة» لوحده: لو كل حاجة موجودة
         بتطلع نافذة تأكيد المبلغ (دوسة واحدة)، ولو في ناقص بيتعلّم بالأحمر.
     • تحصيل: «تحصيل مباراة سانتوس امبارح كاش» / «حصّل كل مباريات الطيران»
       → المباراة (أو المباريات) بتتحدد وبتطلع نافذة تأكيد التحصيل.
   الفهم كله على الجهاز (من غير أي خدمة برّه): أسماء الملاعب والأفراد والعربيات
   بتتقارن بالموجود في البرنامج، مع سماح لغلطات النطق البسيطة.
   كل أمر بيتسجل في «سجل الأوامر الصوتية» (fleet/voicecmds) بنصه ونتيجته،
   والنص الأصلي بيتحفظ كمان جوه المهمة نفسها.
   ============================================================ */
(function (global) {
  'use strict';

  var S = AMB.Store, M = AMB.Model, esc = AMB.esc;
  var LOG_COL = 'voicecmds', LOCAL_LOG = 'amb_v1_voiceLog';
  function D() { return AMB.Dash; }

  /* ---------------- تطبيع النص ---------------- */

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; })
      .replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 1776; })
      .replace(/(\d)[,٬](?=\d{3})/g, '$1')
      .replace(/[.,،؛;!?؟"'()\[\]\-_\/\\«»]+/g, ' ')
      .replace(/(\d)\s*:\s*(\d)/g, '$1:$2')
      .replace(/(\d)(?=[^\d\s:])/g, '$1 ').replace(/([^\d\s:])(?=\d)/g, '$1 ')
      .replace(/\s+/g, ' ').trim();
  }
  /* «بالمرسيدس» ← «مرسيدس»، «الطيران» ← «طيران» */
  function stem(t) {
    if (t.length > 4 && /^(و|ب|ل|ف|ك)ال/.test(t)) return t.slice(3);
    if (t.length > 4 && /^لل/.test(t)) return t.slice(2);
    if (t.length > 3 && /^ال/.test(t)) return t.slice(2);
    return t;
  }
  function lev(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length, prev = [], cur, i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  /* تشابه كلمتين: مطابقة = 1، غلطة حرف = 0.8، غلطتين في كلمة طويلة = 0.65 */
  function sim(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var L = Math.max(a.length, b.length);
    if (Math.min(a.length, b.length) < 3) return 0;
    var d = lev(a, b);
    if (L >= 4 && d <= 1) return 0.8;
    if (L >= 7 && d <= 2) return 0.65;
    return 0;
  }

  /* ---------------- الأرقام بالكلام ---------------- */

  var UNITS = { 'واحد': 1, 'واحده': 1, 'اتنين': 2, 'اثنين': 2, 'اتنان': 2, 'تلاته': 3, 'ثلاثه': 3, 'تلات': 3, 'ثلاث': 3,
    'اربعه': 4, 'اربع': 4, 'خمسه': 5, 'خمس': 5, 'سته': 6, 'ست': 6, 'سبعه': 7, 'سبع': 7, 'تمانيه': 8, 'ثمانيه': 8, 'تمنيه': 8, 'تمن': 8,
    'تسعه': 9, 'تسع': 9, 'عشره': 10, 'عشر': 10, 'حداشر': 11, 'احداشر': 11, 'اتناشر': 12, 'اثناشر': 12, 'اطناشر': 12,
    'تلتاشر': 13, 'اربعتاشر': 14, 'خمستاشر': 15, 'ستاشر': 16, 'سبعتاشر': 17, 'تمنتاشر': 18, 'تسعتاشر': 19,
    'عشرين': 20, 'تلاتين': 30, 'ثلاثين': 30, 'اربعين': 40, 'خمسين': 50, 'ستين': 60, 'سبعين': 70, 'تمانين': 80, 'ثمانين': 80, 'تسعين': 90 };
  var HUNDREDS = { 'ميه': 100, 'مايه': 100, 'مائه': 100, 'مئه': 100, 'ميت': 100, 'ميتين': 200, 'مئتين': 200, 'مايتين': 200,
    'تلتميه': 300, 'تلاتميه': 300, 'ثلاثمائه': 300, 'ثلثمائه': 300, 'ربعميه': 400, 'اربعميه': 400, 'اربعمائه': 400,
    'خمسميه': 500, 'خمسمائه': 500, 'ستميه': 600, 'ستمائه': 600, 'سبعميه': 700, 'سبعمائه': 700,
    'تمنميه': 800, 'تمانميه': 800, 'ثمانمائه': 800, 'تسعميه': 900, 'تسعمائه': 900 };
  var THOUSAND = { 'الف': 1000, 'الاف': 1000, 'تلاف': 1000, 'الفين': 2000, 'الفان': 2000 };

  function wordVal(t) {
    if (/^\d+$/.test(t)) return { v: Number(t), k: 'd' };
    if (UNITS[t] != null) return { v: UNITS[t], k: 'u' };
    if (HUNDREDS[t] != null) return { v: HUNDREDS[t], k: 'h' };
    if (THOUSAND[t] != null) return { v: THOUSAND[t], k: 't', w: t };
    if (t === 'نص') return { v: 'half', k: 'x' };
    if (t === 'ربع') return { v: 'quarter', k: 'x' };
    return null;
  }
  /* بيقرا رقم من الكلمات ابتداءً من i: «الف وخمسميه» = 1500، «الفين ونص» = 2500، «1500» = 1500 */
  function readNumber(raw, i) {
    var total = 0, chunk = 0, used = 0, any = false, prevK = null, p = i;
    function isMul(w) { return w.k === 't' && (w.w === 'الاف' || w.w === 'تلاف' || w.w === 'الف'); }
    while (p < raw.length) {
      var t = raw[p], joined = false, extra = 0;
      if (any && t === 'و') {
        if (p + 1 < raw.length && wordVal(raw[p + 1])) { t = raw[p + 1]; joined = true; extra = 1; } else break;
      } else if (any && t.length > 1 && t[0] === 'و' && !wordVal(t) && wordVal(t.slice(1))) { t = t.slice(1); joined = true; }
      var w = wordVal(t);
      if (!w) break;
      /* رقمين ورا بعض من غير «و» مش رقم واحد — إلا «تلات تلاف» و«3 الاف» */
      if (any && !joined && !(isMul(w) && chunk)) break;
      if (w.k === 'x') {
        var base = prevK === 't' ? 1000 : prevK === 'h' ? 100 : 0;
        if (!any || !base) break;
        total += w.v === 'half' ? base / 2 : base / 4;
        used += 1 + extra; p += 1 + extra;
        break;
      }
      if (w.k === 't') {
        if (isMul(w) && chunk) { total += chunk * 1000; chunk = 0; }
        else total += w.v;
      } else if (w.k === 'd') {
        if (any && !joined) break;
        chunk += w.v;
      } else chunk += w.v;
      any = true; used += 1 + extra; p += 1 + extra; prevK = w.k;
    }
    if (!any) return null;
    return { value: total + chunk, len: used };
  }

  /* ---------------- القواميس ---------------- */

  var W = {
    collect: ['تحصيل', 'حصل', 'حصلت', 'اتحصل', 'اتحصلت', 'حصلنا', 'حصلي', 'استلمت', 'استلام', 'استلمنا', 'قبضت', 'قبض'],
    add: ['اضافه', 'اضف', 'ضيف', 'سجل', 'جديده', 'جديد', 'مهمه', 'ماتش', 'مباراه', 'ماتشات', 'مباريات', 'مهام'],
    filler: ['في', 'فى', 'من', 'علي', 'عند', 'مع', 'و', 'هي', 'هو', 'ده', 'دي', 'يا', 'بتاع', 'بتاعه', 'بتاعت', 'لو', 'سمحت', 'عايز', 'عاوز',
      'هتبقي', 'هيبقي', 'بقيمه', 'قيمه', 'كل', 'نادي', 'ملعب', 'كوره', 'لعبه', 'السواق', 'سواق', 'سائق', 'سايق', 'ممرض', 'ممرضه', 'مسعف',
      'عم', 'وعم', 'استاذ', 'واستاذ', 'الاستاذ', 'الدكتور', 'ودكتور', 'د', 'كابتن', 'الكابتن', 'مستر', 'الحاج', 'حاج', 'مدام', 'ا', 'مسعفه', 'دكتور', 'طبيب', 'الطاقم', 'طاقم', 'سياره', 'عربيه', 'الاسعاف', 'اسعاف', 'بالعربيه', 'بالسياره', 'وقت', 'موعد', 'يوم'],
    fee: ['تكلفه', 'تكلفتها', 'مبلغ', 'بمبلغ', 'سعر', 'سعرها', 'فلوس', 'فلوسها', 'حساب', 'حسابها', 'قيمه', 'بقيمه', 'المبلغ', 'التكلفه', 'السعر'],
    cur: ['ج', 'جنيه', 'جنيها', 'جنيهات', 'جنية', 'جم', 'pound', 'le'],
    am: ['الصبح', 'صباحا', 'صباح', 'ص', 'الفجر'],
    pm: ['الضهر', 'الظهر', 'ضهرا', 'ظهرا', 'العصر', 'عصرا', 'المغرب', 'بالليل', 'الليل', 'ليلا', 'مساء', 'مساءا', 'بليل', 'م', 'العشا'],
    staffStop: ['استاذ', 'استاذه', 'عم', 'د', 'دكتور', 'دكتوره', 'كابتن', 'ك', 'مستر', 'حاج', 'الحاج', 'ست', 'مدام', 'ا'],
    venueStop: ['نادي', 'ملعب', 'club', 'clup', 'the'],
    vehStop: ['new', 'جديد', 'جديده', 'عربيه', 'سياره', 'اسعاف']
  };
  function inW(list, t) { return list.indexOf(t) > -1; }

  var SPORT_W = [
    { key: 'football', w: ['قدم', 'فوتبول', 'فوتبال', 'football'] },
    { key: 'basketball', w: ['سله', 'باسكت', 'باسكت بول', 'basketball', 'باسكتبول'] },
    { key: 'handball', w: ['هاند', 'هاندبول', 'handball'] },
    { key: 'volleyball', w: ['طائره', 'طايره', 'فولي', 'فوليبول', 'volleyball', 'فولى'] }
  ];
  var METHOD_W = [
    { m: 'كاش', w: ['كاش', 'نقدي', 'نقدا', 'كاشه', 'cash'] },
    { m: 'تحويل بنكي', w: ['تحويل', 'بنك', 'بنكي', 'حوالة', 'حواله'] },
    { m: 'انستاباي / محفظة', w: ['انستاباي', 'انستا', 'انستاپاي', 'باي', 'محفظه', 'فودافون', 'اتصالات', 'اورنج', 'instapay', 'wallet'] },
    { m: 'شيك', w: ['شيك', 'شيكات'] }
  ];
  var DAYS = { 'سبت': 6, 'حد': 0, 'احد': 0, 'اتنين': 1, 'اثنين': 1, 'تلات': 2, 'ثلاثاء': 2, 'تلاتاء': 2, 'تلات': 2,
    'اربع': 3, 'اربعاء': 3, 'اربعا': 3, 'خميس': 4, 'جمعه': 5 };
  var MONTHS = { 'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'اغسطس': 8,
    'سبتمبر': 9, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };

  function iso(d) { return AMB.toISODay(d); }
  function addDays(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); }

  /* ---------------- مطابقة الأسماء ---------------- */

  function entities() {
    var out = [];
    function add(type, rec, name, stop) {
      var keys = norm(name).split(' ').map(stem).filter(function (k) { return k && !inW(stop, k) && !/^\d+$/.test(k); });
      if (keys.length) out.push({ type: type, id: rec._id, name: name, keys: keys, rec: rec });
    }
    S.all('venues').forEach(function (v) { add('venue', v, v.name || '', W.venueStop); });
    S.all('staff').forEach(function (s) { add('staff', s, s.name || '', W.staffStop); });
    S.all('vehicles').forEach(function (v) {
      add('vehicle', v, v.name || '', W.vehStop);
      if (/gmc/i.test(v.name || '')) add('vehicle', v, 'جمس جي ام سي', W.vehStop);
    });
    /* الكلمة «مميزة» لو مش موجودة غير في اسم واحد من نفس النوع */
    var cnt = {};
    out.forEach(function (e) {
      var seen = {};
      e.keys.forEach(function (k) { if (seen[k]) return; seen[k] = 1; var c = e.type + '|' + k; cnt[c] = (cnt[c] || 0) + 1; });
    });
    out.forEach(function (e) { e.uniq = e.keys.map(function (k) { return cnt[e.type + '|' + k] === 1; }); });
    return out;
  }

  /* كل اسم بيتدوّر عليه في الكلام؛ الأطول والأدق بياخد الكلمات الأول، والباقي ما يعيدش استخدامها */
  function matchEntities(toks, used) {
    var ents = entities();
    var res = { venue: null, staff: [], vehicle: null, used: {} };
    function blocked(i) { return used[i] || res.used[i]; }
    function build() {
      var cands = [];
      ents.forEach(function (e) {
        if (e.type === 'venue' && res.venue) return;
        if (e.type === 'vehicle' && res.vehicle) return;
        if (e.type === 'staff' && res.staff.some(function (s) { return s.id === e.id; })) return;
        var hits = [], score = 0, taken = {};
        e.keys.forEach(function (k, ki) {
          var best = 0, bp = null;
          for (var i = 0; i < toks.length; i++) {
            if (blocked(i) || taken[i]) continue;
            var t = toks[i];
            var s = Math.max(sim(t, k), t.length > 3 && t[0] === 'و' ? sim(t.slice(1), k) * 0.95 : 0);
            var pos = [i];
            if (i + 1 < toks.length && !blocked(i + 1) && !taken[i + 1]) {
              var j = sim(t + toks[i + 1], k);
              if (j > s) { s = j; pos = [i, i + 1]; }
            }
            if (s > best) { best = s; bp = pos; }
          }
          if (best > 0) { hits.push({ ki: ki, pos: bp, s: best }); score += best; bp.forEach(function (p) { taken[p] = 1; }); }
        });
        if (!hits.length) return;
        var full = hits.length === e.keys.length;
        /* اسم اتقال نصّه بس بكلمة مش مميزة (زي «احمد» لوحدها) — مش كفاية */
        var uniq = hits.some(function (h) { return e.uniq[h.ki] && e.keys[h.ki].length >= 3; });
        if (!(full || hits.length >= 2 || uniq)) return;
        var pos = [];
        hits.forEach(function (h) { pos = pos.concat(h.pos); });
        cands.push({ e: e, n: hits.length, full: full, score: score + (full ? 0.5 : 0), pos: pos });
      });
      cands.sort(function (a, b) { return b.n - a.n || (b.full - a.full) || b.score - a.score; });
      return cands[0] || null;
    }
    /* واحد واحد: الأطول والأدق بياخد كلماته الأول، والباقي بيتدوّر عليه في اللي فاضل */
    for (var guard = 0; guard < 40; guard++) {
      var c = build();
      if (!c) break;
      if (c.e.type === 'venue') res.venue = c.e;
      else if (c.e.type === 'vehicle') res.vehicle = c.e;
      else res.staff.push(c.e);
      c.pos.forEach(function (p) { res.used[p] = 1; });
    }
    return res;
  }

  /* ---------------- فهم الجملة ---------------- */

  function parse(text) {
    var raw = norm(text).split(' ').filter(Boolean);
    var toks = raw.map(stem);
    var used = {};
    var out = { text: text, intent: 'add', date: '', time: '', fee: null, sport: '', method: '', all: false, notes: [] };
    function mark(i, n) { for (var k = 0; k < (n || 1); k++) used[i + k] = 1; }
    function has(list) { for (var i = 0; i < toks.length; i++) if (inW(list, toks[i]) || inW(list, raw[i])) return i; return -1; }

    /* النية */
    var ci = has(W.collect);
    if (ci > -1) { out.intent = 'collect'; }
    raw.forEach(function (t, i) {
      if (inW(W.collect, toks[i]) || inW(W.collect, t)) mark(i);
      if (t === 'كل') out.all = true;
    });

    /* التاريخ */
    var future = out.intent === 'add';
    for (var i = 0; i < raw.length; i++) {
      var t = raw[i], st = toks[i];
      if (/^(النهارده|انهارده|نهارده|النهاردا|اليوم|النهارد)$/.test(t)) { out.date = addDays(0); mark(i); }
      else if (t === 'بعد' && /^(بكره|بكرا|بكرة)$/.test(raw[i + 1] || '')) { out.date = addDays(2); mark(i, 2); i++; }
      else if (/^(بكره|بكرا|غدا|الغد|بكرة)$/.test(t)) { out.date = addDays(1); mark(i); }
      else if (t === 'اول' && /^(امبارح|امس)$/.test(raw[i + 1] || '')) { out.date = addDays(-2); mark(i, 2); i++; }
      else if (/^(امبارح|امس|مبارح)$/.test(t)) { out.date = addDays(-1); mark(i); }
      else if ((t === 'يوم' || /^ال/.test(t)) && DAYS[t === 'يوم' ? stem(raw[i + 1] || '') : st] != null &&
               !(t === 'يوم' && /^\d/.test(raw[i + 1] || ''))) {
        var wd = DAYS[t === 'يوم' ? stem(raw[i + 1] || '') : st];
        var now = new Date(); now.setHours(12, 0, 0, 0);
        var diff = (wd - now.getDay() + 7) % 7;
        if (!future) diff = diff ? diff - 7 : 0;
        out.date = addDays(diff);
        if (t === 'يوم') { mark(i, 2); i++; } else mark(i);
      }
      else if (/^\d{1,2}$/.test(t) && (raw[i - 1] === 'يوم' || MONTHS[stem(raw[i + 1] || '')])) {
        var day = Number(t), mo = MONTHS[stem(raw[i + 1] || '')] || 0;
        var n0 = new Date(), y = n0.getFullYear();
        var m0 = mo || (n0.getMonth() + 1);
        if (!mo) {
          if (future && day < n0.getDate()) m0++;
          if (!future && day > n0.getDate()) m0--;
        } else if (!future && mo > n0.getMonth() + 1) y--;
        if (m0 > 12) { m0 = 1; y++; } if (m0 < 1) { m0 = 12; y--; }
        if (day >= 1 && day <= 31) out.date = y + '-' + ('0' + m0).slice(-2) + '-' + ('0' + day).slice(-2);
        if (raw[i - 1] === 'يوم') mark(i - 1);
        mark(i, mo ? 2 : 1);
      }
    }

    /* الوقت: «الساعه 4»، «الساعه اربعه ونص العصر»، «4:30» */
    for (i = 0; i < raw.length; i++) {
      var hh = null, mm = 0, len = 0;
      if (toks[i] === 'ساعه') {
        var tt = raw[i + 1] || '';
        var m1 = tt.match(/^(\d{1,2}):(\d{2})$/);
        if (m1) { hh = +m1[1]; mm = +m1[2]; len = 2; }
        else {
          var n = readNumber(raw, i + 1);
          if (n && n.value >= 1 && n.value <= 24 && Math.floor(n.value) === n.value) { hh = n.value; len = 1 + n.len; }
        }
      } else if (/^\d{1,2}:\d{2}$/.test(raw[i])) {
        var m2 = raw[i].split(':'); hh = +m2[0]; mm = +m2[1]; len = 1;
      }
      if (hh == null) continue;
      var j = i + len;
      var nx = raw[j] || '';
      if (/^(ونص|نص)$/.test(nx) || (nx === 'و' && raw[j + 1] === 'نص')) { mm = 30; j += nx === 'و' ? 2 : 1; }
      else if (/^(وربع|ربع)$/.test(nx) || (nx === 'و' && raw[j + 1] === 'ربع')) { mm = 15; j += nx === 'و' ? 2 : 1; }
      else if (/^(وتلت|وثلث)$/.test(nx)) { mm = 20; j++; }
      else if (nx === 'الا' && /^(ربع|تلت|ثلث)$/.test(raw[j + 1] || '')) { hh -= 1; mm = raw[j + 1] === 'ربع' ? 45 : 40; j += 2; }
      var pd = raw[j] || '';
      var am = inW(W.am, pd), pm = inW(W.pm, pd);
      if (am || pm) j++;
      if (pm && hh < 12) hh += 12;
      else if (!am && hh >= 1 && hh <= 11) hh += 12;   /* المباريات بعد الضهر في الغالب */
      if (am && hh === 12) hh = 0;
      if (hh === 24) hh = 0;
      out.time = ('0' + hh).slice(-2) + ':' + ('0' + mm).slice(-2);
      mark(i, j - i);
      break;
    }

    /* المبلغ: بعد «تكلفه/مبلغ/سعر» أو قبل «جنيه» */
    function feeAt(p) {
      for (var k = p; k < Math.min(raw.length, p + 4); k++) {
        if (used[k]) continue;
        var n = readNumber(raw, k);
        if (n && n.value > 0) { mark(k, n.len); if (inW(W.cur, raw[k + n.len] || '')) mark(k + n.len); return n.value; }
        if (!inW(W.filler, raw[k]) && !inW(W.fee, raw[k]) && !inW(W.add, toks[k]) && raw[k] !== 'ب' && raw[k] !== 'المباراه' && raw[k] !== 'الماتش') break;
      }
      return null;
    }
    for (i = 0; i < raw.length && out.fee == null; i++) {
      if (inW(W.fee, raw[i]) || inW(W.fee, toks[i])) { mark(i); out.fee = feeAt(i + 1); }
    }
    for (i = 0; i < raw.length && out.fee == null; i++) {
      if (used[i]) continue;
      var nn = readNumber(raw, i);
      if (nn && inW(W.cur, raw[i + nn.len] || '')) { out.fee = nn.value; mark(i, nn.len + 1); }
    }
    if (out.fee == null) {
      /* آخر حل: أكبر رقم في الجملة من 100 وطالع */
      var big = null, bi = -1;
      for (i = 0; i < raw.length; i++) {
        if (used[i]) continue;
        var nb = readNumber(raw, i);
        if (nb && nb.value >= 100 && (!big || nb.value > big.value)) { big = nb; bi = i; }
      }
      if (big) { out.fee = big.value; mark(bi, big.len); }
    }
    raw.forEach(function (t, i) { if (inW(W.cur, t)) mark(i); });

    /* اللعبة */
    for (i = 0; i < raw.length; i++) {
      var s = toks[i];
      if ((s === 'يد' || raw[i] === 'اليد') && /^(كوره|كرة|كره)$/.test(stem(raw[i - 1] || ''))) { out.sport = 'handball'; mark(i); continue; }
      SPORT_W.forEach(function (x) { if (!out.sport && (inW(x.w, s) || inW(x.w, raw[i]))) { out.sport = x.key; mark(i); } });
    }
    raw.forEach(function (t, i) { if (/^(كوره|كره|الكوره)$/.test(t)) mark(i); });

    /* طريقة الدفع (للتحصيل) */
    for (i = 0; i < raw.length; i++) {
      METHOD_W.forEach(function (x) { if (inW(x.w, raw[i]) || inW(x.w, toks[i])) { if (!out.method) out.method = x.m; mark(i); } });
    }

    /* الكلمات العامة ما تدخلش في مطابقة الأسماء */
    raw.forEach(function (t, i) {
      if (inW(W.filler, t) || inW(W.filler, toks[i]) || inW(W.add, toks[i]) || inW(W.add, t) || /^\d/.test(t) || t.length < 2) mark(i);
    });

    var ents = matchEntities(toks, used);
    out.venue = ents.venue; out.vehicle = ents.vehicle; out.staff = ents.staff;
    Object.keys(ents.used).forEach(function (k) { used[k] = 1; });
    out.unknown = raw.filter(function (t, i) { return !used[i]; });
    return out;
  }

  /* ---------------- سجل الأوامر ---------------- */

  function ws() { return AMB.Sync && AMB.Sync.useWS && global.AMB_WS ? global.AMB_WS : null; }
  function logCmd(p, action, result, refId) {
    var u = AMB.Login && AMB.Login.current && AMB.Login.current();
    var now = Date.now();
    var rec = { _id: AMB.uid('vc'), _ts: now, at: now, user: u ? u.user : (global.AMB_USER || ''), text: p.text,
      action: action, result: result || '', refId: refId || '' };
    try {
      var L = JSON.parse(localStorage.getItem(LOCAL_LOG) || '[]');
      L.unshift(rec); localStorage.setItem(LOCAL_LOG, JSON.stringify(L.slice(0, 60)));
    } catch (e) { }
    var w = ws();
    if (w) w.put(LOG_COL, rec);
    return rec;
  }
  function updateLog(rec, fields) {
    Object.assign(rec, fields, { _ts: Date.now() });
    try {
      var L = JSON.parse(localStorage.getItem(LOCAL_LOG) || '[]');
      L.forEach(function (r) { if (r._id === rec._id) Object.assign(r, fields); });
      localStorage.setItem(LOCAL_LOG, JSON.stringify(L));
    } catch (e) { }
    var w = ws();
    if (w) w.patch(LOG_COL, rec._id, Object.assign({}, fields, { _ts: rec._ts }));
  }

  /* ---------------- التنفيذ ---------------- */

  function summary(p) {
    var sd = p.sport && D().sportDef(p.sport);
    var parts = [];
    if (p.venue) parts.push('🏟 ' + p.venue.name);
    if (p.date) parts.push('📅 ' + AMB.fmtDayShort(p.date));
    if (p.time) parts.push('🕒 ' + AMB.fmtTime(p.time));
    if (sd) parts.push(sd.icon + ' ' + sd.label);
    if (p.vehicle) parts.push('🚑 ' + p.vehicle.name);
    if (p.staff && p.staff.length) parts.push('👥 ' + p.staff.map(function (s) { return s.name; }).join('، '));
    if (p.fee != null) parts.push('💰 ' + AMB.money(p.fee));
    if (p.method) parts.push('💳 ' + p.method);
    return parts;
  }

  /* اللعبة لو ما اتقالتش: لو كل مباريات الملعب ده من لعبة واحدة، ناخدها */
  function guessSport(venueId) {
    var c = {}, n = 0;
    S.all('assignments').forEach(function (a) { if (a.venueId === venueId && a.sport) { c[a.sport] = (c[a.sport] || 0) + 1; n++; } });
    var k = Object.keys(c);
    if (k.length === 1 && n >= 2) return k[0];
    return '';
  }

  function runAdd(p) {
    var rec = logCmd(p, 'add', 'اتفتح النموذج');
    var preset = {
      date: p.date || AMB.today(), time: p.time, venueId: p.venue ? p.venue.id : '',
      sport: p.sport || (p.venue ? guessSport(p.venue.id) : ''),
      vehicleId: p.vehicle ? p.vehicle.id : '', crew: (p.staff || []).map(function (s) { return s.id; }),
      voice: p.text, autoSave: true,
      onSaved: function (r) { updateLog(rec, { result: 'اتضافت المهمة', refId: r._id }); }
    };
    if (p.fee != null) preset.fee = p.fee;
    D().editAssignment(null, preset.date, preset);
  }

  function runCollect(p) {
    var Dd = D();
    if (Dd.Owner.locked()) {
      Dd.Owner.unlock().then(function (ok) { if (ok) runCollect(p); });
      return;
    }
    var t = AMB.today();
    var list = Dd.billable(S.all('assignments')).filter(function (j) {
      return !j._del && j.date <= t && Dd.dueAmount(j) > 0;
    });
    if (p.venue) list = list.filter(function (j) { return j.venueId === p.venue.id; });
    if (p.date) list = list.filter(function (j) { return j.date === p.date; });
    if (p.sport) list = list.filter(function (j) { return j.sport === p.sport; });
    if (p.time) {
      var near = list.filter(function (j) { return j.time && Math.abs(toMin(j.time) - toMin(p.time)) <= 60; });
      if (near.length) list = near;
    }
    list.sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
    var method = p.method || 'كاش';
    var rec = logCmd(p, 'collect', list.length ? 'اتعرض للتأكيد' : 'مالقيتش مباراة');

    if (!p.venue && !p.date) {
      AMB.toast('قول اسم النادي أو اليوم عشان أعرف أنهي مباراة', 'warn', 5000);
      updateLog(rec, { result: 'ناقص اسم النادي' });
      return;
    }
    if (!list.length) {
      UI.alert ? UI.alert('مالقيتش مباراة لسه عليها فلوس' + (p.venue ? ' في ' + p.venue.name : '') + (p.date ? ' يوم ' + AMB.fmtDayShort(p.date) : '') + '.')
               : AMB.toast('مالقيتش مباراة عليها فلوس بالبيانات دي', 'warn', 5000);
      return;
    }
    /* مبلغ جزئي اتقال */
    if (list.length === 1 && p.fee != null && p.fee > 0 && p.fee < Dd.dueAmount(list[0])) {
      var j0 = list[0];
      UI.confirm('تحصيل جزئي ' + AMB.money(p.fee) + ' من ' + M.venueName(j0.venueId) + '؟', {
        title: '🎤 تحصيل', yes: 'نعم، اتحصّلوا',
        detail: (Dd.sportDef(j0.sport) ? Dd.sportDef(j0.sport).icon + ' ' : '') + AMB.fmtDayShort(j0.date) + ' ' + AMB.fmtTime(j0.time) +
          ' — الباقي بعدها ' + AMB.money(Dd.dueAmount(j0) - p.fee) + ' · ' + method
      }).then(function (ok) {
        if (!ok) return;
        var r = S.byId('assignments', j0._id);
        var ok2 = S.put('assignments', Object.assign({}, r, {
          payStatus: Dd.PAY.IN, payAmount: Dd.paidAmount(r) + p.fee, payMethod: method, payDate: AMB.today(), payDue: ''
        }));
        if (ok2) { AMB.toast('✓ اتسجّل ' + AMB.money(p.fee), 'ok'); updateLog(rec, { result: 'اتحصّل جزئي ' + p.fee, refId: j0._id }); }
      });
      return;
    }
    if (list.length === 1 || p.all) {
      Dd.collectNow(list, method);
      watchCollected(list, rec);
      return;
    }
    pickMatches(list, method, rec);
  }
  function toMin(t) { var a = String(t).split(':'); return (+a[0]) * 60 + (+a[1] || 0); }

  /* بعد ما التأكيد يتقفل نشوف اتحصّلت ولا لأ ونكتبها في السجل */
  function watchCollected(list, rec) {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      var done = list.filter(function (j) { var r = S.byId('assignments', j._id); return r && D().dueAmount(r) === 0; });
      if (done.length || tries > 120 || !document.querySelector('.modal-bg')) {
        clearInterval(iv);
        if (done.length) updateLog(rec, { result: 'اتحصّل ' + done.length + ' مباراة', refId: done.map(function (j) { return j._id; }).join(',') });
        else updateLog(rec, { result: 'اتلغى' });
      }
    }, 500);
  }

  /* أكتر من مباراة بتطابق — اختار */
  function pickMatches(list, method, rec) {
    var Dd = D();
    var h = '<p class="small muted" style="margin-top:0">لقيت ' + list.length + ' مباريات عليها فلوس — اختار اللي اتحصّلت:</p><div class="vc-pick">' +
      list.map(function (j) {
        var sd = Dd.sportDef(j.sport);
        return '<label class="vc-row"><input type="checkbox" value="' + j._id + '">' +
          '<span class="vc-ic">' + (sd ? sd.icon : '▫') + '</span>' +
          '<span class="grow"><strong>' + esc(M.venueName(j.venueId)) + '</strong> ' + (sd ? '<span class="muted small">' + esc(sd.label) + '</span>' : '') +
          '<div class="small muted">' + esc(AMB.fmtDayShort(j.date)) + ' — ' + esc(AMB.fmtTime(j.time)) + '</div></span>' +
          '<strong class="num">' + esc(AMB.money(Dd.dueAmount(j))) + '</strong></label>';
      }).join('') + '</div>';
    var m = UI.modal({ title: '🎤 تحصيل — ' + method, body: h, buttons: [
      { text: '✓ حصّل المختار', cls: 'pri', keepOpen: true, onClick: function (api) {
        var ids = Array.prototype.map.call(api.body.querySelectorAll('input:checked'), function (i) { return i.value; });
        if (!ids.length) { AMB.toast('اختار مباراة الأول', 'warn'); return false; }
        api.close();
        var sel = list.filter(function (j) { return ids.indexOf(j._id) > -1; });
        Dd.collectNow(sel, method);
        watchCollected(sel, rec);
      } },
      { spacer: true }, { text: 'إلغاء', onClick: function () { updateLog(rec, { result: 'اتلغى' }); } }
    ] });
    return m;
  }

  function execute(text) {
    text = String(text || '').trim();
    if (!text) return;
    var p = parse(text);
    if (p.intent === 'collect') runCollect(p); else runAdd(p);
  }

  /* ---------------- نافذة الأمر الصوتي ---------------- */

  var SR = global.SpeechRecognition || global.webkitSpeechRecognition;

  function open(prefill) {
    var u = AMB.Login && AMB.Login.current && AMB.Login.current();
    if (AMB.Login && AMB.Login.current && !u) return;
    var rec = null, listening = false, finalTxt = '', closed = false;
    var body =
      '<div class="vc-box">' +
        (SR ? '<button type="button" class="vc-mic" id="vcMic" aria-label="ابدأ الكلام">🎤</button>' +
              '<div class="vc-state small muted" id="vcState">دوس على المايك واتكلم</div>'
            : '<div class="note warn small">المتصفح ده مش بيدعم الكلام المباشر — اكتب الأمر، أو دوس على علامة المايك في كيبورد الموبايل واتكلم.</div>') +
        '<textarea id="vcTxt" rows="3" placeholder="مثلاً: مهمة جديدة نادي سانتوس الساعة 4 سواق عم عزت ممرض هدى كورة قدم بالمرسيدس التكلفة 1500 جنيه">' + esc(prefill || '') + '</textarea>' +
        '<div id="vcSee" class="vc-see"></div>' +
      '</div>' +
      '<details class="small vc-help"><summary>أمثلة</summary><ul>' +
        '<li>مهمة جديدة نادي سانتوس الساعة 4 سواق عم عزت ممرض هدى كورة قدم بالمرسيدس التكلفة 1500 جنيه</li>' +
        '<li>ماتش بكره الطيران الساعة 7 ونص بالليل كورة سلة بالايفكو ماجد عاشور وسيد هريدي 1200 جنيه</li>' +
        '<li>تحصيل مباراة سانتوس امبارح كاش</li>' +
        '<li>حصّل كل مباريات الطيران انستاباي</li>' +
        '<li>تحصيل الزمالك يوم 5 ديسمبر 500 جنيه (تحصيل جزئي)</li>' +
      '</ul></details>';
    var m = UI.modal({ title: '🎤 أمر صوتي', body: body, buttons: [
      { text: '▶ نفّذ', cls: 'pri', keepOpen: true, onClick: function (api) {
        var t = api.body.querySelector('#vcTxt').value.trim();
        if (!t) { AMB.toast('قول أو اكتب الأمر الأول', 'warn'); return false; }
        stop(); api.close();
        setTimeout(function () { execute(t); }, 150);
      } },
      { text: '📜 سجل الأوامر', keepOpen: true, onClick: function () { logSheet(); return false; } },
      { spacer: true }, { text: 'إغلاق', onClick: function () { stop(); } }
    ], onClose: function () { closed = true; stop(); } });
    var txt = m.body.querySelector('#vcTxt'), see = m.body.querySelector('#vcSee');
    function preview() {
      var t = txt.value.trim();
      if (!t) { see.innerHTML = ''; return; }
      var p = parse(t);
      var parts = summary(p);
      see.innerHTML = '<div class="small"><strong>' + (p.intent === 'collect' ? '₤ تحصيل' : '➕ مهمة جديدة') + ':</strong> ' +
        (parts.length ? parts.map(esc).join(' · ') : '<span class="muted">لسه مافهمتش حاجة</span>') + '</div>' +
        (p.unknown.length ? '<div class="small muted">كلام ماعرفتوش: ' + esc(p.unknown.join(' ')) + '</div>' : '');
    }
    txt.addEventListener('input', function () { cancelAuto(); preview(); });
    txt.addEventListener('focus', cancelAuto);
    preview();

    /* بعد ما الكلام يخلص بينفّذ لوحده بعد 3 ثواني — أي لمسة للخانة بتلغي العد */
    var autoT = null, autoN = 0;
    function cancelAuto() {
      if (!autoT) return;
      clearInterval(autoT); autoT = null;
      if (state) state.textContent = 'عدّل الكلام براحتك وبعدين «▶ نفّذ»';
    }
    function startAuto() {
      if (!txt.value.trim()) return;
      autoN = 3;
      state.textContent = '⏱ هنفّذ خلال ' + autoN + '... (المس الخانة لو عايز تعدّل)';
      autoT = setInterval(function () {
        autoN--;
        if (!document.body.contains(txt)) { clearInterval(autoT); autoT = null; return; }
        if (autoN > 0) { state.textContent = '⏱ هنفّذ خلال ' + autoN + '... (المس الخانة لو عايز تعدّل)'; return; }
        clearInterval(autoT); autoT = null;
        var t = txt.value.trim();
        m.close();
        setTimeout(function () { execute(t); }, 150);
      }, 1000);
    }

    var mic = m.body.querySelector('#vcMic'), state = m.body.querySelector('#vcState');
    var android = /android/i.test(navigator.userAgent);
    /* بيفضل يسمع لحد ما إنت تخلص: المتصفح بيقفل التسجيل بعد أي وقفة صغيرة، فبنرجّع نفتحه
       لوحدنا ونكمّل على نفس الكلام. بيقف بس لما تدوس المايك، أو تسكت 5 ثواني كاملين. */
    var SILENCE = 5000;
    var want = false, lastHeard = 0, silenceT = null;
    function setOn(on) { if (mic) mic.classList.toggle('on', on); }
    function stopListening(thenAuto) {
      want = false;
      if (silenceT) { clearInterval(silenceT); silenceT = null; }
      if (rec) { try { rec.stop(); } catch (e) { } }
      listening = false; setOn(false);
      if (thenAuto && !closed) {
        if (txt.value.trim()) startAuto(); else state.textContent = 'دوس على المايك واتكلم';
      }
    }
    function stop() { cancelAuto(); stopListening(false); }
    function session() {
      var r = new SR();
      rec = r;
      r.lang = 'ar-EG'; r.interimResults = true; r.maxAlternatives = 1;
      r.continuous = !android;   /* أندرويد بيكرر الكلام في الوضع المستمر — بنفتح جلسة جديدة بعد كل جملة */
      var base = txt.value.trim() ? txt.value.trim() + ' ' : '';
      r.onresult = function (e) {
        var fin = '', inter = '';
        for (var i = 0; i < e.results.length; i++) {
          if (e.results[i].isFinal) fin += e.results[i][0].transcript + ' ';
          else inter += e.results[i][0].transcript + ' ';
        }
        txt.value = (base + fin + inter).replace(/\s+/g, ' ').trim();
        lastHeard = Date.now();
        preview();
      };
      r.onerror = function (e) {
        if (e.error === 'no-speech' || e.error === 'aborted') return;   /* عادي — هنكمّل نسمع */
        want = false;
        state.textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? '⛔ لازم تسمح للمتصفح يستخدم المايك' :
          e.error === 'network' ? '⚠ التعرّف على الكلام محتاج إنترنت' : 'حصلت مشكلة في الصوت (' + e.error + ')';
      };
      r.onend = function () {
        if (rec !== r) return;
        listening = false;
        if (want && !closed) {
          try { session(); } catch (x) { stopListening(true); }
          return;
        }
        setOn(false);
      };
      r.start(); listening = true;
    }
    if (mic) mic.onclick = function () {
      if (want) { stopListening(true); return; }
      cancelAuto();
      want = true; lastHeard = Date.now(); setOn(true);
      state.textContent = '🔴 بسمعك... خد راحتك، ولما تخلص دوس على المايك';
      try { session(); } catch (e) { want = false; setOn(false); state.textContent = 'المايك مش شغال: ' + e.message; return; }
      silenceT = setInterval(function () {
        if (!want) return;
        var quiet = Date.now() - lastHeard;
        if (txt.value.trim() && quiet > SILENCE) stopListening(true);
        else if (!txt.value.trim() && quiet > 15000) { stopListening(false); state.textContent = 'ماسمعتش حاجة — دوس على المايك واتكلم'; }
      }, 400);
    };
    if (mic && !prefill) mic.click();   /* لسه جوه دوسة الزرار — المتصفح بيسمح بالمايك */
    return m;
  }

  /* ---------------- سجل الأوامر ---------------- */

  function logSheet() {
    var m = UI.modal({ title: '📜 سجل الأوامر الصوتية', size: 'wide', body: '<div class="small muted">بيحمّل...</div>', buttons: [{ text: 'إغلاق' }] });
    function local() { try { return JSON.parse(localStorage.getItem(LOCAL_LOG) || '[]'); } catch (e) { return []; } }
    function draw(list) {
      list = list.sort(function (a, b) { return b.at - a.at; }).slice(0, 200);
      if (!list.length) { m.setBody('<div class="note">لسه مفيش أوامر صوتية.</div>'); return; }
      m.setBody('<div class="tbl-wrap"><table class="tbl"><thead><tr><th>إمتى</th><th>مين</th><th>الأمر</th><th>النتيجة</th><th class="no-print"></th></tr></thead><tbody>' +
        list.map(function (r) {
          var a = r.refId && r.action === 'add' ? S.byId('assignments', r.refId) : null;
          return '<tr><td class="nowrap small">' + esc(AMB.fmtStamp(r.at)) + '</td><td class="small">' + esc(r.user || '—') + '</td>' +
            '<td>' + (r.action === 'collect' ? '₤ ' : '➕ ') + esc(r.text) + '</td>' +
            '<td class="small">' + esc(r.result || '') + '</td>' +
            '<td class="acts no-print nowrap">' +
              (a && !a._del ? '<button class="btn sm" data-open="' + esc(r.refId) + '">فتح المهمة</button> ' : '') +
              '<button class="btn sm" data-again="' + esc(r._id) + '">↻ تاني</button></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="hint">«↻ تاني» بيفتح الأمر في الخانة تعدّله وتنفّذه من جديد.</div>');
      var byId = {}; list.forEach(function (r) { byId[r._id] = r; });
      m.body.querySelectorAll('[data-open]').forEach(function (b) {
        b.onclick = function () { m.close(); D().editAssignment(b.dataset.open); };
      });
      m.body.querySelectorAll('[data-again]').forEach(function (b) {
        b.onclick = function () {
          var r = byId[b.dataset.again]; m.close();
          document.querySelectorAll('.modal-bg').forEach(function (x) { if (x.querySelector('#vcTxt')) x.remove(); });
          open(r ? r.text : '');
        };
      });
    }
    var w = ws();
    if (!w || !w.fetchAll) { draw(local()); return; }
    w.fetchAll(LOG_COL).then(function (data) {
      if (data === null) { draw(local()); return; }
      var all = {};
      local().forEach(function (r) { all[r._id] = r; });
      Object.keys(data || {}).forEach(function (k) { if (data[k] && data[k].at) all[k] = data[k]; });
      draw(Object.keys(all).map(function (k) { return all[k]; }));
    });
  }

  /* ---------------- الزرار ---------------- */

  function mount() {
    if (document.getElementById('voiceFab')) return;
    var b = document.createElement('button');
    b.id = 'voiceFab'; b.type = 'button'; b.className = 'voice-fab no-print';
    b.title = 'أمر صوتي — إضافة مهمة أو تحصيل بالكلام';
    b.innerHTML = '🎤';
    b.onclick = function () { open(); };
    document.body.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();

  AMB.Voice = { open: open, parse: parse, execute: execute, logSheet: logSheet, _readNumber: readNumber };

})(window);
