/* ============================================================
   لوحة المدير — كل الشاشات
   ============================================================ */
(function () {
  'use strict';

  var S = AMB.Store, M = AMB.Model, Sync = AMB.Sync;
  var esc = AMB.esc, money = AMB.money, num = AMB.num;

  var CHECKS = [
    { k: 'depart_garage', t: 'خروج من الجراج', ic: '🚪', ref: 'garage', color: '#7b61ff' },
    { k: 'arrive_venue',  t: 'الوصول للملعب',  ic: '📍', ref: 'venue',  color: '#17864a' },
    { k: 'leave_venue',   t: 'مغادرة الملعب',  ic: '↩',  ref: 'venue',  color: '#a86300' },
    { k: 'return_garage', t: 'العودة للجراج',  ic: '🏁', ref: 'garage', color: '#566275' }
  ];
  function checkDef(k) { for (var i = 0; i < CHECKS.length; i++) if (CHECKS[i].k === k) return CHECKS[i]; return null; }

  var JOB_STATUS = ['مجدولة', 'جارية', 'منتهية', 'ملغاة'];

  /* نوع الرياضة/اللعبة — اختياري لكل مهمة، بيظهر كشعار (إيموجي) في الجدول والتقويم.
     قايمة ثابتة زي JOB_STATUS، مش مجموعة بيانات مستقلة — مفيش داعي لتعقيد زيادة. */
  var SPORTS = [
    { key: 'football',   label: 'كرة القدم',    icon: '⚽' },
    { key: 'basketball', label: 'كرة السلة',    icon: '🏀' },
    { key: 'handball',   label: 'كرة اليد',      icon: '🤾' },
    { key: 'volleyball', label: 'الكرة الطائرة', icon: '🏐' },
    { key: 'other',      label: 'رياضة أخرى',    icon: '🏅' }
  ];
  function sportDef(key) { for (var i = 0; i < SPORTS.length; i++) if (SPORTS[i].key === key) return SPORTS[i]; return null; }
  function sportIcon(key) { var d = sportDef(key); return d ? d.icon : ''; }
  function sportLabel(key) { var d = sportDef(key); return d ? d.label : ''; }
  /* خانة اللعبة في جداول التحصيل: الشعار كبير واسمها تحته عشان المباريات ماتتلخبطش */
  function sportCell(j) {
    var d = sportDef(j.sport);
    return d ? '<td class="sport-c" title="' + esc(d.label) + '"><span class="sport-ic">' + d.icon + '</span><span class="sport-l">' + esc(d.label) + '</span></td>'
             : '<td class="sport-c muted">—</td>';
  }

  /* نطاق المهمة: تبعي (داخلي — الافتراضي) أو برة (خدمة لجهة خارجية).
     أي مهمة قديمة من غير الحقل ده بتتعامل كأنها «تبعي» — نفس الافتراضي. */
  var SCOPE_DEF = {
    internal: { icon: '🔒', label: 'تبعي (داخلي)', tagLabel: 'تبعي' },
    external: { icon: '🔓', label: 'برة (خارجي)',  tagLabel: 'برة' }
  };
  function scopeOf(j) { return (j && j.scope === 'external') ? 'external' : 'internal'; }

  /* حالات تحصيل فلوس المباراة */
  var PAY = {
    NONE: 'لم يُحصّل',
    DRIVER: 'مع السواق',
    IN: 'محصّل',
    LATER: 'مؤجل'
  };
  var PAY_STATUS = [PAY.NONE, PAY.DRIVER, PAY.IN, PAY.LATER];
  var PAY_METHODS = ['كاش', 'تحويل بنكي', 'انستاباي / محفظة', 'شيك'];
  var VEH_STATUS = ['متاح', 'في مهمة', 'صيانة', 'متوقف'];
  var ROLES = ['سائق', 'مسعف', 'مسعف أول', 'طبيب', 'ممرض', 'إدارة'];
  var ROLE_IC = { 'سائق': '🚗', 'مسعف': '🩺', 'مسعف أول': '⭐', 'طبيب': '👨‍⚕️', 'ممرض': '💉', 'إدارة': '💼' };
  var MAINT_TYPES = ['غسيل وتنظيف', 'زيت وفلاتر', 'صيانة دورية', 'إطارات', 'فرامل', 'كهرباء',
                     'تبريد وتكييف', 'تعقيم وتطهير', 'أجهزة طبية', 'عطل طارئ', 'رخصة / فحص', 'أخرى'];

  /* مواعيد التكرار المقترحة لكل نوع — بتتحط تلقائياً وتقدر تعدّلها */
  var MAINT_EVERY = {
    'غسيل وتنظيف':  { days: 14,  label: 'كل أسبوعين' },
    'زيت وفلاتر':   { km: 5000,  label: 'كل 5000 كم' },
    'صيانة دورية':  { km: 10000, label: 'كل 10000 كم' },
    'إطارات':       { km: 40000, label: 'كل 40000 كم' },
    'فرامل':        { km: 20000, label: 'كل 20000 كم' },
    'تعقيم وتطهير': { days: 7,   label: 'كل أسبوع' },
    'أجهزة طبية':   { days: 90,  label: 'كل 3 شهور' },
    'رخصة / فحص':   { days: 365, label: 'كل سنة' }
  };
  var FUEL_TYPES = ['سولار', 'بنزين 80', 'بنزين 92', 'بنزين 95', 'غاز طبيعي'];

  /* أنواع الملاحظات — مش أعطال، مجرد حاجات لاحظها السواق أو المسعف */
  var NOTE_TYPES = ['نقص أدوات', 'نقص مستلزمات طبية', 'نقص أدوية', 'نظافة السيارة',
                    'حاجة محتاجة متابعة', 'ملاحظة عامة'];

  function isNote(r) { return r.kind === 'ملاحظة'; }
  function isFault(r) { return r.kind !== 'ملاحظة'; }
  var PALETTE = ['#e63946', '#1d75d8', '#2a9d5c', '#a8620d', '#7b61ff', '#0e9594', '#d1478a'];

  /* لون ثابت لكل وظيفة — نفسه في كل شاشات الإعدادات عشان تتعرف بصريًا بسرعة */
  function roleColor(r) { return PALETTE[Math.max(0, ROLES.indexOf(r)) % PALETTE.length]; }

  var current = 'dash';
  var liveMap = null, liveTimer = null;

  /* ============================================================
     قفل البيانات المالية — تظهر للمالك بس
     ============================================================ */

  var Owner = {
    _h: function (s) {
      var h = 5381;
      for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
      return h.toString(36);
    },
    hasPin: function () { return !!S.settings().ownerPin; },
    unlocked: function () {
      try { return sessionStorage.getItem('amb_owner') === '1'; } catch (e) { return false; }
    },
    locked: function () { return this.hasPin() && !this.unlocked(); },
    setPin: function (p) {
      var st = S.settings();
      st.ownerPin = p ? this._h(String(p)) : '';
      S.saveSettings(st);
    },
    check: function (p) { return S.settings().ownerPin === this._h(String(p)); },
    lock: function () {
      try { sessionStorage.removeItem('amb_owner'); } catch (e) { }
      render();
      AMB.toast('تم قفل البيانات المالية', 'ok');
    },
    unlock: function () {
      var self = this;
      return new Promise(function (resolve) {
        if (!self.locked()) { resolve(true); return; }
        var done = false;
        var m = UI.modal({
          title: '🔒 البيانات المالية مقفولة', size: 'narrow',
          body: '<p class="small muted">اكتب الرقم السري بتاعك عشان تشوف الفلوس والتقارير المالية.</p>' +
                '<div class="field"><input type="password" id="_pin" inputmode="numeric" ' +
                'style="font-size:1.3rem;text-align:center;letter-spacing:6px" placeholder="••••"></div>' +
                '<div id="_pinerr"></div>',
          buttons: [
            { text: 'فتح', cls: 'pri', keepOpen: true, onClick: function (api) {
                var v = api.body.querySelector('#_pin').value;
                if (self.check(v)) {
                  try { sessionStorage.setItem('amb_owner', '1'); } catch (e) { }
                  done = true; api.close(); resolve(true);
                } else {
                  api.body.querySelector('#_pinerr').innerHTML = '<div class="note bad">الرقم غلط</div>';
                  api.body.querySelector('#_pin').value = '';
                  api.body.querySelector('#_pin').focus();
                }
                return false;
              } },
            { spacer: true }, { text: 'إلغاء' }
          ],
          onClose: function () { if (!done) resolve(false); }
        });
        m.body.querySelector('#_pin').addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); m.foot.querySelector('.btn').click(); }
        });
      });
    }
  };

  /* مبلغ مالي — بيتخفي لو القفل شغّال */
  function fmoney(n) { return Owner.locked() ? '••••' : money(n); }
  function fnum(n, d) { return Owner.locked() ? '••••' : num(n, d); }

  /* خانة مبلغ في نموذج تعديل. لو القفل شغّال بتظهر «••••» بزرار فتح بدل الرقم،
     والخانة الحقيقية مابتدخلش النموذج لحد ما يتفتح — فـ readForm بتتخطاها
     والمبلغ المحفوظ بيفضل زي ما هو. */
  function moneyField(F, o) {
    if (!Owner.locked()) return F(o);
    return '<div class="field" data-money="' + esc(o.key) + '"><label>' + esc(o.label) + '</label>' +
      '<button type="button" class="btn" style="width:100%">🔒 •••• — افتح القفل</button></div>';
  }

  /* بعد فتح القفل من جوه النموذج: كل الخانات المقفولة بتتبدل بالحقيقية */
  function bindMoneyFields(root, F, specs, after) {
    root.querySelectorAll('[data-money] button').forEach(function (b) {
      b.onclick = function () {
        Owner.unlock().then(function (ok) {
          if (!ok) return;
          root.querySelectorAll('[data-money]').forEach(function (box) {
            box.outerHTML = F(specs[box.dataset.money]);
          });
          render();
          if (after) after();
        });
      };
    });
  }

  var LOCKED_VIEWS = { pay: 1, due: 1, reports: 1, payroll: 1, cash: 1, audit: 1, acct: 1 };

  /* ---------------- التوجيه ---------------- */

  var VIEWS = {
    dash:     { title: 'لوحة التحكم',        render: viewDash },
    day:      { title: 'تقرير اليوم',         render: viewDay },
    schedule: { title: 'جدول المباريات',     render: viewSchedule },
    live:     { title: 'الخريطة الحية',       render: viewLive },
    attend:   { title: 'الحضور والانصراف',   render: viewAttend },
    pay:      { title: 'التحصيل والفلوس',     render: viewPay },
    due:      { title: 'مباريات لم تُحصّل',    render: viewDue },
    payroll:  { title: 'مستحقات الفريق',      render: viewPayroll },
    cash:     { title: 'الخزنة',              render: viewCash },
    fleet:    { title: 'السيارات',            render: viewFleet },
    maint:    { title: 'الصيانة',             render: viewMaint },
    fuel:     { title: 'التفويل',             render: viewFuel },
    staff:    { title: 'المسعفين والسواقين',  render: viewStaff },
    venues:   { title: 'الملاعب والأندية',    render: viewVenues },
    reports:  { title: 'التقارير',            render: viewReports },
    acct:     { title: 'الحسابات الشاملة',    render: viewAcct },
    audit:    { title: 'سجل التعديلات',       render: viewAudit },
    settings: { title: 'الإعدادات',           render: viewSettings }
  };

  function go(v) {
    if (!VIEWS[v]) v = 'dash';
    if (v === 'acct' && !isOwnerUser()) { AMB.toast('الحسابات الشاملة للمالك بس', 'warn'); v = 'dash'; }
    /* الشاشات المالية محتاجة فتح القفل */
    if (LOCKED_VIEWS[v] && Owner.locked()) {
      Owner.unlock().then(function (ok) { if (ok) go(v); });
      return;
    }
    if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
    if (liveMap && v !== 'live') { liveMap.destroy(); liveMap = null; }
    if (current !== v) repAlertHiddenOn = null;   /* إشعار تقرير أمس يرجع مع كل شاشة جديدة */
    current = v;
    document.querySelectorAll('#nav button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.v === v);
    });
    document.getElementById('viewTitle').textContent = VIEWS[v].title;
    document.getElementById('viewSub').textContent = '';
    try { history.replaceState(null, '', '#' + v); } catch (e) { }
    render();
  }

  var renderPending = false;
  function render() {
    if (renderPending) return;
    renderPending = true;
    /* setTimeout مش requestAnimationFrame — عشان التحديثات تشتغل
       حتى والتبويب في الخلفية (rAF بتتجمد وقتها) */
    setTimeout(function () {
      renderPending = false;
      var host = document.getElementById('view');
      host.scrollTop = 0;
      try { VIEWS[current].render(host); } catch (e) {
        console.error(e);
        host.innerHTML = '<div class="note bad">حصل خطأ في عرض الشاشة: ' + esc(e.message) + '</div>';
      }
      updateBadges();
    }, 16);
  }

  /* أيام فاتت فيها مباريات ولسه تقريرها ما اتعتمدش — بنبص لحد أسبوعين ورا،
     ومن يوم ما الاعتماد بقى إجباري بس (عشان الأيام القديمة ما تقفلش السيستم) */
  var repAlertHiddenOn = null;   /* محفوظ عشان go() بتصفّره — ملوش لازمة مع الشاشة الإجبارية */
  function pendingDays() {
    var st = S.settings();
    var y = new Date(); y.setDate(y.getDate() - 1);
    var yIso = AMB.toISODay(y);
    if (!st.approveFrom) {
      /* بنحفظه بس بعد ما إعدادات السحابة توصل — قبلها كان بيرفع إعدادات فاضية فوق الحقيقية */
      st.approveFrom = yIso;
      if (!S.settings().approveFrom && (!AMB.Sync.config() || AMB.Sync.settingsReady)) S.saveSettings(st);
    }
    var b = new Date(); b.setDate(b.getDate() - 14);
    var from = AMB.toISODay(b) > st.approveFrom ? AMB.toISODay(b) : st.approveFrom;
    var days = {};
    S.all('assignments').forEach(function (a) {
      if (a.status !== 'ملغاة' && !a.legacy && a.date >= from && a.date <= yIso) days[a.date] = (days[a.date] || 0) + 1;
    });
    return Object.keys(days).sort().filter(function (d) { return !dayApproval(d); })
      .map(function (d) { return { date: d, n: days[d] }; });
  }

  /* شاشة إجبارية: لو فيه يوم فات ما اتعتمدش، كل الشاشات بتتقفل ما عدا «تقرير اليوم»
     لحد ما يتراجع ويتعتمد */
  function updateReportAlert() {
    var box = document.getElementById('repAlert');
    if (box) box.innerHTML = '';
    var blk = document.getElementById('repBlock');
    var list = pendingDays();
    /* الاعتماد للمالك بس — فالشاشة الإجبارية بتظهر له هو بس، وباقي المديرين يكمّلوا شغلهم */
    if (!list.length || current === 'day') { if (blk) blk.remove(); return; }
    /* المالك داس «تخطي» — الشاشة ما تظهرش تاني النهارده على الجهاز ده */
    var skipK = 'amb_repSkip';
    try { if (localStorage.getItem(skipK) === AMB.today()) { if (blk) blk.remove(); return; } } catch (e) { }
    if (!blk) {
      blk = document.createElement('div');
      blk.id = 'repBlock'; blk.className = 'rep-block';
      document.body.appendChild(blk);
    }
    var key = list.map(function (x) { return x.date; }).join(',');
    if (blk.dataset.k === key) return;
    blk.dataset.k = key;
    blk.innerHTML = '<div class="rep-block-card">' +
      '<div class="rep-block-ic">🔒</div>' +
      '<h2>لازم تعتمد تقرير ' + (list.length > 1 ? 'الأيام اللي فاتت' : 'يوم ' + esc(AMB.fmtDay(list[0].date))) + ' الأول</h2>' +
      '<p>السيستم مقفول لحد ما المباريات والفلوس والملاحظات تتراجع وتتعتمد.</p>' +
      '<div class="rep-block-list">' + list.map(function (x) {
        return '<button type="button" class="btn pri" data-rday="' + x.date + '">📋 ' + esc(AMB.fmtDay(x.date)) +
               ' <span style="opacity:.8">(' + x.n + ' مباراة)</span></button>';
      }).join('') + '</div>' +
      (isOwnerUser() ? '<button type="button" class="btn" id="repSkip" style="margin-top:14px">⏭ تخطي دلوقتي — افكرني بكرة</button>' : '') +
      '</div>';
    blk.querySelectorAll('[data-rday]').forEach(function (b) {
      b.onclick = function () { repDay = b.dataset.rday; go('day'); };
    });
    var skb = blk.querySelector('#repSkip');
    if (skb) skb.onclick = function () {
      if (!isOwnerUser()) return;
      try { localStorage.setItem(skipK, AMB.today()); } catch (e) { }
      blk.remove();
      AMB.toast('اتخطّيت الاعتماد النهارده — الأيام لسه مستنية اعتمادك في «تقرير اليوم»', 'ok', 6000);
    };
  }

  /* قفل مدير بأمر المالك: المالك بيقفل حساب مدير برسالة (مثلاً «خلّص حسابات الشهر»).
     مفيش زرار تخطي. لو المالك سايبله شاشات الحسابات مفتوحة، بيشتغل فيها وفوقها شريط
     أحمر، وأي شاشة تانية بتتقفل. بيتفك من المالك بس (الإعدادات ← حسابات المديرين). */
  var MGR_LOCK_OK = { day: 1, schedule: 1, pay: 1, due: 1, payroll: 1, cash: 1, fuel: 1, maint: 1, reports: 1 };
  function myMgrLock() {
    var me = AMB.Login && AMB.Login.current && AMB.Login.current();
    if (!me || me.owner || !me.id) return null;
    var L = (S.settings().mgrLocks || {})[me.id];
    return L && L.on ? L : null;
  }
  function updateMgrLock() {
    var L = myMgrLock();
    var blk = document.getElementById('mgrBlock'), ban = document.getElementById('mgrBanner');
    if (!L) { if (blk) blk.remove(); if (ban) ban.remove(); return; }
    var msg = L.msg || 'برجاء الانتهاء من المطلوب';
    if (L.allow !== 'none' && MGR_LOCK_OK[current]) {
      if (blk) blk.remove();
      if (!ban) {
        ban = document.createElement('div'); ban.id = 'mgrBanner'; ban.className = 'mgr-banner no-print';
        var vw = document.getElementById('view');
        if (vw && vw.parentNode) vw.parentNode.insertBefore(ban, vw); else document.body.appendChild(ban);
      }
      var bk = msg + '|' + (L.by || '');
      if (ban.dataset.k !== bk) {
        ban.dataset.k = bk;
        ban.innerHTML = '🔒 <strong>' + esc(msg) + '</strong>';
      }
      return;
    }
    if (ban) ban.remove();
    if (!blk) { blk = document.createElement('div'); blk.id = 'mgrBlock'; blk.className = 'rep-block mgr-block'; document.body.appendChild(blk); }
    var key = msg + '|' + (L.allow || '') + '|' + (L.by || '');
    if (blk.dataset.k === key) return;
    blk.dataset.k = key;
    var links = L.allow === 'none' ? '' :
      '<div class="small muted" style="margin:0 0 8px">تقدر تشتغل في شاشات الحسابات بس:</div><div class="rep-block-list">' +
      [['cash', '🏦 الخزنة'], ['due', '⏳ لم تُحصّل'], ['day', '📋 تقرير اليوم'], ['pay', '₤ التحصيل والفلوس'],
       ['payroll', '👥 مستحقات الفريق'], ['reports', '📊 التقارير']].map(function (x) {
        return '<button type="button" class="btn pri" data-mgo="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    blk.innerHTML = '<div class="rep-block-card">' +
      '<div class="rep-block-ic">🔒</div>' +
      '<h2>' + esc(msg) + '</h2>' +
      links + '</div>';
    blk.querySelectorAll('[data-mgo]').forEach(function (b) { b.onclick = function () { go(b.dataset.mgo); }; });
  }

  /* الدرجة «فني» اتغيّر اسمها لـ «ممرض» — بنحوّل الأفراد القدام ومكافآت الدرجة في الإعدادات.
     العملية بتتعمل مرة وبعدها ما بتلاقيش حاجة تعملها. الإعدادات بس بعد ما توصل من السحابة. */
  var OLD_ROLE = 'فني', NEW_ROLE = 'ممرض';
  function migrateRoles() {
    S.all('staff').forEach(function (s) {
      if (s.role === OLD_ROLE) S.patch('staff', s._id, { role: NEW_ROLE });
    });
    if (AMB.Sync.config() && !AMB.Sync.settingsReady) return;
    var st = S.settings(), ch = false;
    function moveKey(obj) {
      if (!obj || obj[OLD_ROLE] == null) return obj;
      var o = Object.assign({}, obj);
      if (o[NEW_ROLE] == null) o[NEW_ROLE] = o[OLD_ROLE];
      delete o[OLD_ROLE]; ch = true;
      return o;
    }
    var dr = moveKey(st.defaultRates);
    var sr = st.sportRates ? Object.assign({}, st.sportRates) : null;
    if (sr) Object.keys(sr).forEach(function (k) { sr[k] = moveKey(sr[k]); });
    if (ch) {
      var n = Object.assign({}, st, { defaultRates: dr });
      if (sr) n.sportRates = sr;
      S.saveSettings(n);
    }
  }

  function updateBadges() {
    try { migrateRoles(); } catch (e) { console.warn('migrateRoles', e); }
    var due = M.dueMaintenance().length +
              S.all('incidents').filter(function (r) { return r.status !== 'تم الحل'; }).length;
    var b1 = document.getElementById('badgeMaint');
    b1.textContent = due; b1.classList.toggle('hidden', !due);

    var noLoc = S.all('venues').filter(function (v) { return v.lat == null; }).length;
    var b2 = document.getElementById('badgeVenues');
    b2.textContent = noLoc; b2.classList.toggle('hidden', !noLoc);

    /* مباريات فاتت ولسه فلوسها ما اتحصّلتش */
    var unpaid = billable(S.all('assignments')).filter(isDue).length;
    /* أفراد لسه ما اتحاسبوش عن الأسبوع اللي فات */
    var stx = S.settings();
    var lastW = M.shiftWeek(M.weekRange(AMB.today(), stx.weekStart), -1, stx.weekStart);
    var owing = S.all('staff').filter(function (s) {
      if (M.payoutFor(s._id, lastW.from, lastW.to)) return false;
      var n = M.jobsOfStaff(s._id, lastW.from, lastW.to).length;
      return n > 0 && (M.rateOf(s._id) > 0 || M.bonusRateOf(s._id) > 0);
    }).length;
    var b4 = document.getElementById('badgeRoll');
    if (b4) { b4.textContent = owing; b4.classList.toggle('hidden', !owing || Owner.locked()); }

    var b3 = document.getElementById('badgePay');
    if (b3) {
      /* لو القفل شغّال، حتى عدد المباريات المستحقة مايبانش */
      var show = unpaid && !Owner.locked();
      b3.textContent = unpaid; b3.classList.toggle('hidden', !show);
    }

    var bd = document.getElementById('badgeDue');
    if (bd) {
      var nDue = uncollected().length;
      bd.textContent = nDue; bd.classList.toggle('hidden', !nDue || Owner.locked());
    }

    updateReportAlert();
    try { updateMgrLock(); } catch (e) { console.warn('mgrLock', e); }

    /* رصيد الخزنة — ظاهر فوق في كل الشاشات */
    var ct = document.getElementById('cashTxt');
    if (ct) {
      /* من غير رصيد افتتاحي الرقم بيتحسب من أول السيستم ومش حقيقي — ما نعرضهوش */
      var started = !!M.cashOpening();
      var cb = started ? M.cashBalance() : null;
      ct.textContent = !started ? 'ابدأ الخزنة' : Owner.locked() ? '••••' : (cb == null ? 'الخزنة' : money(cb));
      ct.parentNode.classList.toggle('neg', started && !Owner.locked() && cb < 0);
    }

    /* زرار القفل + علامة على الشاشات المقفولة */
    var lk = document.getElementById('btnLock');
    if (lk) {
      lk.classList.toggle('hidden', !Owner.hasPin());
      var isLocked = Owner.locked();
      lk.textContent = isLocked ? '🔒' : '🔓';
      lk.title = isLocked ? 'البيانات المالية مقفولة — اضغط للفتح' : 'اقفل البيانات المالية';
    }
    var BASE_IC = { pay: '₤', due: '⏳', reports: '▥', payroll: '☰', cash: '🏦', audit: '⌛', acct: '📊' };
    var na = document.querySelector('#nav [data-v="acct"]');
    if (na) na.classList.toggle('hidden', !isOwnerUser());
    document.querySelectorAll('#nav button').forEach(function (b) {
      var v = b.dataset.v;
      if (!BASE_IC[v]) return;
      b.querySelector('.ic').textContent = (LOCKED_VIEWS[v] && Owner.locked()) ? '🔒' : BASE_IC[v];
    });
  }

  /* ============================================================
     1) لوحة التحكم
     ============================================================ */

  var qaDate = null, qaTime = '16:30';

  function viewDash(host) {
    var t = AMB.today();
    var jobs = M.assignmentsOn(t);
    var vehicles = S.all('vehicles');
    var due = M.dueMaintenance();
    var st = S.settings();

    var mStart = t.slice(0, 8) + '01';
    var mEnd = t.slice(0, 8) + '31';
    var fin = M.finance(mStart, mEnd);

    var active = jobs.filter(function (j) { return j.status === 'جارية'; }).length;
    var doneToday = jobs.filter(function (j) { return j.status === 'منتهية'; }).length;

    var h = '';

    /* تنبيهات */
    var alerts = [];
    if (!st.garage || st.garage.lat == null) {
      alerts.push({ k: 'warn', t: 'موقع الجراج غير محدد — من غيره مش هينفع نحسب وقت الخروج والعودة.',
                    b: '<button class="btn sm" data-go="settings">حدد الجراج</button>' });
    }
    var noLoc = S.all('venues').filter(function (v) { return v.lat == null; });
    if (noLoc.length) {
      alerts.push({ k: 'warn', t: noLoc.length + ' ملعب لسه من غير موقع على الخريطة — تسجيل الحضور مش هيشتغل ليها.',
                    b: '<button class="btn sm" data-go="venues">حدد المواقع</button>' });
    }
    /* فلوس مستحقة على مباريات فاتت */
    var pastDue = billable(S.all('assignments')).filter(isDue);
    if (pastDue.length) {
      var owed = pastDue.reduce(function (a, j) { return a + dueAmount(j); }, 0);
      alerts.push({ k: 'warn',
        t: pastDue.length + ' مباراة فاتت وفلوسها لسه ما اتحصّلتش — بإجمالي ' + fmoney(owed) + '.',
        b: '<button class="btn sm" data-go="pay">شوف التحصيل</button>' });
    }
    var withDrivers = billable(S.all('assignments')).filter(function (j) { return payStatusOf(j) === PAY.DRIVER; });
    if (withDrivers.length) {
      alerts.push({ k: '',
        t: fmoney(withDrivers.reduce(function (a, j) { return a + paidAmount(j); }, 0)) +
           ' محصّلة كاش ولسه مع الفريق (' + withDrivers.length + ' مباراة).',
        b: '<button class="btn sm" data-go="pay">تفاصيل</button>' });
    }

    var urgent = S.all('incidents').filter(function (r) { return r.status !== 'تم الحل'; });
    if (urgent.length) {
      var crit = urgent.filter(function (r) { return r.severity === 'عاجل'; }).length;
      alerts.push({ k: crit ? 'bad' : 'warn',
                    t: urgent.length + ' بلاغ مفتوح من السواقين' + (crit ? ' — منها ' + crit + ' عاجل (عربية متوقفة)!' : '.'),
                    b: '<button class="btn sm" data-go="maint">عرض البلاغات</button>' });
    }
    if (due.length) {
      var over = due.filter(function (d) { return d.overdue; }).length;
      alerts.push({ k: over ? 'bad' : 'warn',
                    t: due.length + ' صيانة مستحقة' + (over ? ' — منها ' + over + ' متأخرة!' : ' قريباً.'),
                    b: '<button class="btn sm" data-go="maint">عرض</button>' });
    }
    if (!Sync.config()) {
      alerts.push({ k: '', t: 'المزامنة اللحظية متوقفة — النظام شغال على الجهاز ده بس، والخريطة الحية مش هتوصلها بيانات.',
                    b: '<button class="btn sm" data-go="settings">تفعيل الآن</button>' });
    }
    /* النسخ الاحتياطي: السحابي التلقائي واقف، أو مفيش نسخة برة Firebase من فترة */
    var BK = AMB.Backup;
    if (BK.error) {
      alerts.push({ k: 'bad', t: 'النسخ الاحتياطي التلقائي مش شغال: ' + BK.error,
                    b: '<button class="btn sm" data-go="settings">التفاصيل</button>' });
    }
    var lastEx = BK.lastExport();
    if (!lastEx || Date.now() - lastEx > 14 * 86400000) {
      alerts.push({ k: '',
        t: lastEx
          ? 'آخر نسخة احتياطية نزّلتها على الجهاز ده من ' + Math.floor((Date.now() - lastEx) / 86400000) + ' يوم — نزّل واحدة جديدة واحفظها برة Firebase (فلاشة أو درايف).'
          : 'لسه ما نزّلتش نسخة احتياطية على الجهاز ده — النسخ السحابية جوه Firebase، فخلّي معاك نسخة برّاه (فلاشة أو درايف).',
        b: '<button class="btn sm" id="dashBk">⤓ نزّل نسخة دلوقتي</button>' });
    }
    alerts.forEach(function (a) {
      h += '<div class="note ' + a.k + '" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
           '<span style="flex:1">' + esc(a.t) + '</span>' + (a.b || '') + '</div>';
    });

    /* الأرقام */
    h += '<div class="grid g4" style="margin-bottom:16px">' +
      stat('مهام اليوم', jobs.length, (active ? active + ' جارية الآن' : (doneToday ? doneToday + ' انتهت' : 'لا يوجد نشاط')), active ? '#17864a' : '#1d75d8') +
      stat('السيارات المتاحة', vehicles.filter(function (v) { return v.status === 'متاح'; }).length + ' / ' + vehicles.length,
           vehicles.filter(function (v) { return v.status === 'صيانة'; }).length + ' في الصيانة', '#c1121f') +
      stat('إيراد الشهر', fmoney(fin.revenue), fin.jobs + ' مهمة', '#17864a') +
      stat('صافي الشهر', fmoney(fin.net), 'مصروفات ' + fmoney(fin.expenses) + ' — منها مكافآت الطاقم ' + fmoney(fin.crewCost),
           fin.net >= 0 ? '#17864a' : '#c1121f') +
      '</div>';

    /* إضافة سريعة — طريقة تانية غير التقويم وجدول المباريات لإضافة مباراة بسرعة */
    var qaVenues = S.all('venues').sort(byName);
    h += '<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>+ إضافة سريعة</h3></div><div class="card-b">' +
      (qaVenues.length
        ? '<div class="row" style="align-items:end">' +
            '<div class="field" style="margin:0"><label>التاريخ</label><input type="date" id="qaDate" value="' + (qaDate || t) + '"></div>' +
            '<div class="field" style="margin:0"><label>الوقت</label>' + UI.timeInput('qaTime', qaTime) + '</div>' +
            '<div class="field" style="margin:0;flex:2"><label>الملعب</label><select id="qaVenue"><option value="">— اختر —</option>' +
              qaVenues.map(function (v) { return '<option value="' + v._id + '">' + esc(v.name) + '</option>'; }).join('') +
            '</select></div>' +
            '<button class="btn pri" id="qaAdd" style="margin-bottom:13px">+ إضافة</button>' +
          '</div>' +
          '<div class="small muted" style="margin-top:2px">بيفتح نموذج المهمة جاهز بالتاريخ والوقت والملعب — كمّل السيارة ومبلغ المباراة والطاقم واحفظ.</div>'
        : '<div class="note warn" style="margin:0">لازم تضيف ملعب واحد على الأقل الأول. <button class="btn sm" data-go="venues" style="margin-top:6px">أضف ملعب</button></div>') +
      '</div></div>';

    h += '<div class="grid g2">';

    /* مهام اليوم */
    h += '<div class="card"><div class="card-h"><h3>مهام اليوم — ' + esc(AMB.fmtDay(t)) + '</h3>' +
         '<span class="spacer"></span><button class="btn sm pri" id="dashAdd">+ مهمة</button></div>';
    if (!jobs.length) {
      h += '<div class="card-b tight">' + UI.empty('▤', 'مفيش مباريات النهاردة', 'اضغط «+ مهمة» لإضافة تأمين مباراة') + '</div>';
    } else {
      h += '<ul class="list">';
      jobs.forEach(function (j) {
        var v = S.byId('vehicles', j.vehicleId);
        h += '<li data-job="' + j._id + '" style="cursor:pointer">' +
          '<div style="min-width:56px"><div class="ttl mono">' + esc(AMB.fmtTime(j.time)) + '</div></div>' +
          '<div style="flex:1;min-width:0">' +
            '<div class="ttl">' + esc(M.venueName(j.venueId)) + '</div>' +
            '<div class="sub">' + (v ? '<span class="swatch" style="background:' + esc(v.color || '#888') + '"></span>' + esc(v.name) : '<span style="color:var(--bad)">لم تُسند سيارة</span>') +
            ((j.crew || []).length ? ' · ' + j.crew.length + ' أفراد' : ' · <span style="color:var(--bad)">بدون طاقم</span>') + '</div>' +
          '</div>' +
          statusTag(j.status) +
        '</li>';
      });
      h += '</ul>';
    }
    h += '</div>';

    /* حالة الأسطول */
    h += '<div class="card"><div class="card-h"><h3>حالة الأسطول الآن</h3><span class="spacer"></span>' +
         '<button class="btn sm" data-go="live">الخريطة الحية ←</button></div>';
    if (!vehicles.length) {
      h += '<div class="card-b tight">' + UI.empty('▣', 'مفيش سيارات', '', '<button class="btn pri sm" data-go="fleet">أضف سيارة</button>') + '</div></div>';
    } else {
    h += '<ul class="list">';
    vehicles.forEach(function (v) {
      var p = M.lastPing(v._id);
      var job = M.currentAssignment(v._id);
      var fresh = p && (Date.now() - p.ts) < 300000;
      h += '<li data-vehjobs="' + v._id + '" style="cursor:pointer">' +
        '<span class="swatch" style="width:14px;height:14px;background:' + esc(v.color || '#888') + '"></span>' +
        '<div style="flex:1;min-width:0">' +
          '<div class="ttl">' + esc(v.name) + (v.plate ? ' <span class="muted small mono">' + esc(v.plate) + '</span>' : '') + '</div>' +
          '<div class="sub">' + (job ? esc(M.venueName(job.venueId)) + ' — ' + esc(AMB.fmtTime(job.time)) : 'لا توجد مهمة اليوم') + '</div>' +
        '</div>' +
        '<div style="text-align:end">' +
          vehTag(v.status) +
          '<div class="sub" style="margin-top:2px">' + (p ? (fresh ? '<span style="color:var(--ok)">◉ ' + esc(AMB.ago(p.ts)) + '</span>' : esc(AMB.ago(p.ts))) : 'لا إشارة') + '</div>' +
        '</div>' +
      '</li>';
    });
    h += '</ul></div>';
    }

    h += '</div>'; /* grid */

    /* الصيانة المستحقة */
    if (due.length) {
      h += '<div class="card"><div class="card-h"><h3>صيانة مستحقة</h3><span class="spacer"></span>' +
           '<button class="btn sm" data-go="maint">إدارة الصيانة ←</button></div><ul class="list">';
      due.slice(0, 6).forEach(function (d) {
        h += '<li><span class="tag ' + (d.overdue ? 'bad' : 'warn') + ' dot">' + esc(d.reason) + '</span>' +
             '<div style="flex:1"><div class="ttl">' + esc(M.vehicleName(d.vehicleId)) + '</div>' +
             '<div class="sub">' + esc(d.record.type || 'صيانة') + (d.record.workshop ? ' · ' + esc(d.record.workshop) : '') + '</div></div></li>';
      });
      h += '</ul></div>';
    }

    /* آخر الحركات */
    var recent = S.all('attendance').sort(function (a, b) { return b.ts - a.ts; }).slice(0, 10);
    if (recent.length) {
      h += '<div class="card"><div class="card-h"><h3>آخر حركات مسجلة</h3><span class="spacer"></span>' +
           '<button class="btn sm" data-go="attend">كل السجل ←</button></div><div class="card-b"><div class="tl">';
      recent.forEach(function (r) {
        var d = checkDef(r.kind);
        var a = S.byId('assignments', r.assignmentId);
        h += '<div class="tl-item" style="--c:' + (d ? d.color : '#888') + '">' +
          '<div class="t">' + esc(AMB.fmtStamp(r.ts)) + '</div>' +
          '<div class="m">' + (d ? d.ic + ' ' + esc(d.t) : esc(r.kind)) + ' — ' + esc(M.staffName(r.staffId)) + '</div>' +
          '<div class="d">' + (a ? esc(M.venueName(a.venueId)) + ' · ' + esc(M.vehicleName(a.vehicleId)) : '—') +
          (r.distance != null ? ' · على بُعد ' + esc(AMB.fmtDistance(r.distance)) : '') +
          (r.valid === false ? ' <span class="tag bad">خارج النطاق</span>' : '') + '</div>' +
        '</div>';
      });
      h += '</div></div></div>';
    }

    host.innerHTML = h;

    host.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });
    var dbk = host.querySelector('#dashBk');
    if (dbk) dbk.onclick = function () { downloadLocalBackup(); render(); };
    var add = host.querySelector('#dashAdd');
    if (add) add.onclick = function () { editAssignment(null, t); };

    var qaD = host.querySelector('#qaDate'), qaT = host.querySelector('#qaTime'), qaV = host.querySelector('#qaVenue');
    if (qaD) qaD.onchange = function () { qaDate = qaD.value; };
    if (qaT) qaT.onchange = function () { qaTime = qaT.value; };
    var qaBtn = host.querySelector('#qaAdd');
    if (qaBtn) qaBtn.onclick = function () {
      if (!qaD.value) { AMB.toast('اختار التاريخ', 'error'); return; }
      if (!qaT.value) { AMB.toast('اختار الوقت', 'error'); return; }
      if (!qaV.value) { AMB.toast('اختار الملعب', 'error'); return; }
      qaDate = qaD.value; qaTime = qaT.value;
      /* بيفتح نموذج المهمة جاهز بالتاريخ والوقت والملعب — ما بتتحفظش غير لما
         السيارة والمبلغ يتكتبوا، زي أي مهمة جديدة */
      editAssignment(null, qaDate, { time: qaTime, venueId: qaV.value });
    };

    host.querySelectorAll('[data-job]').forEach(function (li) {
      li.onclick = function () { jobDetail(li.dataset.job); };
    });
    host.querySelectorAll('[data-vehjobs]').forEach(function (li) {
      li.onclick = function () { vehicleJobsToday(li.dataset.vehjobs); };
    });
  }

  /* مهام اليوم الخاصة بسيارة معينة — بتتفتح بالضغط على السيارة في "حالة الأسطول الآن" */
  function vehicleJobsToday(vehicleId) {
    var v = S.byId('vehicles', vehicleId);
    if (!v) return;
    var t = AMB.today();
    var jobs = M.assignmentsOn(t).filter(function (j) { return j.vehicleId === vehicleId; });

    var h;
    if (!jobs.length) {
      h = UI.empty('▤', 'مفيش مهام اليوم لـ ' + v.name, '');
    } else {
      h = '<ul class="list">';
      jobs.forEach(function (j) {
        h += '<li data-job="' + j._id + '" style="cursor:pointer">' +
          '<div style="min-width:56px"><div class="ttl mono">' + esc(AMB.fmtTime(j.time)) + '</div></div>' +
          '<div style="flex:1;min-width:0">' +
            '<div class="ttl">' + esc(M.venueName(j.venueId)) + '</div>' +
            '<div class="sub">' + ((j.crew || []).length ? j.crew.length + ' أفراد' : '<span style="color:var(--bad)">بدون طاقم</span>') + '</div>' +
          '</div>' +
          statusTag(j.status) +
        '</li>';
      });
      h += '</ul>';
    }

    var m = UI.modal({
      title: '🚑 مهام ' + v.name + ' — اليوم',
      size: 'wide', body: h,
      buttons: [{ spacer: true }, { text: 'إغلاق' }]
    });
    m.body.querySelectorAll('[data-job]').forEach(function (li) {
      li.onclick = function () { m.close(); jobDetail(li.dataset.job); };
    });
  }

  /* قسم ملوّن مرقّم جوه نافذة (المهمة مثلاً) — عشان الخطوات تبان بالترتيب */
  function fsecOpen(n, color, title) {
    return '<section class="fsec" style="--c:' + color + '"><div class="fsec-h"><span class="fsec-n">' + n + '</span>' +
           title + '</div>';
  }
  function fsec(n, color, title, inner) { return fsecOpen(n, color, title) + inner + '</section>'; }

  function stat(k, v, n, c) {
    return '<div class="stat" style="--c:' + c + '"><div class="k">' + esc(k) + '</div>' +
           '<div class="v">' + esc(String(v)) + '</div><div class="n">' + esc(n || '') + '</div></div>';
  }

  function statusTag(s) {
    var cls = s === 'جارية' ? 'ok' : s === 'ملغاة' ? 'bad' : s === 'منتهية' ? '' : 'info';
    return '<span class="tag ' + cls + '">' + esc(s || 'مجدولة') + '</span>';
  }
  function vehTag(s) {
    var cls = s === 'متاح' ? 'ok' : s === 'صيانة' ? 'warn' : s === 'متوقف' ? 'bad' : 'info';
    return '<span class="tag ' + cls + '">' + esc(s || 'متاح') + '</span>';
  }

  /* رقم موبايل كلينك اتصال مباشر — بيشتغل من موبايل أو تابلت له سيم */
  function telLink(phone) {
    if (!phone) return '—';
    return '<a class="tel-link" href="tel:' + esc(String(phone).replace(/[^\d+]/g, '')) + '">📞 ' + esc(phone) + '</a>';
  }

  /* ============================================================
     تقرير اليوم: المباريات وحساباتها والملاحظات في صفحة واحدة لكل يوم
     ============================================================ */

  var repDay = null;   /* اليوم المعروض في تقرير اليوم */

  /* اعتماد اليوم: المحاسب بيأكد إنه راجع المباريات والفلوس والملاحظات */
  function dayApproval(iso) {
    return M.dayReports(iso).filter(function (r) { return r.kind === 'approve'; })[0] || null;
  }

  /* اليوم المعتمد بيتقفل: ممنوع حد غير المالك يضيف أو يعدّل أو يمسح فلوسه
     (مباريات، تحصيل، مصروفات، بنزين، صيانة). البند المتأخر يتسجل بتاريخ النهارده. */
  AMB.onLogin = function () { try { updateBadges(); } catch (e) { } };
  /* الأوامر الصوتية (voice.js) بتستخدم نفس نموذج المهمة ونفس التحصيل — مفيش طريق تاني للحفظ */
  AMB.Dash = {
    editAssignment: editAssignment, collectNow: collectNow, collectPayment: collectPayment,
    dueAmount: dueAmount, paidAmount: paidAmount, payStatusOf: payStatusOf, billable: billable,
    sportDef: sportDef, SPORTS: SPORTS, PAY: PAY, PAY_METHODS: PAY_METHODS, Owner: Owner,
    money: money, go: go, isOwnerUser: isOwnerUser
  };

  S.lock = {
    locked: function (iso) { return !!dayApproval(iso); },
    bypass: function () { var me = AMB.Login && AMB.Login.current && AMB.Login.current(); return !me || !!me.owner; }
  };

  /* رصيد الخزنة أول اليوم وآخره وحركته — null لو اليوم قبل الرصيد الافتتاحي */
  function dayCash(day) {
    var op = M.cashOpening();
    var moves = M.cashMoves(day, day);
    var dIn = 0, dOut = 0;
    moves.forEach(function (x) { if (x.dir === 'in') dIn += x.amount; else dOut += x.amount; });
    var before = !!(op && day < op.date);
    var start = before ? null : (op && day === op.date ? Number(op.amount) || 0 : M.cashBalance(shiftDay(day, -1)));
    return { op: op, moves: moves, before: before, start: start, dIn: dIn, dOut: dOut,
             end: before ? null : start + dIn - dOut };
  }

  /* ملاحظات بتطلع لوحدها من بيانات اليوم: الحضور، البلاغات، والتحصيل */
  function autoNotes(day, jobs) {
    var st = S.settings(), out = [], t = AMB.today();
    var att = S.all('attendance');
    jobs.forEach(function (j) {
      if (j.status === 'ملغاة') return;
      var vn = M.venueName(j.venueId);
      var played = j.status === 'منتهية' || day < t;
      if (played) {
        var target = AMB.parseDay(j.date), tp = (j.time || '00:00').split(':');
        target.setHours(+tp[0], +tp[1] || 0, 0, 0);
        var mustBy = target.getTime() - (st.arriveBeforeMin || 30) * 60000;
        (j.crew || []).forEach(function (sid) {
          if (!M.countsAttendance(sid)) return;
          var recs = att.filter(function (r) { return r.assignmentId === j._id && r.staffId === sid; });
          var arrive = recs.filter(function (r) { return r.kind === 'arrive_venue'; })[0];
          if (!recs.length) out.push({ k: 'bad', t: M.staffName(sid) + ' ما سجّلش حضور في ' + vn });
          else if (arrive) {
            var late = Math.round((arrive.ts - mustBy) / 60000);
            if (late > (st.lateGraceMin || 15)) out.push({ k: 'warn', t: M.staffName(sid) + ' وصل ' + vn + ' متأخر ' + AMB.fmtMins(late) });
          }
        });
        if (Number(j.fee) > 0) {
          var ps = payStatusOf(j);
          if (ps === PAY.DRIVER) out.push({ k: 'warn', t: 'فلوس ' + vn + ' لسه مع ' + M.staffName(j.payTo) });
          else if (ps === PAY.NONE) out.push({ k: 'bad', t: 'فلوس ' + vn + ' لسه ما اتحصّلتش' });
          else if (ps === PAY.LATER) out.push({ k: 'info', t: 'فلوس ' + vn + ' مؤجلة' + (j.payDue ? ' لحد ' + AMB.fmtDayShort(j.payDue) : '') });
        }
      }
    });
    S.all('incidents').forEach(function (r) {
      if (!r.ts || AMB.toISODay(new Date(r.ts)) !== day) return;
      out.push({ k: r.kind === 'ملاحظة' ? 'info' : 'bad',
                 t: (r.kind === 'ملاحظة' ? 'ملاحظة' : 'بلاغ') + ' على ' + M.vehicleName(r.vehicleId) + ': ' +
                    (r.type ? r.type + ' — ' : '') + (r.description || '') });
    });
    return out;
  }

  function viewDay(host) {
    var t = AMB.today(), day = repDay || t;
    var all = M.assignmentsOn(day);
    var live = all.filter(function (a) { return a.status !== 'ملغاة'; });
    var nDone = live.filter(function (a) { return a.status === 'منتهية'; }).length;
    var nCancel = all.length - live.length;
    var A = M.dayAccount(day);
    var opCost = A.extra + A.fuelT + A.maintT + A.otherOut;
    var ap = dayApproval(day);
    var notes = M.dayReports(day).filter(function (r) { return r.kind !== 'approve'; });
    var autos = autoNotes(day, all);
    var C = dayCash(day);
    var R = M.cashStatement(day, day);

    var h = '<div class="print-head"><h2>' + esc(S.settings().company) + ' — تقرير اليوم</h2>' +
            '<p>' + esc(AMB.fmtDay(day)) + '</p></div>';

    h += '<div class="filters no-print">' +
      '<button class="btn sm" id="rdPrev">‹ اليوم اللي قبله</button>' +
      '<input type="date" id="rdPick" value="' + day + '">' +
      '<button class="btn sm" id="rdNext">اللي بعده ›</button>' +
      (day !== t ? '<button class="btn sm" id="rdToday">النهارده</button>' : '') +
      '<strong>' + esc(AMB.fmtDay(day)) + '</strong>' +
      (ap ? '<span class="tag ok dot">اتعتمد</span>'
          : (live.length && day < t ? '<span class="tag bad">لسه ما اتعتمدش</span>' : '')) +
      '<span class="spacer"></span>' +
      '<button class="btn sm" id="rdShare">📤 مشاركة</button>' +
      '<button class="btn sm" id="rdPrint">🖨 طباعة</button></div>';

    /* 1) الملخص */
    h += fsec(1, '#1d75d8', '🔢 ملخص اليوم', '<div class="grid g4">' +
      stat('عدد المباريات', live.length,
           (live.length ? (nDone === live.length ? 'كلها انتهت' : nDone + ' انتهت') : 'مفيش مباريات') +
           (nCancel ? ' · ' + nCancel + ' اتلغت' : ''), '#1d75d8') +
      stat('الإيراد المحصّل', fmoney(R.revenue),
           R.collectedJobs.length + ' تحصيل' + (R.otherIn ? ' · ' + fmoney(R.otherIn) + ' إيراد تاني' : ''), '#17864a') +
      stat('المصروفات', fmoney(R.expenses),
           'مكافآت ' + fmoney(R.crew) + (R.expenses - R.crew ? ' · تانية ' + fmoney(R.expenses - R.crew) : ''), '#a86300') +
      stat('صافي اليوم', fmoney(R.net), 'الإيراد − المصروفات', R.net >= 0 ? '#17864a' : '#c1121f') +
      '</div>');

    /* 2) المباريات */
    var mt;
    if (!all.length) {
      mt = '<div class="small muted">مفيش مباريات اليوم ده.</div>';
    } else {
      mt = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>الوقت</th><th>الملعب</th><th>السيارة</th><th>الطاقم</th><th>المبلغ</th><th>التحصيل</th><th>الصافي</th>' +
        '</tr></thead><tbody>' +
        all.map(function (j) {
          var off = j.status === 'ملغاة', c = M.jobCost(j), ic = sportIcon(j.sport);
          return '<tr data-job="' + j._id + '" style="cursor:pointer' + (off ? ';opacity:.5;text-decoration:line-through' : '') + '">' +
            '<td class="num nowrap">' + esc(AMB.fmtTime(j.time)) + '</td>' +
            '<td>' + (ic ? ic + ' ' : '') + esc(M.venueName(j.venueId)) + '</td>' +
            '<td class="small nowrap">' + esc(M.vehicleName(j.vehicleId)) + '</td>' +
            '<td class="small">' + esc((j.crew || []).map(function (s) { return M.staffName(s); }).join('، ') || '—') + '</td>' +
            '<td class="num nowrap">' + esc(fmoney(j.fee)) + '</td>' +
            '<td class="nowrap">' + (off ? statusTag(j.status) : Number(j.fee) > 0 ? payTag(j) : '<span class="muted">—</span>') + '</td>' +
            '<td class="num nowrap">' + (off ? '—' : '<strong style="color:' + (c.profit >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' +
              esc(fmoney(c.profit)) + '</strong>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += fsec(2, '#7b61ff', '⚽ مباريات اليوم', mt);

    /* 3) الحسابات والخزنة */
    var acc = dueLine(A) + '<div class="grid g2" style="gap:12px">' + stmtHtml(R, 'حساب اليوم') +
      '<div>';
    /* كل بند دخل أو خرج من الخزنة اليوم ده — والضغط عليه بيفتحه */
    var ins = C.moves.filter(function (x) { return x.dir === 'in'; });
    var outs = C.moves.filter(function (x) { return x.dir === 'out'; });
    function mvList(list, dir) {
      return '<ul class="mv-list">' + list.map(function (x) {
        return '<li data-mv="' + x.col + '|' + x.ref + '"><span>' + (CASH_IC[x.src] || '•') + ' ' + esc(x.label) + '</span>' +
          '<span class="num ' + dir + '">' + (dir === 'in' ? '+ ' : '− ') + esc(fmoney(x.amount)) + '</span></li>';
      }).join('') + '</ul>';
    }
    acc += '<div class="small muted" style="margin-bottom:4px">➕ اللي دخل الخزنة</div>' +
      (ins.length ? mvList(ins, 'in') : '<div class="small muted">مفيش فلوس دخلت اليوم ده.</div>') +
      '<div class="small muted" style="margin:10px 0 4px">➖ اللي خرج من الخزنة</div>' +
      (outs.length ? mvList(outs, 'out') : '<div class="small muted">مفيش حاجة خرجت اليوم ده.</div>') +
      '<button class="btn sm no-print" data-go="cash" style="margin-top:8px">تفاصيل الخزنة ←</button>' +
      '</div></div>';
    h += fsec(3, '#17864a', '💰 حسابات اليوم', acc);

    /* 4) الملاحظات */
    var nt = '';
    if (autos.length) {
      nt += '<ul class="auto-notes">' + autos.map(function (a) {
        return '<li class="' + a.k + '">' + esc(a.t) + '</li>';
      }).join('') + '</ul>';
    } else if (live.length) {
      nt += '<div class="small" style="color:var(--ok);margin-bottom:8px">✓ مفيش تأخير ولا بلاغات ولا فلوس متأخرة</div>';
    }
    if (notes.length) {
      nt += '<ul class="rep-list">' + notes.map(function (r) {
        return '<li class="rep-item"><div class="rep-item-b"><div class="rep-item-t">' + esc(AMB.fmtStamp(r._ts)) + '</div>' +
          (r.kind === 'voice'
            ? '<audio controls preload="none" src="' + esc(r.audio) + '"></audio>'
            : '<div class="rep-item-txt">' + esc(r.text) + '</div>') + '</div></li>';
      }).join('') + '</ul>';
    }
    nt += '<button class="btn sm no-print" id="rdNote" style="margin-top:8px">✎ اكتب ملاحظة أو سجّل صوت</button>';
    h += fsec(4, '#a86300', '📝 ملاحظات اليوم', nt);

    /* 5) الاعتماد */
    h += '<div class="note ' + (ap ? 'ok' : '') + ' no-print" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
      (ap ? '<span style="flex:1">✓ اليوم ده اتعتمد ' + esc(AMB.fmtStamp(ap._ts)) + (ap.by ? ' — ' + esc(ap.by) : '') + '</span>' +
            (isOwnerUser() ? '<button class="btn sm" id="rdUnapprove">إلغاء الاعتماد</button>' : '')
          : '<span style="flex:1">بعد ما تراجع المباريات والفلوس والملاحظات، اعتمد اليوم — ' +
              'أي يوم فيه مباريات وما اتعتمدش بيقفل باقي شاشات السيستم لحد ما يتعتمد.</span>' +
              '<button class="btn ok" id="rdApprove">✓ اعتماد اليوم</button>') +
      '</div>';

    host.innerHTML = h;

    host.querySelector('#rdPrev').onclick = function () { repDay = shiftDay(day, -1); render(); };
    host.querySelector('#rdNext').onclick = function () { repDay = shiftDay(day, 1); render(); };
    var rt = host.querySelector('#rdToday'); if (rt) rt.onclick = function () { repDay = null; render(); };
    host.querySelector('#rdPick').onchange = function () { repDay = this.value || null; render(); };
    host.querySelector('#rdPrint').onclick = function () { window.print(); };
    host.querySelector('#rdNote').onclick = function () { dayReport(day); };
    host.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });
    host.querySelectorAll('[data-job]').forEach(function (r) { r.onclick = function () { jobDetail(r.dataset.job); }; });
    host.querySelectorAll('[data-mv]').forEach(function (li) {
      li.style.cursor = 'pointer';
      li.onclick = function () {
        var p = li.dataset.mv.split('|');
        if (p[0] === 'assignments') jobDetail(p[1]);
        else if (p[0] === 'fuel') editFuel(p[1]);
        else if (p[0] === 'maintenance') editMaint(p[1]);
        else if (p[0] === 'cash') editCash(p[1]);
      };
    });
    var apb = host.querySelector('#rdApprove');
    if (apb) apb.onclick = function () {
      S.put('dayReports', { date: day, kind: 'approve', text: 'اعتماد اليوم', by: window.AMB_USER || '' });
      AMB.toast('✓ اتعتمد ' + AMB.fmtDay(day), 'ok');
    };
    var unb = host.querySelector('#rdUnapprove');
    if (unb) unb.onclick = function () {
      if (!isOwnerUser()) { AMB.toast('إلغاء الاعتماد للمالك بس', 'error'); return; }
      UI.confirm('إلغاء اعتماد ' + AMB.fmtDay(day) + '؟').then(function (ok) { if (ok) S.remove('dayReports', ap._id); });
    };

    /* ملخص مكتوب يتبعت على واتساب — من غير مبالغ لو القفل شغّال */
    host.querySelector('#rdShare').onclick = function () {
      var showMoney = !Owner.locked();
      var L = ['📋 تقرير ' + AMB.fmtDay(day),
               '⚽ عدد المباريات: ' + live.length + (nCancel ? ' (+ ' + nCancel + ' اتلغت)' : '')];
      live.forEach(function (j) {
        L.push('• ' + AMB.fmtTime(j.time) + ' ' + M.venueName(j.venueId) + (showMoney ? ' — ' + money(j.fee) : ''));
      });
      if (showMoney) {
        L.push('', '💰 الإيراد المحصّل: ' + money(R.revenue),
               '➖ مكافآت الطاقم: ' + money(R.crew));
        if (R.expenses - R.crew) L.push('➖ مصروفات تانية: ' + money(R.expenses - R.crew));
        L.push('✅ صافي اليوم: ' + money(R.net));
        if (R.withdraw) L.push('⇣ سحب المالك: ' + money(R.withdraw));
        if (!R.before) L.push('🏦 الخزنة آخر اليوم: ' + money(R.end));
      }
      if (autos.length) { L.push('', '📝 ملاحظات:'); autos.forEach(function (a) { L.push('- ' + a.t); }); }
      notes.filter(function (r) { return r.kind === 'text'; }).forEach(function (r) { L.push('- ' + r.text); });
      var text = L.join('\n');
      if (window.AndroidApp && AndroidApp.share) {
        AndroidApp.share(text);          /* تطبيق الأندرويد: قايمة المشاركة بتاعة الموبايل */
      } else if (navigator.share) {
        navigator.share({ text: text }).catch(function () { });
      } else {
        var done = function () { AMB.toast('اتنسخ الملخص — الصقه في واتساب', 'ok', 5000); };
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
          .then(done, function () { UI.modal({ title: 'ملخص اليوم', body: '<textarea rows="14" style="width:100%">' + esc(text) + '</textarea>',
                                               buttons: [{ spacer: true }, { text: 'إغلاق' }] }); });
      }
    };
  }

  /* ============================================================
     2) جدول المباريات
     ============================================================ */

  var calMonth = new Date();
  var schedMode = 'cal';
  /* فلاتر البحث: لحد ٣ أندية، ونطاق (تبعي / برة)، ومن تاريخ لتاريخ */
  var SCHED_MAX_VENUES = 3;
  var schedF = { venues: [], sport: '', status: '', period: '', scope: '', from: '', to: '' };
  function schedSearching() {
    var f = schedF;
    return !!(f.venues.length || f.sport || f.status || f.period || f.scope || f.from || f.to);
  }
  function schedReset() {
    schedF = { venues: [], sport: '', status: '', period: '', scope: '', from: '', to: '' };
  }
  var SCHED_PERIODS = [['past', 'فاتت'], ['upcoming', 'لسه جاية']];

  function viewSchedule(host) {
    var y = calMonth.getFullYear(), mo = calMonth.getMonth();
    var searching = schedSearching();

    var h = '<div class="filters no-print">';
    if (!searching) {
      h += '<button class="btn sm" id="prevM">‹ السابق</button>' +
        '<strong style="min-width:130px;text-align:center">' + AMB.AR_MONTHS[mo] + ' ' + y + '</strong>' +
        '<button class="btn sm" id="nextM">التالي ›</button>' +
        '<button class="btn sm" id="thisM">الشهر الحالي</button>' +
        '<div class="seg" style="margin:0;width:auto">' +
          '<button id="mCal" class="' + (schedMode === 'cal' ? 'on' : '') + '">تقويم</button>' +
          '<button id="mList" class="' + (schedMode === 'list' ? 'on' : '') + '">قائمة</button>' +
        '</div>';
    }
    var freeVenues = S.all('venues').filter(function (v) { return schedF.venues.indexOf(v._id) < 0; }).sort(byName);
    var full = schedF.venues.length >= SCHED_MAX_VENUES;
    h += schedF.venues.map(function (id) {
        return '<span class="fchip">' + esc(M.venueName(id)) + '<button data-vdel="' + id + '" title="شيل">✕</button></span>';
      }).join('') +
      '<select id="schVenue" style="max-width:190px"' + (full ? ' disabled' : '') + '>' +
        '<option value="">' + (full ? 'وصلت للحد الأقصى (' + SCHED_MAX_VENUES + ' أندية)'
                                    : schedF.venues.length ? '+ أضف نادي كمان' : '🔍 كل الأندية (اختار لحد ' + SCHED_MAX_VENUES + ')') + '</option>' +
        freeVenues.map(function (v) { return '<option value="' + v._id + '">' + esc(v.name) + '</option>'; }).join('') +
      '</select>' +
      '<select id="schScope" style="max-width:150px"><option value="">كل النطاقات</option>' +
      Object.keys(SCOPE_DEF).map(function (k) {
        return '<option value="' + k + '"' + (schedF.scope === k ? ' selected' : '') + '>' + SCOPE_DEF[k].icon + ' ' + esc(SCOPE_DEF[k].tagLabel) + '</option>';
      }).join('') + '</select>' +
      '<select id="schSport" style="max-width:160px"><option value="">كل الألعاب</option>' +
      SPORTS.map(function (s) {
        return '<option value="' + s.key + '"' + (schedF.sport === s.key ? ' selected' : '') + '>' + s.icon + ' ' + esc(s.label) + '</option>';
      }).join('') + '</select>' +
      '<select id="schStatus" style="max-width:140px"><option value="">كل الحالات</option>' +
      JOB_STATUS.map(function (s) {
        return '<option value="' + esc(s) + '"' + (schedF.status === s ? ' selected' : '') + '>' + esc(s) + '</option>';
      }).join('') + '</select>' +
      '<select id="schPeriod" style="max-width:140px"><option value="">كل المدة</option>' +
      SCHED_PERIODS.map(function (p) {
        return '<option value="' + p[0] + '"' + (schedF.period === p[0] ? ' selected' : '') + '>' + esc(p[1]) + '</option>';
      }).join('') + '</select>' +
      '<label for="schFrom">من</label><input type="date" id="schFrom" value="' + esc(schedF.from) + '">' +
      '<label for="schTo">إلى</label><input type="date" id="schTo" value="' + esc(schedF.to) + '">' +
      '<button class="btn sm" id="schMonth" title="من أول الشهر لآخره">هذا الشهر</button>' +
      (searching ? '<button class="btn sm" id="schClear">✕ مسح البحث</button>' : '') +
      '<span class="spacer"></span>';
    if (searching) {
      h += '<button class="btn sm" id="schPrint">🖨 طباعة</button>';
    } else {
      h += '<button class="btn sm" id="impSched">⤒ استيراد جدول</button>' +
           '<button class="btn sm" id="expSched">⤓ تصدير</button>';
    }
    h += '<button class="btn sm" id="addOld" title="مباراة فاتت ما اتسجلتش ولسه ما اتحصّلتش">🕘 مباراة قديمة</button>' +
      '<button class="btn pri sm" id="addJob">+ مهمة جديدة</button></div>';

    if (searching) {
      var periodLabel = { past: 'فاتت', upcoming: 'لسه جاية' }[schedF.period] || '';
      var title = 'نتائج البحث' +
        (schedF.venues.length ? ' — ' + schedF.venues.map(function (id) { return M.venueName(id); }).join(' + ') : '') +
        (schedF.scope ? ' — ' + SCOPE_DEF[schedF.scope].tagLabel : '') +
        (schedF.sport ? ' — ' + sportLabel(schedF.sport) : '') +
        (schedF.status ? ' — ' + schedF.status : '') +
        (periodLabel ? ' — ' + periodLabel : '') +
        (schedF.from || schedF.to ? ' — ' + (schedF.from ? 'من ' + AMB.fmtDay(schedF.from) : '') + (schedF.to ? ' إلى ' + AMB.fmtDay(schedF.to) : '') : '');
      h += '<div class="print-head"><h2>' + esc(title) + '</h2></div>';
      h += searchResultsHTML(schedF);
    } else {
      h += '<div class="print-head"><h2>جدول التأمين — ' + AMB.AR_MONTHS[mo] + ' ' + y + '</h2></div>';
      if (schedMode === 'cal') h += calendarHTML(y, mo);
      else h += listHTML(y, mo);
    }

    host.innerHTML = h;

    host.querySelector('#schVenue').onchange = function () {
      if (this.value && schedF.venues.length < SCHED_MAX_VENUES) schedF.venues.push(this.value);
      render();
    };
    host.querySelectorAll('[data-vdel]').forEach(function (b) {
      b.onclick = function () { schedF.venues = schedF.venues.filter(function (id) { return id !== b.dataset.vdel; }); render(); };
    });
    host.querySelector('#schScope').onchange = function () { schedF.scope = this.value; render(); };
    host.querySelector('#schSport').onchange = function () { schedF.sport = this.value; render(); };
    host.querySelector('#schStatus').onchange = function () { schedF.status = this.value; render(); };
    host.querySelector('#schPeriod').onchange = function () { schedF.period = this.value; render(); };
    function setRange() {
      var a = host.querySelector('#schFrom').value, b = host.querySelector('#schTo').value;
      if (a && b && a > b) { var t = a; a = b; b = t; }   /* لو اتكتبوا بالعكس */
      schedF.from = a; schedF.to = b; render();
    }
    host.querySelector('#schFrom').onchange = setRange;
    host.querySelector('#schTo').onchange = setRange;
    host.querySelector('#schMonth').onclick = function () {
      var n = new Date();
      schedF.from = AMB.toISODay(new Date(n.getFullYear(), n.getMonth(), 1));
      schedF.to = AMB.toISODay(new Date(n.getFullYear(), n.getMonth() + 1, 0));
      render();
    };
    var schClear = host.querySelector('#schClear');
    if (schClear) schClear.onclick = function () { schedReset(); render(); };
    var schPrint = host.querySelector('#schPrint');
    if (schPrint) schPrint.onclick = function () { window.print(); };

    var prevM = host.querySelector('#prevM');
    if (prevM) prevM.onclick = function () { calMonth = new Date(y, mo - 1, 1); render(); };
    var nextM = host.querySelector('#nextM');
    if (nextM) nextM.onclick = function () { calMonth = new Date(y, mo + 1, 1); render(); };
    var thisM = host.querySelector('#thisM');
    if (thisM) thisM.onclick = function () { calMonth = new Date(); render(); };
    var mCal = host.querySelector('#mCal');
    if (mCal) mCal.onclick = function () { schedMode = 'cal'; render(); };
    var mList = host.querySelector('#mList');
    if (mList) mList.onclick = function () { schedMode = 'list'; render(); };
    host.querySelector('#addJob').onclick = function () { editAssignment(null, AMB.today()); };
    host.querySelector('#addOld').onclick = function () { editAssignment(null, '', { legacy: true }); };
    var expSched = host.querySelector('#expSched');
    if (expSched) expSched.onclick = function () { exportSchedule(y, mo); };
    var impSched = host.querySelector('#impSched');
    if (impSched) impSched.onclick = importSchedule;

    host.querySelectorAll('[data-day]').forEach(function (d) {
      d.onclick = function (e) {
        if (e.target.closest('[data-job]')) return;
        daySheet(d.dataset.day);
      };
    });
    host.querySelectorAll('[data-job]').forEach(function (el) {
      el.onclick = function (e) { e.stopPropagation(); jobDetail(el.dataset.job); };
    });
    host.querySelectorAll('[data-jdel]').forEach(function (el) {
      el.onclick = function (e) { e.stopPropagation(); deleteAssignment(el.dataset.jdel); };
    });
  }

  /* ---------- شاشة اليوم ----------
     الضغط على يوم بيفتح كل مهامه — تختار منها اللي عايزه وتعدّله،
     بدل ما كان بيفتح «مهمة جديدة» على طول والمهام الزيادة مخفية. */
  function daySheet(iso) {
    var jobs = M.assignmentsOn(iso).slice().sort(function (a, b) {
      return String(a.time || '').localeCompare(String(b.time || ''));
    });

    function rows() {
      if (!jobs.length) {
        return '<div class="note">مفيش مهام في اليوم ده. اضغط «＋ مهمة جديدة» تحت عشان تضيف.</div>';
      }
      return '<div class="day-list">' + jobs.map(function (j) {
        var v = S.byId('vehicles', j.vehicleId);
        var crew = (j.crew || []).map(function (id) { return M.staffName(id); }).filter(Boolean);
        var ext = scopeOf(j) === 'external';
        var ic = sportIcon(j.sport);
        return '<button class="day-row' + (ext ? ' ext' : '') + '" data-pick="' + esc(j._id) + '">' +
            '<span class="day-row-bar" style="background:' + esc(v ? (v.color || '#888') : '#c1121f') + '"></span>' +
            '<span class="day-row-main">' +
              '<span class="day-row-top">' +
                '<span class="day-row-t">' + esc(AMB.fmtTime(j.time)) + '</span>' +
                '<span class="day-row-v">' + (ic ? esc(ic) + ' ' : '') + esc(M.venueName(j.venueId)) + '</span>' +
              '</span>' +
              '<span class="day-row-sub">' +
                (v ? esc(v.name) : '<span class="tag bad">لم تُسند</span>') +
                (crew.length ? ' · ' + esc(crew.join('، ')) : '') +
                (Number(j.fee) > 0 ? ' · ' + esc(fmoney(j.fee)) : '') +
              '</span>' +
            '</span>' +
            '<span class="day-row-end">' +
              (ext ? '<span class="tag warn" style="margin-inline-end:6px">🔓 برة</span>' : '') +
              statusTag(j.status) +
            '</span>' +
          '</button>';
      }).join('') + '</div>';
    }

    var repCount = M.dayReports(iso).length;

    var m = UI.modal({
      title: '▤ ' + AMB.fmtDay(iso) + (jobs.length ? ' — ' + jobs.length + ' مهمة' : ''),
      size: 'wide',
      body: rows(),
      buttons: [
        { text: '＋ مهمة جديدة', cls: 'pri', onClick: function () {
            setTimeout(function () { editAssignment(null, iso); }, 120); return true;
          } },
        { text: '📋 تقرير اليوم' + (repCount ? ' (' + repCount + ')' : ''), onClick: function () {
            setTimeout(function () { dayReport(iso); }, 120); return true;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ]
    });

    m.body.querySelectorAll('[data-pick]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.pick;
        m.close();
        setTimeout(function () { jobDetail(id); }, 120);
      };
    });
  }

  /* ---------- تقرير اليوم: ملاحظات مكتوبة وتسجيلات صوتية لكل يوم ----------
     مجموعة مستقلة تماماً (dayReports) — إضافة بحتة، مفيش أي لمس لبيانات
     المهام أو الحضور أو أي مجموعة موجودة. بتتزامن زي أي مجموعة تانية. */

  var REP_REC_MAX_SEC = 180;              /* أقصى مدة تسجيل — يحافظ على حجم القاعدة معقول */
  var REP_REC_MAX_CHARS = 4 * 1024 * 1024; /* أقصى حجم بعد الترميز (data URL) */

  function dayReport(iso) {
    var mic = { stream: null, recorder: null, chunks: [], timer: null, sec: 0, mimeType: '' };
    var pending = null;  /* تسجيل جاهز للمعاينة قبل الحفظ: { blob, url, sec } */
    var editingId = null; /* لو مش null، إحنا بنعدّل ملاحظة موجودة مش بنضيف واحدة جديدة */
    var m = null;

    function fmtSec(s) {
      var mm = Math.floor(s / 60), ss = s % 60;
      return mm + ':' + (ss < 10 ? '0' : '') + ss;
    }

    function cleanup() {
      if (mic.timer) { clearInterval(mic.timer); mic.timer = null; }
      if (mic.stream) { mic.stream.getTracks().forEach(function (t) { t.stop(); }); mic.stream = null; }
      if (mic.recorder && mic.recorder.state === 'recording') {
        try { mic.recorder.stop(); } catch (e) { }
      }
      if (pending) { try { URL.revokeObjectURL(pending.url); } catch (e) { } pending = null; }
    }

    function draw() {
      var entries = M.dayReports(iso).filter(function (r) { return r.kind !== 'approve'; }).reverse();  /* الأحدث فوق */

      var listHtml;
      if (!entries.length) {
        listHtml = '<div class="rep-empty">مفيش ملاحظات ولا تسجيلات لليوم ده لسه</div>';
      } else {
        listHtml = '<ul class="rep-list">' + entries.map(function (r) {
          var body = r.kind === 'voice'
            ? '<audio controls preload="none" src="' + esc(r.audio) + '"></audio>' +
              (r.durationSec ? '<div class="rep-item-t" style="margin-top:4px">🎙 ' + fmtSec(r.durationSec) + '</div>' : '')
            : '<div class="rep-item-txt">' + esc(r.text) + (r._edited ? ' <span class="small muted">(معدّلة)</span>' : '') + '</div>';
          return '<li class="rep-item">' +
              '<div class="rep-item-b">' +
                '<div class="rep-item-t">' + esc(AMB.fmtStamp(r._ts)) + '</div>' +
                body +
              '</div>' +
              (r.kind === 'text' ? '<button class="btn sm" data-repedit="' + esc(r._id) + '" title="تعديل">✎</button>' : '') +
              '<button class="btn sm danger" data-repdel="' + esc(r._id) + '" title="حذف">🗑</button>' +
            '</li>';
        }).join('') + '</ul>';
      }

      var isEditing = !!editingId;
      m.body.innerHTML =
        '<div class="rep-add">' +
          (isEditing ? '<div class="note warn" style="margin-bottom:8px">بتعدّل ملاحظة موجودة</div>' : '') +
          '<textarea id="_repTxt" placeholder="اكتب ملاحظة عن مهام اليوم…"></textarea>' +
          '<div class="rep-rec-row">' +
            '<button class="btn pri sm" id="_repTxtSave">' + (isEditing ? '💾 حفظ التعديل' : '💾 حفظ الملاحظة') + '</button>' +
            (isEditing ? '<button class="btn sm" id="_repTxtCancel">إلغاء التعديل</button>' : '') +
            '<span style="flex:1"></span>' +
            '<button type="button" class="rep-rec-btn" id="_repRecBtn"><span class="rep-rec-dot"></span> تسجيل صوتي</button>' +
          '</div>' +
          '<div id="_repRecArea"></div>' +
        '</div>' +
        listHtml;

      var taEl = m.body.querySelector('#_repTxt');
      if (isEditing) {
        var editingRec = S.byId('dayReports', editingId);
        taEl.value = editingRec ? editingRec.text : '';
        taEl.focus();
      }

      m.body.querySelector('#_repTxtSave').onclick = function () {
        var text = taEl.value.trim();
        if (!text) { AMB.toast('اكتب ملاحظة الأول', 'error'); return; }
        if (editingId) {
          var rec = S.byId('dayReports', editingId);
          if (!rec) { AMB.toast('الملاحظة دي اتمسحت من جهاز تاني', 'error'); editingId = null; draw(); return; }
          rec.text = text;
          rec._edited = true;
          S.put('dayReports', rec);
          AMB.toast('✓ اتحفظ التعديل', 'ok');
          editingId = null;
        } else {
          S.put('dayReports', { date: iso, kind: 'text', text: text });
          AMB.toast('✓ اتحفظت الملاحظة', 'ok');
        }
        draw();
      };

      var cancelBtn = m.body.querySelector('#_repTxtCancel');
      if (cancelBtn) cancelBtn.onclick = function () { editingId = null; draw(); };

      m.body.querySelectorAll('[data-repedit]').forEach(function (b) {
        b.onclick = function () { editingId = b.dataset.repedit; draw(); };
      });

      m.body.querySelectorAll('[data-repdel]').forEach(function (b) {
        b.onclick = function () {
          UI.confirm('حذف العنصر ده نهائياً؟', { danger: true }).then(function (ok) {
            if (ok) {
              if (editingId === b.dataset.repdel) editingId = null;
              S.remove('dayReports', b.dataset.repdel); draw();
            }
          });
        };
      });

      wireRecordButton();
    }

    function wireRecordButton() {
      var btn = m.body.querySelector('#_repRecBtn');
      var area = m.body.querySelector('#_repRecArea');
      if (!btn) return;

      if (!(navigator.mediaDevices && window.MediaRecorder)) {
        btn.disabled = true; btn.title = 'التسجيل الصوتي مش مدعوم على المتصفح ده';
        return;
      }

      btn.onclick = function () {
        if (pending) { AMB.toast('احفظ التسجيل الحالي أو ألغيه الأول', 'warn'); return; }
        if (mic.recorder && mic.recorder.state === 'recording') { mic.recorder.stop(); return; }
        startRecording(btn, area);
      };
    }

    function startRecording(btn, area) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        mic.stream = stream;
        mic.chunks = [];
        mic.sec = 0;

        var candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', ''];
        mic.mimeType = candidates.filter(function (t) {
          return !t || (window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(t));
        })[0];

        var rec = mic.mimeType ? new MediaRecorder(stream, { mimeType: mic.mimeType }) : new MediaRecorder(stream);
        mic.recorder = rec;

        rec.ondataavailable = function (e) { if (e.data && e.data.size) mic.chunks.push(e.data); };
        rec.onstop = function () {
          if (mic.timer) { clearInterval(mic.timer); mic.timer = null; }
          if (mic.stream) { mic.stream.getTracks().forEach(function (t) { t.stop(); }); mic.stream = null; }
          btn.classList.remove('on');
          btn.innerHTML = '<span class="rep-rec-dot"></span> تسجيل صوتي';
          var blob = new Blob(mic.chunks, { type: mic.mimeType || 'audio/webm' });
          showPreview(blob, mic.sec, area);
        };

        rec.start();
        btn.classList.add('on');
        btn.innerHTML = '<span class="rep-rec-dot"></span> إيقاف <span class="rep-rec-time" id="_repRecTime">0:00</span>';

        mic.timer = setInterval(function () {
          mic.sec++;
          var tEl = btn.querySelector('#_repRecTime');
          if (tEl) tEl.textContent = fmtSec(mic.sec);
          if (mic.sec >= REP_REC_MAX_SEC) rec.stop();
        }, 1000);

      }).catch(function () {
        AMB.toast('تعذر الوصول للمايك — تأكد من إذن المتصفح للموقع', 'error');
      });
    }

    function showPreview(blob, sec, area) {
      var url = URL.createObjectURL(blob);
      pending = { blob: blob, url: url, sec: sec };
      area.innerHTML =
        '<div class="rep-preview">' +
          '<audio controls src="' + url + '"></audio>' +
          '<span class="small muted">' + fmtSec(sec) + '</span>' +
          '<button class="btn sm pri" id="_repRecSave">💾 حفظ التسجيل</button>' +
          '<button class="btn sm" id="_repRecCancel">إلغاء</button>' +
        '</div>';

      area.querySelector('#_repRecCancel').onclick = function () {
        URL.revokeObjectURL(url); pending = null; area.innerHTML = '';
      };
      area.querySelector('#_repRecSave').onclick = function () {
        savePendingRecording(area);
      };
    }

    function savePendingRecording(area) {
      if (!pending) return;
      var p = pending;
      var reader = new FileReader();
      reader.onload = function () {
        var dataUrl = reader.result;
        if (dataUrl.length > REP_REC_MAX_CHARS) {
          AMB.toast('التسجيل كبير جداً — سجّل مدة أقصر', 'error');
          return;
        }
        S.put('dayReports', { date: iso, kind: 'voice', audio: dataUrl, durationSec: p.sec });
        try { URL.revokeObjectURL(p.url); } catch (e) { }
        pending = null;
        area.innerHTML = '';
        AMB.toast('✓ اتحفظ التسجيل', 'ok');
        draw();
      };
      reader.readAsDataURL(p.blob);
    }

    m = UI.modal({
      title: '📋 تقرير ' + AMB.fmtDay(iso),
      size: 'wide',
      dismissable: false,  /* عشان تسجيل صوتي جاري ما يتقفلش بضغطة برّه النافذة بالغلط */
      body: '',
      buttons: [{ spacer: true }, { text: 'إغلاق', onClick: function () { cleanup(); return true; } }],
      onClose: cleanup
    });
    draw();
  }

  function calendarHTML(y, mo) {
    var first = new Date(y, mo, 1);
    var start = new Date(y, mo, 1 - first.getDay());
    var t = AMB.today();

    var h = '<div class="card"><div class="cal">';
    AMB.AR_DAYS.forEach(function (d) { h += '<div class="dow">' + d + '</div>'; });

    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var iso = AMB.toISODay(d);
      var out = d.getMonth() !== mo;
      var jobs = M.assignmentsOn(iso);
      h += '<div class="day' + (out ? ' out' : '') + (iso === t ? ' now' : '') + '" data-day="' + iso + '" title="اضغط لإضافة مهمة">' +
           '<span class="dn">' + d.getDate() + '</span>';
      jobs.slice(0, 3).forEach(function (j) {
        var v = S.byId('vehicles', j.vehicleId);
        var ext = scopeOf(j) === 'external';
        var ic = sportIcon(j.sport);
        var cls = (j.status === 'منتهية' || j.status === 'ملغاة' ? ' done' : (j.status === 'جارية' ? ' live' : '')) +
                  (ext ? ' ext' : '');
        h += '<div class="ev' + cls + '" data-job="' + j._id + '" style="--c:' + esc(v ? (v.color || '#888') : '#c1121f') + '" ' +
             'title="' + esc((ic ? ic + ' ' : '') + M.venueName(j.venueId) + ' — ' + AMB.fmtTime(j.time) + ' — ' +
                             (v ? v.name : 'بدون سيارة') + (ext ? ' — برة' : '')) + '">' +
             (ic ? esc(ic) + ' ' : '') + esc(shortTime(j.time)) + ' ' + esc(M.venueName(j.venueId)) + '</div>';
      });
      if (jobs.length > 3) h += '<div class="more">+ ' + (jobs.length - 3) + ' أخرى</div>';
      /* الخانة كلها بتفتح شاشة اليوم، فالمهام الزيادة مبقتش مخفية */
      h += '</div>';
    }
    h += '</div></div>';
    return h;
  }

  function shortTime(t) {
    if (!t) return '';
    var p = t.split(':'), hh = +p[0];
    var s = hh < 12 ? 'ص' : 'م'; var h12 = hh % 12 || 12;
    return h12 + (p[1] !== '00' ? ':' + p[1] : '') + s;
  }

  function listHTML(y, mo) {
    var from = AMB.toISODay(new Date(y, mo, 1));
    var to = AMB.toISODay(new Date(y, mo + 1, 0));
    var jobs = M.assignmentsBetween(from, to);
    if (!jobs.length) return '<div class="card"><div class="card-b tight">' +
      UI.empty('▤', 'مفيش مهام في الشهر ده', 'اضغط «+ مهمة جديدة»') + '</div></div>';

    var h = '<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>اليوم</th><th>الوقت</th><th>الملعب</th><th>السيارة</th><th>الطاقم</th><th>المبلغ</th><th>التحصيل</th><th>الحالة</th><th>أضافها</th><th></th>' +
      '</tr></thead><tbody>';
    var lastDate = '';
    jobs.forEach(function (j) {
      var v = S.byId('vehicles', j.vehicleId);
      h += '<tr>' +
        '<td class="nowrap">' + (j.date !== lastDate ? esc(AMB.fmtDayShort(j.date)) : '<span class="muted">،،</span>') + '</td>' +
        '<td class="num nowrap">' + esc(AMB.fmtTime(j.time)) + '</td>' +
        '<td>' + esc(M.venueName(j.venueId)) + '</td>' +
        '<td class="nowrap">' + (v ? '<span class="swatch" style="background:' + esc(v.color) + '"></span>' + esc(v.name) : '<span class="tag bad">لم تُسند</span>') + '</td>' +
        '<td class="small">' + ((j.crew || []).map(function (id) { return esc(M.staffName(id)); }).join('، ') || '<span class="muted">—</span>') + '</td>' +
        '<td class="num nowrap">' + (j.fee ? esc(fmoney(j.fee)) : '—') + '</td>' +
        '<td class="nowrap">' + (Number(j.fee) > 0 && j.status !== 'ملغاة' ? payTag(j) : '<span class="muted">—</span>') + '</td>' +
        '<td>' + statusTag(j.status) + '</td>' +
        '<td class="small muted nowrap">' + esc(addedName(j) || '—') + '</td>' +
        '<td class="acts no-print nowrap"><button class="btn sm" data-job="' + j._id + '">تفاصيل</button> ' +
          '<button class="btn sm danger" data-jdel="' + j._id + '" title="حذف أو إلغاء">🗑</button></td>' +
      '</tr>';
      lastDate = j.date;
    });
    h += '</tbody></table></div></div>';
    return h;
  }

  /* بحث بالنادي و/أو اللعبة — عبر كل المباريات المسجلة من أي شهر، مش بس الشهر الحالي */
  function searchResultsHTML(f) {
    var t = AMB.today();
    var jobs = S.all('assignments').filter(function (j) {
      if (f.venues.length && f.venues.indexOf(j.venueId) < 0) return false;
      if (f.scope && scopeOf(j) !== f.scope) return false;
      if (f.sport && j.sport !== f.sport) return false;
      if (f.status && (j.status || 'مجدولة') !== f.status) return false;
      if (f.period === 'past' && !(j.date < t)) return false;
      if (f.period === 'upcoming' && !(j.date >= t)) return false;
      if (f.from && j.date < f.from) return false;
      if (f.to && j.date > f.to) return false;
      return true;
    }).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });

    if (!jobs.length) return '<div class="card"><div class="card-b tight">' +
      UI.empty('🔍', 'مفيش مباريات مطابقة', 'جرّب تغيّر شروط البحث') + '</div></div>';

    var h = '<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>التاريخ</th><th>الوقت</th><th>الملعب</th><th>السيارة</th><th>الطاقم</th><th>المبلغ</th><th>التحصيل</th><th>الحالة</th><th>أضافها</th><th></th>' +
      '</tr></thead><tbody>';
    jobs.forEach(function (j) {
      var v = S.byId('vehicles', j.vehicleId);
      var ic = sportIcon(j.sport);
      h += '<tr>' +
        '<td class="nowrap">' + esc(AMB.fmtDayShort(j.date)) + '</td>' +
        '<td class="num nowrap">' + esc(AMB.fmtTime(j.time)) + '</td>' +
        '<td>' + (ic ? esc(ic) + ' ' : '') + esc(M.venueName(j.venueId)) + '</td>' +
        '<td class="nowrap">' + (v ? '<span class="swatch" style="background:' + esc(v.color) + '"></span>' + esc(v.name) : '<span class="tag bad">لم تُسند</span>') + '</td>' +
        '<td class="small">' + ((j.crew || []).map(function (id) { return esc(M.staffName(id)); }).join('، ') || '<span class="muted">—</span>') + '</td>' +
        '<td class="num nowrap">' + (j.fee ? esc(fmoney(j.fee)) : '—') + '</td>' +
        '<td class="nowrap">' + (Number(j.fee) > 0 && j.status !== 'ملغاة' ? payTag(j) : '<span class="muted">—</span>') + '</td>' +
        '<td>' + statusTag(j.status) + '</td>' +
        '<td class="small muted nowrap">' + esc(addedName(j) || '—') + '</td>' +
        '<td class="acts no-print nowrap"><button class="btn sm" data-job="' + j._id + '">تفاصيل</button> ' +
          '<button class="btn sm danger" data-jdel="' + j._id + '" title="حذف أو إلغاء">🗑</button></td>' +
      '</tr>';
    });
    h += '</tbody></table></div>' +
      '<div class="card-b tight small muted no-print" style="padding:10px 16px">' + jobs.length + ' مباراة' +
      (f.scope ? '' : ' — تبعي ' + jobs.filter(function (j) { return scopeOf(j) === 'internal'; }).length +
                      ' · برة ' + jobs.filter(function (j) { return scopeOf(j) === 'external'; }).length) +
      '</div></div>';
    return h;
  }

  function exportSchedule(y, mo) {
    var from = AMB.toISODay(new Date(y, mo, 1));
    var to = AMB.toISODay(new Date(y, mo + 1, 0));
    /* لو القفل شغّال الجدول بيتصدّر من غير أعمدة الفلوس — عشان أي حد يقدر يطلعه */
    var locked = Owner.locked();
    var PAY_COLS = ['المبلغ', 'حالة التحصيل', 'طريقة الدفع', 'المستلم', 'الباقي', 'مكافآت الطاقم', 'الصافي'];
    var rows = [['اليوم', 'التاريخ', 'الوقت', 'الملعب', 'السيارة', 'الطاقم']
                .concat(locked ? [] : PAY_COLS, ['الحالة', 'ملاحظات'])];
    M.assignmentsBetween(from, to).forEach(function (j) {
      var d = AMB.parseDay(j.date);
      rows.push([
        AMB.AR_DAYS[d.getDay()], j.date, j.time, M.venueName(j.venueId), M.vehicleName(j.vehicleId),
        (j.crew || []).map(function (id) { return M.staffName(id); }).join(' / ')
      ].concat(locked ? [] : [
        j.fee || '', payStatusOf(j), j.payMethod || '',
        j.payTo ? M.staffName(j.payTo) : '', dueAmount(j),
        j.status === 'ملغاة' ? '' : M.jobCost(j).total, j.status === 'ملغاة' ? '' : M.jobCost(j).profit
      ], [j.status || 'مجدولة', j.notes || '']));
    });
    UI.downloadCSV('جدول-' + AMB.AR_MONTHS[mo] + '-' + y + '.csv', rows);
    AMB.toast(locked ? 'تم التصدير من غير المبالغ — البيانات المالية مقفولة' : 'تم التصدير — افتحه بالإكسل', 'ok', locked ? 6000 : undefined);
  }

  /* ============================================================
     التحصيل — فلوس كل مباراة اتدفعت ولا لأ
     ============================================================ */

  function payStatusOf(j) {
    var s = j.payStatus;
    return PAY_STATUS.indexOf(s) > -1 ? s : PAY.NONE;
  }

  /* المبلغ المحصّل فعلياً من المباراة */
  function paidAmount(j) {
    var st = payStatusOf(j);
    if (st === PAY.NONE || st === PAY.LATER) return 0;
    var a = Number(j.payAmount);
    return a > 0 ? a : (Number(j.fee) || 0);
  }

  /* الباقي على النادي */
  function dueAmount(j) {
    return Math.max(0, (Number(j.fee) || 0) - paidAmount(j));
  }

  function payTag(j, withAmount) {
    var st = payStatusOf(j);
    var cls = st === PAY.IN ? 'ok' : st === PAY.DRIVER ? 'warn' : st === PAY.LATER ? 'info' : 'bad';
    var txt = st;
    if (st === PAY.DRIVER && j.payTo) txt += ' ' + M.staffName(j.payTo);
    if (st === PAY.LATER && j.payDue) txt += ' حتى ' + AMB.fmtDayShort(j.payDue);
    if (withAmount && paidAmount(j) && paidAmount(j) !== (Number(j.fee) || 0)) {
      txt += ' (' + fnum(paidAmount(j), 0) + ' من ' + fnum(j.fee, 0) + ')';
    }
    return (j.legacy ? '<span class="tag" title="مباراة قديمة اتسجلت استثناء">🕘 قديمة</span> ' : '') +
      '<span class="tag ' + cls + ' dot">' + esc(txt) + '</span>';
  }

  /* المباريات اللي بتتحسب في الفلوس — الملغاة و اللي مبلغها صفر مالهاش لازمة */
  function billable(list) {
    return list.filter(function (j) { return j.status !== 'ملغاة' && (Number(j.fee) || 0) > 0; });
  }

  /* مباراة تُعتبر «مستحقة» بعد ما تعدّي — قبل كده هي متوقَّعة مش متأخرة */
  function isDue(j) {
    var t = AMB.today();
    if (j.date > t) return false;
    var st = payStatusOf(j);
    if (st === PAY.IN || st === PAY.DRIVER) return dueAmount(j) > 0;
    if (st === PAY.LATER) return !!(j.payDue && j.payDue < t);   // بس اللي عدّى الموعد المتفق عليه
    return true;
  }

  function payTotals(jobs) {
    var t = { fee: 0, collected: 0, withDriver: 0,
              due: 0, upcoming: 0, deferredFuture: 0,
              nDue: 0, nUpcoming: 0, nDriver: 0, nIn: 0, nLater: 0 };
    var today = AMB.today();
    billable(jobs).forEach(function (j) {
      var fee = Number(j.fee) || 0;
      var st = payStatusOf(j);
      t.fee += fee;
      if (st === PAY.IN) t.nIn++;
      else if (st === PAY.DRIVER) t.nDriver++;
      else if (st === PAY.LATER) t.nLater++;

      if (st === PAY.IN) t.collected += paidAmount(j);
      if (st === PAY.DRIVER) t.withDriver += paidAmount(j);

      var rem = dueAmount(j);
      if (!rem) return;
      if (isDue(j)) { t.due += rem; t.nDue++; }
      else { t.upcoming += rem; t.nUpcoming++; if (st === PAY.LATER) t.deferredFuture += rem; }
    });
    return t;
  }

  /* نافذة التحصيل السريع */
  function collectPayment(id, after) {
    var j = S.byId('assignments', id);
    if (!j || j._del) return;
    /* النافذة كلها مبالغ — بتتفتح من شاشات مش مقفولة، فلازم الرقم السري هنا */
    if (Owner.locked()) {
      Owner.unlock().then(function (ok) { if (ok) { render(); collectPayment(id, after); } });
      return;
    }
    var staff = S.all('staff').sort(byName);
    var cur = payStatusOf(j);
    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }

    var body =
      '<div class="row" style="margin-bottom:6px">' +
        '<div><div class="small muted">المباراة</div><strong>' + (sportIcon(j.sport) ? '<span class="sport-ic">' + sportIcon(j.sport) + '</span> ' + esc(sportLabel(j.sport)) + ' — ' : '') + esc(M.venueName(j.venueId)) + '</strong></div>' +
        '<div><div class="small muted">الموعد</div><strong>' + esc(AMB.fmtDayShort(j.date)) + ' — ' + esc(AMB.fmtTime(j.time)) + '</strong></div>' +
        '<div><div class="small muted">المبلغ المتفق عليه</div><strong>' + esc(fmoney(j.fee)) + '</strong></div>' +
      '</div>' +
      '<div class="field"><label>الحالة</label><div class="seg" id="_st" style="margin:0">' +
        PAY_STATUS.map(function (s) {
          return '<button type="button" data-s="' + esc(s) + '" class="' + (s === cur ? 'on' : '') + '">' + esc(s) + '</button>';
        }).join('') +
      '</div></div>' +
      '<div id="_paid">' +
        '<div class="row">' +
          F({ key: 'payMethod', label: 'طريقة الدفع', type: 'select', value: j.payMethod || 'كاش', options: PAY_METHODS }) +
          F({ key: 'payAmount', label: 'المبلغ المستلم (ج)', type: 'number', value: j.payAmount || j.fee || '', min: 0,
              hint: 'سيبه زي ما هو لو استلمت المبلغ كامل' }) +
          F({ key: 'payDate', label: 'تاريخ الاستلام', type: 'date', value: j.payDate || AMB.today() }) +
        '</div>' +
        '<div id="_who">' +
          F({ key: 'payTo', label: 'مين استلم الفلوس؟', type: 'select', value: j.payTo || '',
              options: [{ value: '', text: '— اختر —' }].concat(staff.map(function (s) {
                return { value: s._id, text: s.name + (s.role ? ' — ' + s.role : '') }; })) }) +
        '</div>' +
        '<div id="_ref">' +
          F({ key: 'payRef', label: 'رقم التحويل / الشيك', value: j.payRef, placeholder: 'اختياري — للرجوع إليه' }) +
        '</div>' +
      '</div>' +
      '<div id="_later">' +
        F({ key: 'payDue', label: 'النادي هيدفع في تاريخ', type: 'date', value: j.payDue || '',
            hint: 'النظام هينبهك لما الموعد يقرب أو يعدّي' }) +
      '</div>' +
      F({ key: 'payNotes', label: 'ملاحظات', value: j.payNotes, placeholder: 'مثلاً: اتفقنا مع أ. محمد على الدفع بعد الماتش الجاي' });

    var m = UI.modal({
      title: '₤ تحصيل مباراة', body: body,
      buttons: [
        { text: 'حفظ', cls: 'pri', keepOpen: true, onClick: function (api) {
            var d = UI.readForm(api.body, ids);
            var st = api.body.querySelector('#_st .on').dataset.s;

            if (st === PAY.DRIVER && !d.payTo) { AMB.toast('اختار مين استلم الفلوس', 'error'); return false; }
            if (st === PAY.LATER && !d.payDue) { AMB.toast('حدد تاريخ الدفع المتفق عليه', 'error'); return false; }

            j.payStatus = st;
            if (st === PAY.NONE) {
              j.payMethod = ''; j.payAmount = 0; j.payDate = ''; j.payTo = ''; j.payRef = ''; j.payDue = '';
            } else if (st === PAY.LATER) {
              j.payMethod = ''; j.payAmount = 0; j.payDate = ''; j.payTo = ''; j.payRef = '';
              j.payDue = d.payDue;
            } else {
              j.payMethod = d.payMethod;
              j.payAmount = Number(d.payAmount) || Number(j.fee) || 0;
              j.payDate = d.payDate || AMB.today();
              j.payTo = (st === PAY.DRIVER || d.payMethod === 'كاش') ? d.payTo : '';
              j.payRef = d.payRef;
              j.payDue = '';
            }
            j.payNotes = d.payNotes;
            S.put('assignments', j);
            api.close();
            AMB.toast('تم حفظ حالة التحصيل: ' + st, 'ok');
            if (after) after();
            return true;
          } },
        { spacer: true }, { text: 'إلغاء' }
      ]
    });

    function refresh() {
      var st = m.body.querySelector('#_st .on').dataset.s;
      var method = m.body.querySelector('#' + ids.payMethod.id).value;
      m.body.querySelector('#_paid').style.display = (st === PAY.IN || st === PAY.DRIVER) ? '' : 'none';
      m.body.querySelector('#_later').style.display = (st === PAY.LATER) ? '' : 'none';
      m.body.querySelector('#_who').style.display = (st === PAY.DRIVER || method === 'كاش') ? '' : 'none';
      m.body.querySelector('#_ref').style.display = (method === 'تحويل بنكي' || method === 'شيك' || method === 'انستاباي / محفظة') ? '' : 'none';
      if (st === PAY.DRIVER) m.body.querySelector('#' + ids.payMethod.id).value = 'كاش';
    }
    m.body.querySelectorAll('#_st button').forEach(function (b) {
      b.onclick = function () {
        m.body.querySelectorAll('#_st button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        /* السواق سلّم الفلوس: تاريخ دخولها الخزنة هو النهارده مش يوم ما استلمها من النادي */
        if (cur === PAY.DRIVER && b.dataset.s === PAY.IN) m.body.querySelector('#' + ids.payDate.id).value = AMB.today();
        refresh();
      };
    });
    m.body.querySelector('#' + ids.payMethod.id).onchange = refresh;
    refresh();
  }

  /* ---------- استيراد جدول المباريات ---------- */

  /* تطبيع الأسماء العربية عشان المطابقة تنجح رغم اختلاف الهمزات والتاء المربوطة */
  function normAr(s) {
    return String(s || '')
      .replace(/ـ/g, '')                 // تطويل
      .replace(/[ً-ْ]/g, '')        // تشكيل
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim().toLowerCase();
  }

  /* قارئ CSV بسيط يدعم الحقول بين علامات تنصيص */
  function parseCSVLine(line) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (q) {
        if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',' || c === '\t' || c === ';') { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out.map(function (x) { return x.trim(); });
  }

  function importSchedule() {
    var parsed = null;

    var body =
      '<div class="note">الصق سطور الجدول أو ارفع ملف CSV. كل سطر = مباراة واحدة، بالترتيب ده:' +
        '<div class="mono" style="margin-top:6px;font-size:.8rem">التاريخ , الوقت , النادي , المبلغ , ملاحظات</div>' +
        '<div class="small" style="margin-top:6px">مثال: <span class="mono">2026-09-04,17:00,الرحاب يد,1400</span>' +
        ' — التاريخ بصيغة سنة-شهر-يوم، والوقت بنظام 24 ساعة. المبلغ والملاحظات اختيارية.</div></div>' +
      '<div class="btn-row" style="margin-bottom:10px">' +
        '<button class="btn sm" id="_file">📄 ارفع ملف CSV</button>' +
        '<span class="spacer" style="flex:1"></span>' +
        '<button class="btn acc sm" id="_scan">تحليل ومعاينة</button>' +
      '</div>' +
      '<textarea id="_txt" rows="7" class="mono" dir="ltr" style="font-size:.8rem" ' +
        'placeholder="2026-08-29,16:30,سانتوس&#10;2026-09-04,17:00,الرحاب يد,1400"></textarea>' +
      '<div id="_prev"></div>';

    var m = UI.modal({
      title: '⤒ استيراد جدول المباريات', size: 'wide', body: body,
      buttons: [
        { text: 'استيراد', cls: 'pri', id: '_go', keepOpen: true, onClick: doImport },
        { spacer: true }, { text: 'إغلاق' }
      ]
    });

    var goBtn = m.foot.querySelector('#_go');
    goBtn.disabled = true;

    m.body.querySelector('#_file').onclick = function () {
      UI.pickFile('.csv,.txt,text/csv,text/plain').then(function (f) {
        if (!f) return;
        var fr = new FileReader();
        fr.onload = function () {
          m.body.querySelector('#_txt').value = String(fr.result).replace(/^﻿/, '');
          scan();
        };
        fr.readAsText(f, 'utf-8');
      });
    };
    m.body.querySelector('#_scan').onclick = scan;

    function scan() {
      var txt = m.body.querySelector('#_txt').value;
      var lines = txt.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
      var venues = S.all('venues');
      var existing = S.all('assignments');

      var ok = [], bad = [], newClubs = {};

      lines.forEach(function (line, idx) {
        var c = parseCSVLine(line);
        // تخطَّ سطر العناوين
        if (idx === 0 && /التاريخ|date/i.test(c[0])) return;
        if (c.length < 3) { bad.push({ line: line, why: 'السطر ناقص — محتاج على الأقل تاريخ ووقت ونادي' }); return; }

        var date = c[0], time = c[1], club = c[2];
        var fee = c[3] ? Number(String(c[3]).replace(/[^\d.]/g, '')) || 0 : 0;
        var note = c[4] || '';

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { bad.push({ line: line, why: 'صيغة التاريخ غلط (المطلوب 2026-09-04)' }); return; }
        var dt = AMB.parseDay(date);
        if (!dt || isNaN(dt.getTime())) { bad.push({ line: line, why: 'تاريخ غير موجود' }); return; }

        var tm = time.match(/^(\d{1,2}):(\d{2})$/);
        if (!tm || +tm[1] > 23 || +tm[2] > 59) { bad.push({ line: line, why: 'صيغة الوقت غلط (المطلوب 17:00)' }); return; }
        time = String(+tm[1]).padStart(2, '0') + ':' + tm[2];

        if (!club) { bad.push({ line: line, why: 'اسم النادي فاضي' }); return; }

        var venue = null, n = normAr(club);
        for (var i = 0; i < venues.length; i++) if (normAr(venues[i].name) === n) { venue = venues[i]; break; }
        if (!venue) newClubs[club] = true;

        var dup = existing.some(function (a) {
          return a.date === date && a.time === time && venue && a.venueId === venue._id;
        });

        ok.push({ date: date, time: time, club: club, venue: venue, fee: fee, note: note, dup: dup });
      });

      parsed = { ok: ok, bad: bad, newClubs: Object.keys(newClubs) };
      renderPreview();
    }

    function renderPreview() {
      var p = parsed, h = '';
      var fresh = p.ok.filter(function (r) { return !r.dup; });
      var dups = p.ok.length - fresh.length;

      h += '<h3 style="font-size:.95rem;margin:16px 0 8px">المعاينة</h3>';
      h += '<div class="grid g4" style="margin-bottom:12px">' +
        stat('هيتضاف', fresh.length, 'مباراة جديدة', '#17864a') +
        stat('موجود بالفعل', dups, dups ? 'هيتخطّى' : '', '#8b97a8') +
        stat('أندية جديدة', p.newClubs.length, p.newClubs.length ? 'هتتعمل تلقائياً' : '', '#a86300') +
        stat('سطور بها خطأ', p.bad.length, p.bad.length ? 'هتتجاهل' : 'مفيش', p.bad.length ? '#c1121f' : '#17864a') +
        '</div>';

      if (p.newClubs.length) {
        h += '<div class="note warn">الأندية دي مش موجودة عندك وهتتعمل جديدة: <strong>' +
          esc(p.newClubs.join('، ')) + '</strong><br>' +
          '<span class="small">هتتعمل من غير موقع على الخريطة — لازم تحدده بعدين من شاشة «الملاعب والأندية» ' +
          'عشان تسجيل الحضور يشتغل ليها.</span></div>';
      }

      if (p.bad.length) {
        h += '<div class="note bad"><strong>سطور هتتجاهل:</strong><ul style="margin:6px 0 0">' +
          p.bad.slice(0, 8).map(function (b) {
            return '<li class="small"><span class="mono">' + esc(b.line.slice(0, 60)) + '</span> — ' + esc(b.why) + '</li>';
          }).join('') +
          (p.bad.length > 8 ? '<li class="small">و ' + (p.bad.length - 8) + ' سطر آخر</li>' : '') +
          '</ul></div>';
      }

      if (fresh.length) {
        h += '<div class="tbl-wrap" style="max-height:260px;overflow-y:auto;border:1px solid var(--line);border-radius:9px">' +
          '<table class="tbl"><thead><tr><th>اليوم</th><th>الوقت</th><th>النادي</th><th>المبلغ</th></tr></thead><tbody>' +
          fresh.map(function (r) {
            return '<tr><td class="nowrap">' + esc(AMB.fmtDayShort(r.date)) + '</td>' +
              '<td class="num nowrap">' + esc(AMB.fmtTime(r.time)) + '</td>' +
              '<td>' + esc(r.club) + (r.venue ? '' : ' <span class="tag warn">جديد</span>') + '</td>' +
              '<td class="num nowrap">' + (r.fee ? esc(fmoney(r.fee)) : '<span class="muted">—</span>') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      } else if (!p.bad.length) {
        h += '<div class="note">مفيش حاجة جديدة تتضاف — كل المباريات دي موجودة عندك بالفعل.</div>';
      }

      m.body.querySelector('#_prev').innerHTML = h;
      goBtn.disabled = !fresh.length;
      goBtn.textContent = fresh.length ? 'استيراد ' + fresh.length + ' مباراة' : 'استيراد';
    }

    function doImport(api) {
      if (!parsed) { AMB.toast('اضغط «تحليل ومعاينة» الأول', 'warn'); return false; }
      var fresh = parsed.ok.filter(function (r) { return !r.dup; });
      if (!fresh.length) { AMB.toast('مفيش مباريات جديدة', 'warn'); return false; }

      /* اعمل الأندية الناقصة مرة واحدة */
      var made = {};
      fresh.forEach(function (r) {
        if (r.venue) return;
        var key = normAr(r.club);
        if (!made[key]) {
          made[key] = S.put('venues', {
            name: r.club, address: '', lat: null, lng: null,
            radius: 200, contact: '', phone: '', defaultFee: r.fee || 0, notes: 'أُضيف تلقائياً عند استيراد الجدول'
          });
        }
        r.venue = made[key];
      });

      fresh.forEach(function (r) {
        S.put('assignments', {
          date: r.date, time: r.time, duration: 120,
          venueId: r.venue._id, vehicleId: '', crew: [],
          fee: r.fee || r.venue.defaultFee || 0,
          status: 'مجدولة', notes: r.note,
          payStatus: PAY.NONE
        });
      });

      api.close();
      AMB.toast('تم استيراد ' + fresh.length + ' مباراة' +
                (Object.keys(made).length ? ' و' + Object.keys(made).length + ' نادي جديد' : ''), 'ok', 6000);

      /* اتنقل لشهر أول مباراة عشان يشوف النتيجة */
      var first = fresh.map(function (r) { return r.date; }).sort()[0];
      var d = AMB.parseDay(first);
      calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
      go('schedule');
      return true;
    }
  }

  /* ---------- محرّر المهمة ---------- */

  /* preset: قيم بتتحط في المهمة الجديدة (من الإضافة السريعة مثلاً) — {time, venueId} */
  function editAssignment(id, defaultDate, preset) {
    /* المهمة الجديدة بتبدأ من غير وقت — لازم يتختار، مش يتساب على افتراضي غلط */
    var rec = id ? Object.assign({}, S.byId('assignments', id)) : {
      date: defaultDate || AMB.today(), time: '', duration: 120,
      venueId: '', vehicleId: '', crew: [], fee: '', status: 'مجدولة', notes: '', sport: '', scope: 'internal'
    };
    /* مباراة قديمة ما اتسجلتش وقتها ولسه ما اتحصّلتش — استثناء: تاريخها بتختاره، خلصت،
       ومكافآتها مش بتتخصم من الخزنة. فلوسها بتدخل الخزنة يوم ما تتحصّل بس. */
    var legacy = !!(id ? rec.legacy : preset && preset.legacy);
    if (!id && legacy) { rec.legacy = true; rec.date = ''; rec.status = 'منتهية'; }
    if (!id && preset) {
      if (preset.time) rec.time = preset.time;
      if (preset.venueId) {
        rec.venueId = preset.venueId;
        var pv = S.byId('venues', preset.venueId);
        if (pv && pv.defaultFee) rec.fee = pv.defaultFee;
      }
      /* أمر صوتي: كل اللي اتفهم من الكلام بيتحط في النموذج، والنص الأصلي بيتحفظ مع المهمة */
      ['date', 'sport', 'vehicleId', 'fee', 'notes'].forEach(function (k) {
        if (preset[k] != null && preset[k] !== '') rec[k] = preset[k];
      });
      if (preset.crew && preset.crew.length) rec.crew = preset.crew.slice();
      if (preset.voice) rec.voice = preset.voice;
    }

    var venues = S.all('venues').sort(byOrder);   // بالأولوية اللي رتّبتها
    var vehicles = S.all('vehicles').sort(byName);
    var staff = S.all('staff').sort(byName);

    if (!venues.length) {
      AMB.toast('أضف الملاعب الأول من شاشة «الملاعب والأندية»', 'warn');
      go('venues'); return;
    }

    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }

    /* النموذج مقسوم لأقسام ملونة بالترتيب اللي الشغل بيمشي بيه */
    var body =
      (rec.voice ? '<div class="note info voice-note">🎤 <strong>الأمر الصوتي:</strong> «' + esc(rec.voice) + '»</div>' : '') +
      (legacy ? '<div class="note warn" style="margin-bottom:12px">🕘 <strong>مباراة قديمة — استثناء.</strong> ' +
        'اختار تاريخها الحقيقي. مش بتقفل ولا بتفتح اعتماد اليوم بتاعها، ومكافآت الطاقم ومصاريفها <strong>مش بتتخصم من الخزنة</strong> ' +
        '(معتبرة اتصرفت قبل كده). فلوسها هتظهر في «لم تُحصّل»، ولما تتحصّل بتدخل الخزنة يوم التحصيل.</div>' : '') +
      fsec(1, '#1d75d8', '📅 الموعد والمكان',
        '<div class="row">' +
          F({ key: 'date', label: 'التاريخ', type: 'date', value: rec.date, req: true }) +
          F({ key: 'time', label: 'وقت المباراة', type: 'time', value: rec.time, req: true }) +
          F({ key: 'duration', label: 'المدة (دقيقة)', type: 'number', value: rec.duration || 120, min: 30, step: 15 }) +
        '</div>' +
        '<div class="row">' +
          F({ key: 'venueId', label: 'الملعب / النادي', type: 'select', req: true, value: rec.venueId,
              options: [{ value: '', text: '— اختر —' }].concat(venues.map(function (v) {
                return { value: v._id, text: v.name + (v.lat == null ? '  ⚠ بدون موقع' : '') };
              })) }) +
          F({ key: 'sport', label: 'اللعبة', type: 'select', value: rec.sport || '', req: !id,
              options: [{ value: '', text: '— غير محدد —' }].concat(SPORTS.map(function (s) {
                return { value: s.key, text: s.icon + ' ' + s.label };
              })) }) +
          '<div class="field"><label>نطاق المهمة</label>' +
            '<button type="button" id="_scopeBtn" class="btn sm scope-internal">' +
              '<span id="_scopeIc">🔒</span> <span id="_scopeTxt">تبعي (داخلي)</span>' +
            '</button>' +
            '<div class="hint">تبعي = من نشاطنا. برة = خدمة لجهة خارجية.</div>' +
          '</div>' +
        '</div>') +
      fsec(2, '#7b61ff', '🚑 السيارة والطاقم',
        F({ key: 'vehicleId', label: 'السيارة', type: 'select', value: rec.vehicleId, req: !id && !legacy,
            options: [{ value: '', text: '— لم تُسند بعد —' }].concat(vehicles.map(function (v) {
              return { value: v._id, text: v.name + (v.status !== 'متاح' ? ' (' + v.status + ')' : '') };
            })) }) +
        F({ key: 'crew', label: 'الطاقم المكلَّف', type: 'checks', value: rec.crew || [], req: !id && !legacy,
            options: staff.slice().sort(byRoleThenName).map(function (s) {
              return { value: s._id, text: s.name, group: (ROLE_IC[s.role] || '👤') + ' ' + (s.role || 'بدون درجة') };
            }) }) +
        (staff.length ? '' : '<div class="note warn">مفيش أفراد مسجلين — ضيفهم من شاشة «المسعفين والسواقين» عشان تقدر تكلّفهم وتتابع حضورهم.</div>') +
        '<div id="_warn"></div>') +
      fsec(3, '#17864a', '💰 الحسابات',
        /* مبلغ المباراة مفتوح دايماً — اللي بيكلّف المهام بيكتبه حتى والقفل شغّال */
        '<div class="row">' +
          F({ key: 'fee', label: 'مبلغ المباراة (ج)', type: 'number', value: rec.fee, min: 0, step: 50, req: !id }) +
        '</div>' +
        '<div class="field"><label>مكافآت الطاقم والمصاريف' + (id ? '' : ' <span style="color:var(--bad)">*</span>') + '</label><div id="_acct"></div></div>' +
        (id ? '<div class="field"><label>التحصيل</label>' +
                '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;' +
                'background:var(--panel2);border:1px solid var(--line);border-radius:8px">' +
                payTag(rec, true) +
                (dueAmount(rec) ? '<span class="small">الباقي ' + esc(fmoney(dueAmount(rec))) + '</span>' : '') +
                '<span style="flex:1"></span>' +
                '<button type="button" class="btn sm acc" id="_pay">₤ تسجيل تحصيل</button></div></div>'
            : '')) +
      fsec(4, '#a86300', '📝 الحالة والملاحظات',
        '<div class="row">' +
          F({ key: 'status', label: 'الحالة', type: 'select', value: rec.status || 'مجدولة', options: JOB_STATUS }) +
        '</div>' +
        F({ key: 'notes', label: 'ملاحظات', type: 'textarea', value: rec.notes, rows: 2,
            placeholder: 'مثلاً: بوابة 3 — التواصل مع أ. محمد 010...' }));

    var btns = [
      { text: id ? 'حفظ التعديل' : 'إضافة المهمة', cls: 'pri', keepOpen: true, onClick: save }
    ];
    if (id) btns.push({ text: '🗑 حذف / إلغاء', cls: 'danger', onClick: function () {
      setTimeout(function () { deleteAssignment(id); }, 140);
    } });
    btns.push({ spacer: true });
    btns.push({ text: 'إغلاق' });

    var m = UI.modal({ title: (legacy ? '🕘 ' : '') + (id ? 'تعديل مهمة' : legacy ? 'مباراة قديمة (استثناء)' : 'مهمة جديدة'), body: body, buttons: btns });

    /* نطاق المهمة (تبعي/برة) — زرار تبديل بسيط، مش جوه نظام F()/readForm العادي
       عشان مش حقل نصي أو select، هو حالتين بس بشكل مرئي واضح. */
    var scope = scopeOf(rec);
    var scopeBtn = m.body.querySelector('#_scopeBtn');
    var scopeIc = m.body.querySelector('#_scopeIc');
    var scopeTxt = m.body.querySelector('#_scopeTxt');
    function paintScope() {
      var d = SCOPE_DEF[scope];
      scopeBtn.className = 'btn sm scope-' + scope;
      scopeIc.textContent = d.icon;
      scopeTxt.textContent = d.label;
    }
    paintScope();
    scopeBtn.onclick = function () {
      scope = scope === 'internal' ? 'external' : 'internal';
      paintScope();
    };

    /* تعبئة تلقائية لسعر الملعب الافتراضي */
    var venueSel = m.body.querySelector('#' + ids.venueId.id);
    var feeInp = m.body.querySelector('#' + ids.fee.id);
    venueSel.addEventListener('change', function () {
      var v = S.byId('venues', this.value);
      if (v && v.defaultFee && !feeInp.value) { feeInp.value = v.defaultFee; drawSum(); }
      checkWarn();
    });
    [ids.date.id, ids.time.id, ids.vehicleId.id].forEach(function (i) {
      m.body.querySelector('#' + i).addEventListener('change', checkWarn);
    });
    m.body.querySelector('#' + ids.crew.id).addEventListener('change', checkWarn);
    checkWarn();

    /* حساب المباراة: أجر كل فرد بيتكتب في المهمة نفسها وتقدر تعدّله، ومعاه أي مصاريف تانية.
       الأرقام بتتحط لوحدها من الإعدادات (حسب الوظيفة والرياضة) أول ما تختار الطاقم. */
    var payVals = Object.assign({}, rec.payCrew || {});
    var payTouched = {};
    var paySport = rec.sport || '';
    var extraVal = rec.payExtra || '', extraNote = rec.payExtraNote || '';
    var crewBox = m.body.querySelector('#' + ids.crew.id);
    var sportSel = m.body.querySelector('#' + ids.sport.id);
    var acct = m.body.querySelector('#_acct');

    function curCrew() {
      return Array.prototype.slice.call(crewBox.querySelectorAll('input:checked')).map(function (i) { return i.value; });
    }
    /* أجر كل فرد في الطاقم الحالي بس — اللي ما اتكتبلوش رقم بياخد الافتراضي */
    function crewPays() {
      var out = {};
      curCrew().forEach(function (sid) {
        var v = payVals[sid];
        out[sid] = v != null && v !== '' ? Number(v) || 0 : M.defaultPay(sid, sportSel.value);
      });
      return out;
    }

    /* مفتوح دايماً حتى والقفل شغّال — اللي بيكلّف المهمة يقدر يزوّد أجر حد منها */
    function drawAcct() {
      var pays = crewPays(), crew = curCrew();
      var h = '<div class="acct">';
      if (!crew.length) h += '<div class="small muted" style="margin-bottom:8px">اختار الطاقم الأول — مكافأة كل فرد هتظهر هنا.</div>';
      crew.forEach(function (sid) {
        var s = S.byId('staff', sid) || {};
        var def = M.defaultPay(sid, sportSel.value);
        h += '<div class="acct-row"><span class="grow">' + esc(s.name || '—') +
               ' <span class="muted small">' + esc(s.role || '') + '</span>' +
               (pays[sid] !== def ? ' <span class="muted small">(الافتراضي ' + esc(money(def)) + ')</span>' : '') + '</span>' +
             '<input type="number" min="0" step="10" data-pay="' + esc(sid) + '" value="' + esc(pays[sid]) + '"></div>';
      });
      h += '<div class="acct-row"><span class="grow">مصاريف تانية للمباراة</span>' +
             '<input type="number" min="0" step="10" id="_xAmt" value="' + esc(extraVal) + '" placeholder="0"></div>' +
           '<input type="text" id="_xNote" value="' + esc(extraNote) + '" placeholder="سببها — مواصلات، أكل، كارتة... (اختياري)">' +
           '<div class="acct-sum" id="_acctSum"></div></div>';
      acct.innerHTML = h;
      acct.querySelectorAll('[data-pay]').forEach(function (i) {
        i.addEventListener('input', function () { payVals[i.dataset.pay] = i.value; payTouched[i.dataset.pay] = 1; drawSum(); });
      });
      acct.querySelector('#_xAmt').addEventListener('input', function () { extraVal = this.value; drawSum(); });
      acct.querySelector('#_xNote').addEventListener('input', function () { extraNote = this.value; });
      drawSum();
    }

    function drawSum() {
      var box = acct.querySelector('#_acctSum');
      if (!box) return;
      var pays = crewPays(), crewT = 0;
      Object.keys(pays).forEach(function (k) { crewT += pays[k]; });
      var x = Number(extraVal) || 0;
      var fee = Number(feeInp.value) || 0;
      var profit = fee - crewT - x;
      box.innerHTML = 'المبلغ ' + esc(money(fee)) + ' − الطاقم ' + esc(money(crewT)) +
        (x ? ' − مصاريف ' + esc(money(x)) : '') + ' = ' +
        '<strong style="color:' + (profit >= 0 ? 'var(--ok)' : 'var(--bad)') + '">الصافي ' + esc(money(profit)) + '</strong>';
    }

    crewBox.addEventListener('change', drawAcct);
    sportSel.addEventListener('change', function () {
      /* الأرقام اللي كانت هي الافتراضي بتاع الرياضة القديمة بتتغير للجديدة — اللي اتكتب بالإيد بيفضل */
      Object.keys(payVals).forEach(function (sid) {
        if (!payTouched[sid] && Number(payVals[sid]) === M.defaultPay(sid, paySport)) delete payVals[sid];
      });
      paySport = sportSel.value;
      drawAcct();
    });
    m.body.addEventListener('input', function (e) { if (ids.fee && e.target.id === ids.fee.id) drawSum(); });
    /* أول ما الخانة الناقصة تتملي، العلامة الحمرا بتتشال */
    ['input', 'change'].forEach(function (ev) {
      m.body.addEventListener(ev, function (e) {
        var f = e.target.closest && e.target.closest('.field.invalid');
        if (f) f.classList.remove('invalid');
      });
    });
    drawAcct();
    /* الأمر الصوتي بيدوس «إضافة» لوحده: لو في ناقص بيتعلّم بالأحمر، ولو كامل بتطلع نافذة تأكيد المبلغ */
    if (!id && preset && preset.autoSave) setTimeout(function () { save(m); }, 300);

    var payBtn = m.body.querySelector('#_pay');
    if (payBtn) payBtn.onclick = function () {
      /* احفظ المبلغ الحالي الأول عشان نافذة التحصيل تشوفه */
      var d = collect();
      Object.assign(rec, d);
      if (!S.put('assignments', rec)) return;
      m.close();
      setTimeout(function () { collectPayment(id, function () { editAssignment(id); }); }, 140);
    };

    function collect() {
      var d = UI.readForm(m.body, ids);
      d.fee = d.fee === '' || d.fee == null ? 0 : Number(d.fee);
      d.duration = Number(d.duration) || 120;
      d.scope = scope;
      if (legacy) d.legacy = true;
      /* بيتحسب حتى والقفل شغّال — اللي مكتوب بيفضل، والجديد في الطاقم بياخد الافتراضي */
      if (acct) {
        d.payCrew = crewPays();
        d.payExtra = Number(extraVal) || 0;
        d.payExtraNote = String(extraNote || '').trim();
      }
      return d;
    }

    function checkWarn() {
      var d = collect(); d._id = id;
      var w = '';
      var cv = M.conflicts(d);
      if (cv.length) {
        w += '<div class="note bad">⚠ <strong>تعارض سيارة:</strong> ' + esc(M.vehicleName(d.vehicleId)) +
             ' مكلَّفة كمان بـ ' + cv.map(function (a) { return esc(M.venueName(a.venueId) + ' ' + AMB.fmtTime(a.time)); }).join('، ') + '</div>';
      }
      var cc = M.crewConflicts(d);
      if (cc.length) {
        var names = {};
        cc.forEach(function (c) { c.staff.forEach(function (s) { names[M.staffName(s)] = 1; }); });
        w += '<div class="note warn">⚠ <strong>تعارض طاقم:</strong> ' + esc(Object.keys(names).join('، ')) + ' مكلَّفين في نفس الوقت بمهمة تانية.</div>';
      }
      var vn = S.byId('venues', d.venueId);
      if (vn && vn.lat == null) {
        w += '<div class="note warn">📍 ملعب <strong>' + esc(vn.name) + '</strong> لسه من غير موقع — تسجيل الحضور بالموقع مش هيشتغل. ' +
             '<button class="btn sm" id="_setloc" style="margin-top:6px">حدد موقعه دلوقتي</button></div>';
      }
      m.body.querySelector('#_warn').innerHTML = w;
      var sl = m.body.querySelector('#_setloc');
      if (sl) sl.onclick = function () {
        UI.pickLocation({ title: 'موقع ' + vn.name, label: vn.name, radius: vn.radius || 200,
          others: S.all('venues').filter(function (x) { return x.lat != null; })
        }).then(function (r) {
          if (!r) return;
          vn.lat = r.lat; vn.lng = r.lng; vn.radius = r.radius;
          S.put('venues', vn); AMB.toast('تم حفظ موقع ' + vn.name, 'ok'); checkWarn();
        });
      };
    }

    /* البيانات الأساسية: التاريخ والوقت والملعب دايماً، والمهمة الجديدة كمان
       لازم يبقى لها سيارة ومبلغ مباراة (صفر مقبول لو اتكتب بالإيد) */
    function missing() {
      var d = collect(), out = [];
      function need(key, label, empty) { if (empty) out.push({ key: key, label: label }); }
      need('date', 'التاريخ', !d.date);
      need('time', 'الوقت', !d.time);
      need('venueId', 'الملعب', !d.venueId);
      if (!id) {
        need('sport', 'اللعبة', !d.sport);
        /* القديمة ممكن ما نعرفش سيارتها ولا طاقمها */
        if (!legacy) need('vehicleId', 'السيارة', !d.vehicleId);
        if (!legacy) need('crew', 'الطاقم', !(d.crew || []).length);
        if (legacy && d.date && d.date > AMB.today()) out.push({ key: 'date', label: 'تاريخ قديم (مش بعد النهارده)' });
        need('fee', 'مبلغ المباراة', feeInp.value.trim() === '');
        /* مكافأة كل فرد لازم تكون مكتوبة (صفر مقبول لو اتكتب بالإيد) */
        var emptyPay = Array.prototype.some.call(acct.querySelectorAll('[data-pay]'), function (i) { return i.value.trim() === ''; });
        if ((d.crew || []).length && emptyPay) out.push({ label: 'مكافأة الطاقم', el: acct });
      }
      return out;
    }

    function save(api) {
      m.body.querySelectorAll('.field.invalid').forEach(function (f) { f.classList.remove('invalid'); });
      var miss = missing();
      if (miss.length) {
        miss.forEach(function (x) {
          var el = x.el || m.body.querySelector('#' + ids[x.key].id);
          var f = el && el.closest('.field');
          if (f) f.classList.add('invalid');
        });
        var first = m.body.querySelector('.field.invalid');
        if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
        AMB.toast('كمّل البيانات الأساسية الأول: ' + miss.map(function (x) { return x.label; }).join('، '), 'error', 5000);
        return false;
      }
      var d = collect();
      if (!id) { confirmFee(d, api); return false; }
      commit(d, api);
      return true;
    }

    function commit(d, api) {
      Object.assign(rec, d);
      if (!S.put('assignments', rec)) return;
      api.close();
      AMB.toast(id ? 'تم حفظ التعديل' : 'تمت إضافة المهمة', 'ok');
      if (!id && preset && preset.onSaved) { try { preset.onSaved(rec); } catch (e) { } }
    }

    /* المهمة الجديدة ما بتتضافش غير بعد ما مبلغ المباراة يتأكد صراحةً */
    function confirmFee(d, api) {
      var pays = d.payCrew || {}, crewT = 0;
      Object.keys(pays).forEach(function (k) { crewT += pays[k]; });
      var x = Number(d.payExtra) || 0, net = d.fee - crewT - x;
      function row(k, v) { return '<div class="kv"><span class="k">' + k + '</span><span class="v">' + esc(v) + '</span></div>'; }
      UI.modal({
        title: '✓ تأكيد مبلغ المباراة', size: 'narrow',
        body: '<div class="confirm-fee">' + esc(money(d.fee)) + '</div>' +
          '<p class="small muted center" style="margin-top:0">اتأكد إن ده المبلغ المتفق عليه مع ' + esc(M.venueName(d.venueId)) + '.</p>' +
          '<div class="day-sum">' +
            row('الملعب', M.venueName(d.venueId)) +
            row('الموعد', AMB.fmtDayShort(d.date) + ' — ' + AMB.fmtTime(d.time)) +
            row('السيارة', M.vehicleName(d.vehicleId)) +
            kvLine('مبلغ المباراة', d.fee, '+', '', true) +
            kvLine('مكافآت الطاقم (' + Object.keys(pays).length + ')', crewT, '−', '', true) +
            (x ? kvLine('مصاريف تانية', x, '−', '', true) : '') +
            '<div class="kv total"><span class="k">صافي المباراة</span><span class="v" style="color:' +
              (net >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + esc(money(net)) + '</span></div>' +
          '</div>',
        buttons: [
          { text: '✓ المبلغ مظبوط — أضف المهمة', cls: 'pri', onClick: function () { commit(d, api); } },
          { spacer: true }, { text: 'رجوع للتعديل' }
        ]
      });
    }
  }

  /* ---------- حذف / إلغاء مهمة ---------- */

  function deleteAssignment(id, after) {
    var j = S.byId('assignments', id);
    if (!j || j._del) return;

    var att = M.attendanceFor(id);
    var paid = paidAmount(j);
    var label = M.venueName(j.venueId) + ' — ' + AMB.fmtDayShort(j.date) + ' ' + AMB.fmtTime(j.time);

    var warn = '';
    if (att.length) {
      warn += '<div class="note warn">⚠ فيه <strong>' + att.length + ' تسجيل حضور</strong> مربوط بالمباراة دي. ' +
              'الحذف النهائي هيمسحهم معاها.</div>';
    }
    if (paid) {
      warn += '<div class="note bad">⚠ المباراة دي متسجّل عليها <strong>تحصيل ' + esc(fmoney(paid)) + '</strong>. ' +
              'متمسحهاش لو الفلوس اتقبضت فعلاً — الأصح تخليها موجودة.</div>';
    }

    var body =
      '<p style="margin:0 0 4px">المباراة: <strong>' + esc(label) + '</strong></p>' +
      '<p class="small muted">' + (Number(j.fee) ? esc(fmoney(j.fee)) : 'بدون مبلغ') + ' · ' + esc(j.status || 'مجدولة') + '</p>' +
      warn +
      '<div style="display:grid;gap:10px;margin-top:14px">' +
        '<button class="btn" id="_cancel" style="text-align:start;padding:13px 15px;height:auto">' +
          '<div><strong>إلغاء المباراة</strong>' +
          '<div class="small muted" style="font-weight:400;margin-top:3px">المباراة كانت حقيقية بس اتلغت. ' +
          'هتفضل في السجل والتقويم بعلامة «ملغاة»، ومش هتتحسب في الفلوس.</div></div></button>' +
        '<button class="btn danger" id="_wipe" style="text-align:start;padding:13px 15px;height:auto">' +
          '<div><strong>حذف نهائي</strong>' +
          '<div class="small muted" style="font-weight:400;margin-top:3px">المباراة دي اتكتبت غلط ومكانش المفروض تتسجّل أصلاً. ' +
          'هتختفي تماماً من كل الشاشات والتقارير، ومفيش رجوع.</div></div></button>' +
      '</div>';

    var m = UI.modal({
      title: 'حذف أو إلغاء مباراة', body: body,
      buttons: [{ spacer: true }, { text: 'رجوع' }]
    });

    m.body.querySelector('#_cancel').onclick = function () {
      j.status = 'ملغاة';
      S.put('assignments', j);
      m.close();
      AMB.toast('تم إلغاء المباراة — فاضلة في السجل', 'ok');
      if (after) after();
    };

    m.body.querySelector('#_wipe').onclick = function () {
      m.close();
      setTimeout(function () {
        UI.confirm('حذف « ' + label + ' » نهائياً؟', {
          title: '🗑 حذف نهائي', danger: true, yes: 'أيوه، امسحها خالص',
          detail: (att.length ? att.length + ' تسجيل حضور هيتمسحوا معاها. ' : '') +
                  'مفيش تراجع بعد كده — إلا لو عندك نسخة احتياطية.'
        }).then(function (ok) {
          if (!ok) return;
          att.forEach(function (r) { S.remove('attendance', r._id); });
          S.remove('assignments', id);
          AMB.toast('تم الحذف النهائي', 'ok');
          if (after) after();
        });
      }, 140);
    };
  }

  /* ---------- تفاصيل المهمة ---------- */

  /* مين أضاف المباراة: من السجل نفسه (من v55)، وللقديم من سجل التعديلات */
  var addIdx = null, addIdxN = -1;
  function addedBy(j) {
    if (j.cBy) return { by: j.cBy, at: j.cAt || 0 };
    var aud = S.all('audit');
    if (!addIdx || addIdxN !== aud.length) {
      addIdx = {}; addIdxN = aud.length;
      aud.forEach(function (x) {
        if (x.a !== 'add' || x.c !== 'assignments' || !x.r) return;
        if (!addIdx[x.r] || x.at < addIdx[x.r].at) addIdx[x.r] = { by: x.dn || '', at: x.at };
      });
    }
    return addIdx[j._id] || null;
  }
  function addedName(j) { var a = addedBy(j); return a ? String(a.by).split(' — ')[0] : ''; }
  function addedByHtml(j) {
    var a = addedBy(j);
    return '<div class="small muted" style="margin-top:8px">✚ ' + (a
      ? 'أضافها: <strong style="color:var(--ink)">' + esc(String(a.by).split(' — ')[0]) + '</strong>' +
        (a.at ? ' · ' + esc(AMB.fmtStamp(a.at)) : '') + (a.bulk ? ' (استيراد)' : '') +
        (a.at && AMB.toISODay(new Date(a.at)) > j.date ? ' <span class="tag warn late-tag">اتسجلت بعد يومها</span>' : '')
      : 'مين أضافها: مش معروف (اتضافت قبل ما السجل يبدأ أو أقدم من ٩٠ يوم)') + '</div>';
  }

  function jobDetail(id) {
    var j = S.byId('assignments', id);
    if (!j || j._del) { AMB.toast('المهمة غير موجودة', 'error'); return; }
    var venue = M.venue(j.venueId);
    var att = M.attendanceFor(id);
    var st = S.settings();

    var jExt = scopeOf(j) === 'external';
    var jSport = sportDef(j.sport);

    /* 1) الموعد والمكان */
    var h = fsec(1, '#1d75d8', '📅 الموعد والمكان',
      '<div class="row" style="margin-bottom:8px">' +
        '<div><div class="small muted">الملعب</div><div style="font-weight:700;font-size:1.05rem">' + esc(M.venueName(j.venueId)) + '</div></div>' +
        '<div><div class="small muted">الموعد</div><div style="font-weight:700">' + esc(AMB.fmtDayShort(j.date)) + ' — ' + esc(AMB.fmtTime(j.time)) + '</div></div>' +
        (jSport ? '<div><div class="small muted">الرياضة</div><div style="font-weight:700">' + esc(jSport.icon) + ' ' + esc(jSport.label) + '</div></div>' : '') +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' + statusTag(j.status) +
        (jExt ? '<span class="tag warn">🔓 برة — خدمة خارجية</span>' : '') +
        (j.notes ? '<span class="small muted">' + esc(j.notes) + '</span>' : '') + '</div>' +
      addedByHtml(j));

    /* 3) الحسابات — بتتعرض بعد الطاقم: المبلغ، أجر كل فرد، المصاريف، والربح.
       مفتوحة حتى والقفل شغّال، زي نموذج المهمة بالظبط */
    var acctH;
    if (j.status === 'ملغاة') {
      acctH = '<div class="small muted">المهمة ملغاة — مش داخلة في الحسابات.</div>';
    } else {
      var jc = M.jobCost(j);
      acctH = '<div class="day-sum" style="margin-top:0">' +
        kvLine('مبلغ المباراة', Number(j.fee) || 0, '+', '', true) +
        (j.crew || []).map(function (sid) {
          var sf = S.byId('staff', sid);
          return kvLine(esc(M.staffName(sid)) + (sf && sf.role ? ' <span class="muted small">' + esc(sf.role) + '</span>' : ''),
                        M.payOf(j, sid), '−', '', true);
        }).join('') +
        (jc.extra ? kvLine('مصاريف تانية' + (j.payExtraNote ? ' <span class="muted small">' + esc(j.payExtraNote) + '</span>' : ''),
                           jc.extra, '−', '', true) : '') +
        '<div class="kv total"><span class="k">صافي المباراة</span><span class="v" style="color:' +
          (jc.profit >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + esc(money(jc.profit)) + '</span></div></div>';
      if (Number(j.fee) > 0) {
        acctH += '<div style="margin-top:10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<span class="small muted">التحصيل:</span>' + payTag(j, true) +
          (j.payNotes ? '<span class="small muted">' + esc(j.payNotes) + '</span>' : '') + '</div>';
      }
    }

    /* 2) السيارة والطاقم وحالة الحضور */
    h += fsecOpen(2, '#7b61ff', '🚑 السيارة والطاقم') +
         '<div style="margin-bottom:10px"><span class="small muted">السيارة: </span><strong>' + esc(M.vehicleName(j.vehicleId)) + '</strong></div>';
    if (!(j.crew || []).length) {
      h += '<div class="note warn">مفيش طاقم مكلَّف بالمهمة دي.</div>';
    } else {
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الفرد</th>' +
           CHECKS.map(function (c) { return '<th>' + c.ic + ' ' + esc(c.t) + '</th>'; }).join('') +
           '</tr></thead><tbody>';
      j.crew.forEach(function (sid) {
        h += '<tr><td><strong>' + esc(M.staffName(sid)) + '</strong></td>';
        CHECKS.forEach(function (c) {
          var r = att.filter(function (a) { return a.staffId === sid && a.kind === c.k; })[0];
          if (!r) h += '<td class="muted">—</td>';
          else {
            h += '<td class="num nowrap">' + esc(AMB.fmtClock(r.ts)) +
                 (r.valid === false ? ' <span class="tag bad" title="سُجّل على بُعد ' + esc(AMB.fmtDistance(r.distance)) + '">خارج النطاق</span>' : '') +
                 (r.method === 'يدوي' ? ' <span class="tag warn">يدوي</span>' : '') + '</td>';
          }
        });
        h += '</tr>';
      });
      h += '</tbody></table></div>';

      /* تحليل التأخير */
      var arrivals = att.filter(function (a) { return a.kind === 'arrive_venue'; });
      if (arrivals.length) {
        var first = arrivals.reduce(function (a, b) { return a.ts < b.ts ? a : b; });
        var target = AMB.parseDay(j.date);
        var tp = (j.time || '00:00').split(':');
        target.setHours(+tp[0], +tp[1] || 0, 0, 0);
        var mustBy = new Date(target.getTime() - (st.arriveBeforeMin || 30) * 60000);
        var diffMin = Math.round((first.ts - mustBy.getTime()) / 60000);
        if (diffMin <= 0) {
          h += '<div class="note ok">✓ أول وصول للملعب الساعة <strong>' + esc(AMB.fmtClock(first.ts)) +
               '</strong> — ' + (diffMin === 0 ? 'في الميعاد المطلوب بالظبط.'
                                               : 'قبل الموعد المطلوب بـ ' + esc(AMB.fmtMins(-diffMin)) + '.') + '</div>';
        } else if (diffMin <= (st.lateGraceMin || 15)) {
          h += '<div class="note warn">أول وصول الساعة <strong>' + esc(AMB.fmtClock(first.ts)) +
               '</strong> — متأخر ' + esc(AMB.fmtMins(diffMin)) + ' عن الموعد المطلوب (داخل فترة السماح).</div>';
        } else {
          h += '<div class="note bad">⚠ أول وصول الساعة <strong>' + esc(AMB.fmtClock(first.ts)) +
               '</strong> — <strong>متأخر ' + esc(AMB.fmtMins(diffMin)) + '</strong> عن الموعد المطلوب (' +
               esc(AMB.fmtClock(mustBy.getTime())) + ').</div>';
        }
      }
    }
    h += '</section>';

    h += fsec(3, '#17864a', '💰 الحسابات', acctH);

    /* 4) خريطة المسار */
    if (j.vehicleId) {
      var dayStart = AMB.parseDay(j.date).getTime();
      var trk = M.track(j.vehicleId, dayStart, dayStart + 86400000);
      h += fsec(4, '#566275', '🗺 مسار السيارة يوم المهمة',
        '<div id="_jmap" class="map-mid" style="border:1px solid var(--line)"></div>' +
        '<div class="small muted" style="margin-top:6px">' + (trk.length ? trk.length + ' نقطة مسجلة' : 'لا توجد نقاط مسار مسجلة لهذا اليوم') + '</div>');
    }

    var m = UI.modal({
      title: 'تفاصيل المهمة', size: 'wide', body: h,
      buttons: [
        { text: '✎ تعديل', cls: 'acc', onClick: function () { setTimeout(function () { editAssignment(id); }, 120); } },
        { text: '₤ تحصيل', onClick: function () { setTimeout(function () { collectPayment(id, function () { jobDetail(id); }); }, 120); } },
        { text: '＋ تسجيل حضور يدوي', onClick: function () { setTimeout(function () { manualCheck(id); }, 120); } },
        { text: '🗑 حذف / إلغاء', cls: 'danger', onClick: function () { setTimeout(function () { deleteAssignment(id); }, 120); } },
        { spacer: true },
        { text: 'إغلاق' }
      ]
    });

    if (j.vehicleId) setTimeout(function () {
      var el = m.body.querySelector('#_jmap'); if (!el) return;
      var mp = new MiniMap(el, {});
      var dayStart2 = AMB.parseDay(j.date).getTime();
      var trk2 = M.track(j.vehicleId, dayStart2, dayStart2 + 86400000);
      var v = S.byId('vehicles', j.vehicleId);
      var mk = [], ci = [], ln = [];
      if (venue && venue.lat != null) {
        mk.push({ lat: venue.lat, lng: venue.lng, color: '#c1121f', kind: 'venue', label: venue.name });
        ci.push({ lat: venue.lat, lng: venue.lng, radius: venue.radius || 200, color: '#c1121f' });
      }
      if (st.garage && st.garage.lat != null) {
        mk.push({ lat: st.garage.lat, lng: st.garage.lng, color: '#7b61ff', kind: 'garage', label: 'الجراج' });
        ci.push({ lat: st.garage.lat, lng: st.garage.lng, radius: st.garage.radius || 200, color: '#7b61ff' });
      }
      if (trk2.length > 1) ln.push({ points: trk2, color: v ? v.color : '#e63946', width: 4 });
      att.forEach(function (a) {
        if (a.lat == null) return;
        var cd = checkDef(a.kind);
        mk.push({ lat: a.lat, lng: a.lng, color: cd ? cd.color : '#888', kind: 'point',
                  title: (cd ? cd.t : a.kind) + ' — ' + M.staffName(a.staffId) + ' — ' + AMB.fmtClock(a.ts) });
      });
      mp.setMarkers(mk); mp.setCircles(ci); mp.setLines(ln);
      mp.fit();
    }, 60);
  }

  /* تسجيل حضور يدوي من جهاز المدير */
  function manualCheck(assignmentId) {
    var j = S.byId('assignments', assignmentId);
    if (!j) return;
    var crew = (j.crew || []);
    if (!crew.length) { AMB.toast('كلّف الطاقم الأول', 'warn'); return; }
    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }

    var now = new Date();
    var body =
      '<div class="note warn">التسجيل اليدوي بيتحفظ من غير تحقق من الموقع، وبيتعلّم في السجل بعلامة «يدوي».</div>' +
      F({ key: 'staffId', label: 'الفرد', type: 'select', options: crew.map(function (s) { return { value: s, text: M.staffName(s) }; }) }) +
      F({ key: 'kind', label: 'نوع الحركة', type: 'select', options: CHECKS.map(function (c) { return { value: c.k, text: c.ic + ' ' + c.t }; }) }) +
      '<div class="row">' +
        F({ key: 'date', label: 'التاريخ', type: 'date', value: j.date }) +
        F({ key: 'time', label: 'الوقت', type: 'time', value: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') }) +
      '</div>' +
      F({ key: 'note', label: 'سبب التسجيل اليدوي', type: 'text', placeholder: 'مثلاً: بطارية الموبايل فصلت' });

    UI.modal({
      title: 'تسجيل حضور يدوي', size: 'narrow', body: body,
      buttons: [{ text: 'تسجيل', cls: 'pri', keepOpen: true, onClick: function (api) {
        var d = UI.readForm(api.body, ids);
        var dt = AMB.parseDay(d.date); var tp = d.time.split(':');
        dt.setHours(+tp[0], +tp[1] || 0, 0, 0);
        S.put('attendance', {
          assignmentId: assignmentId, staffId: d.staffId, kind: d.kind,
          ts: dt.getTime(), lat: null, lng: null, distance: null, valid: null,
          method: 'يدوي', note: d.note, vehicleId: j.vehicleId
        });
        api.close();
        AMB.toast('تم التسجيل', 'ok');
        setTimeout(function () { jobDetail(assignmentId); }, 150);
      } }, { text: 'إلغاء' }]
    });
  }

  /* ============================================================
     3) الخريطة الحية
     ============================================================ */

  var liveSel = 'all';

  function viewLive(host) {
    var vehicles = S.all('vehicles');
    var st = S.settings();

    var h = '<div class="filters no-print">' +
      '<label>السيارة</label><select id="lvSel"><option value="all">كل السيارات</option>' +
      vehicles.map(function (v) { return '<option value="' + v._id + '"' + (liveSel === v._id ? ' selected' : '') + '>' + esc(v.name) + '</option>'; }).join('') +
      '</select>' +
      '<label>عرض المسار</label><select id="lvTrail">' +
      '<option value="0">بدون</option><option value="1">آخر ساعة</option><option value="3" selected>آخر 3 ساعات</option><option value="24">اليوم كله</option>' +
      '</select>' +
      '<label><input type="checkbox" id="lvVenues" checked> الملاعب</label>' +
      '<span class="spacer"></span>' +
      '<span class="small muted" id="lvUpd"></span>' +
      '<button class="btn sm" id="lvFit">⤢ عرض الكل</button>' +
      '</div>';

    if (!Sync.config()) {
      h += '<div class="note warn"><strong>المزامنة اللحظية متوقفة.</strong> الخريطة هتعرض آخر بيانات محفوظة على الجهاز ده بس. ' +
           'فعّل المزامنة عشان تشوف السيارات وهي بتتحرك. <button class="btn sm" data-go="settings" style="margin-top:6px">تفعيل المزامنة</button></div>';
    }

    h += '<div class="card"><div id="liveMap" class="map-tall"></div></div>';
    h += '<div class="card"><div class="card-h"><h3>حالة السيارات</h3></div><div id="lvList"></div></div>';

    host.innerHTML = h;
    host.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });

    liveMap = new MiniMap(host.querySelector('#liveMap'), {});
    var first = true;

    function draw() {
      if (!liveMap) return;
      var sel = host.querySelector('#lvSel').value;
      var trailH = Number(host.querySelector('#lvTrail').value);
      var showVenues = host.querySelector('#lvVenues').checked;

      var mk = [], ci = [], ln = [];

      if (st.garage && st.garage.lat != null) {
        mk.push({ lat: st.garage.lat, lng: st.garage.lng, color: '#7b61ff', kind: 'garage', label: st.garage.name || 'الجراج' });
        ci.push({ lat: st.garage.lat, lng: st.garage.lng, radius: st.garage.radius || 200, color: '#7b61ff' });
      }

      if (showVenues) {
        S.all('venues').forEach(function (v) {
          if (v.lat == null) return;
          mk.push({ lat: v.lat, lng: v.lng, color: '#8b97a8', kind: 'venue', title: v.name });
          ci.push({ lat: v.lat, lng: v.lng, radius: v.radius || 200, color: '#8b97a8', fillOpacity: .06 });
        });
      }

      var listH = '<ul class="list">';
      var shown = vehicles.filter(function (v) { return sel === 'all' || v._id === sel; });

      shown.forEach(function (v) {
        var p = M.lastPing(v._id);
        var job = M.currentAssignment(v._id);
        var fresh = p && (Date.now() - p.ts) < 180000;

        if (p) {
          mk.push({
            lat: p.lat, lng: p.lng, color: v.color || '#e63946', label: v.name, pulse: fresh,
            title: v.name + ' — ' + AMB.ago(p.ts) + (p.speed != null ? ' — ' + p.speed + ' كم/س' : '')
          });
          if (trailH > 0) {
            var trk = M.track(v._id, Date.now() - trailH * 3600000);
            if (trk.length > 1) ln.push({ points: trk, color: v.color || '#e63946', width: 3, opacity: .7 });
          }
        }

        var dist = null;
        if (p && job) {
          var vn = M.venue(job.venueId);
          if (vn && vn.lat != null) dist = AMB.distance(p.lat, p.lng, vn.lat, vn.lng);
        }
        var distGarage = (p && st.garage && st.garage.lat != null) ? AMB.distance(p.lat, p.lng, st.garage.lat, st.garage.lng) : null;

        listH += '<li>' +
          '<span class="swatch" style="width:14px;height:14px;background:' + esc(v.color || '#888') + '"></span>' +
          '<div style="flex:1;min-width:0">' +
            '<div class="ttl">' + esc(v.name) + '</div>' +
            '<div class="sub">' + (job ? 'متجهة إلى ' + esc(M.venueName(job.venueId)) + ' — ' + esc(AMB.fmtTime(job.time)) : 'بدون مهمة') +
            (dist != null ? ' · تبعد ' + esc(AMB.fmtDistance(dist)) + ' عن الملعب' : '') +
            (distGarage != null && distGarage < (st.garage.radius || 200) ? ' · <span class="tag info">في الجراج</span>' : '') + '</div>' +
          '</div>' +
          '<div style="text-align:end">' +
            (p ? '<div class="ttl small ' + (fresh ? '' : 'muted') + '">' + (fresh ? '<span style="color:var(--ok)">◉ مباشر</span>' : esc(AMB.ago(p.ts))) + '</div>' +
                 '<div class="sub mono">' + (p.speed != null ? p.speed + ' كم/س' : '') + (p.acc ? ' ±' + p.acc + 'م' : '') + '</div>'
               : '<span class="tag">لا إشارة</span>') +
          '</div>' +
        '</li>';
      });
      listH += '</ul>';
      if (!shown.length) listH = '<div class="card-b tight">' + UI.empty('▣', 'مفيش سيارات') + '</div>';

      host.querySelector('#lvList').innerHTML = listH;
      host.querySelector('#lvUpd').textContent = 'آخر تحديث ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      liveMap.setMarkers(mk); liveMap.setCircles(ci); liveMap.setLines(ln);
      if (first && mk.length) { liveMap.fit(); first = false; }
    }

    host.querySelector('#lvSel').onchange = function () { liveSel = this.value; first = true; draw(); };
    host.querySelector('#lvTrail').onchange = draw;
    host.querySelector('#lvVenues').onchange = draw;
    host.querySelector('#lvFit').onclick = function () { liveMap.fit(); };

    draw();
    liveTimer = setInterval(draw, 10000);
  }

  /* ============================================================
     4) الحضور والانصراف
     ============================================================ */

  function viewAttend(host) {
    var d = new Date(); d.setDate(d.getDate() - 30);
    var defFrom = attFrom || AMB.toISODay(d);
    var defTo = attTo || AMB.today();

    var h = '<div class="filters no-print">' +
      '<label>من</label><input type="date" id="afFrom" value="' + defFrom + '">' +
      '<label>إلى</label><input type="date" id="afTo" value="' + defTo + '">' +
      '<label>الفرد</label><select id="afStaff"><option value="">الكل</option>' +
      S.all('staff').sort(byName).map(function (s) { return '<option value="' + s._id + '"' + (attStaff === s._id ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select>' +
      '<label>النوع</label><select id="afKind"><option value="">الكل</option>' +
      CHECKS.map(function (c) { return '<option value="' + c.k + '">' + esc(c.t) + '</option>'; }).join('') + '</select>' +
      '<label>يشمل</label><select id="afWho">' +
        '<option value="att">المسعفين فقط</option>' +
        '<option value="all">الكل — بما فيهم السواقين</option>' +
      '</select>' +
      '<span class="spacer"></span><button class="btn sm" id="afExp">⤓ تصدير</button></div>';

    var recs = S.all('attendance').filter(function (r) {
      var iso = AMB.toISODay(new Date(r.ts));
      if (iso < defFrom || iso > defTo) return false;
      if (attStaff && r.staffId !== attStaff) return false;
      if (attKind && r.kind !== attKind) return false;
      if (attWho !== 'all' && !M.countsAttendance(r.staffId)) return false;
      return true;
    }).sort(function (a, b) { return b.ts - a.ts; });

    if (attWho !== 'all') {
      var hidden = S.all('attendance').filter(function (r) {
        var iso = AMB.toISODay(new Date(r.ts));
        return iso >= defFrom && iso <= defTo && !M.countsAttendance(r.staffId);
      }).length;
      if (hidden) {
        h += '<div class="note">مخفي <strong>' + hidden + ' حركة</strong> للسواقين والممرضين — دي حركات سيارة مش حضور. ' +
             'غيّر «يشمل» لـ«الكل» لو عايز تشوفها.</div>';
      }
    }

    /* ملخص */
    var outside = recs.filter(function (r) { return r.valid === false; }).length;
    var manual = recs.filter(function (r) { return r.method === 'يدوي'; }).length;
    h += '<div class="grid g4" style="margin-bottom:14px">' +
      stat('إجمالي التسجيلات', recs.length, 'خلال الفترة', '#1d75d8') +
      stat('خارج النطاق', outside, outside ? 'محتاجة مراجعة' : 'الكل سليم', outside ? '#c1121f' : '#17864a') +
      stat('تسجيل يدوي', manual, 'بدون تحقق موقع', manual ? '#a86300' : '#17864a') +
      stat('أفراد نشطين', Object.keys(recs.reduce(function (a, r) { a[r.staffId] = 1; return a; }, {})).length, 'سجّلوا حركة', '#7b61ff') +
      '</div>';

    if (!recs.length) {
      h += '<div class="card"><div class="card-b tight">' +
           UI.empty('✓', 'مفيش سجلات حضور في الفترة دي',
                    'الحضور بيتسجل تلقائياً لما المسعف يدوس الأزرار من صفحة الموبايل') + '</div></div>';
    } else {
      h += '<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>التاريخ والوقت</th><th>الفرد</th><th>الحركة</th><th>المهمة</th><th>السيارة</th><th>المسافة</th><th>التحقق</th><th></th>' +
        '</tr></thead><tbody>';
      recs.slice(0, 400).forEach(function (r) {
        var c = checkDef(r.kind);
        var a = S.byId('assignments', r.assignmentId);
        h += '<tr>' +
          '<td class="num nowrap">' + esc(AMB.fmtStamp(r.ts)) + '</td>' +
          '<td>' + esc(M.staffName(r.staffId)) + '</td>' +
          '<td class="nowrap">' + (c ? c.ic + ' ' + esc(c.t) : esc(r.kind)) + '</td>' +
          '<td class="small">' + (a ? esc(M.venueName(a.venueId)) + ' <span class="muted">' + esc(AMB.fmtTime(a.time)) + '</span>' : '<span class="muted">—</span>') + '</td>' +
          '<td class="nowrap small">' + esc(M.vehicleName(r.vehicleId || (a && a.vehicleId))) + '</td>' +
          '<td class="num nowrap">' + esc(AMB.fmtDistance(r.distance)) + '</td>' +
          '<td>' + (r.method === 'يدوي' ? '<span class="tag warn">يدوي</span>'
                   : r.valid === true ? '<span class="tag ok">داخل النطاق</span>'
                   : r.valid === false ? '<span class="tag bad">خارج النطاق</span>' : '<span class="tag">—</span>') + '</td>' +
          '<td class="acts no-print">' + (r.lat != null ? '<button class="btn sm" data-att="' + r._id + '">📍</button>' : '') + '</td>' +
        '</tr>';
      });
      h += '</tbody></table></div>';
      if (recs.length > 400) h += '<div class="card-b small muted center">يُعرض أول 400 سجل — ضيّق الفترة أو صدّر الملف للاطلاع على الباقي</div>';
      h += '</div>';
    }

    host.innerHTML = h;

    host.querySelector('#afFrom').onchange = function () { attFrom = this.value; render(); };
    host.querySelector('#afTo').onchange = function () { attTo = this.value; render(); };
    host.querySelector('#afStaff').onchange = function () { attStaff = this.value; render(); };
    host.querySelector('#afKind').onchange = function () { attKind = this.value; render(); };
    host.querySelector('#afKind').value = attKind || '';
    host.querySelector('#afWho').value = attWho;
    host.querySelector('#afWho').onchange = function () { attWho = this.value; render(); };
    host.querySelector('#afExp').onclick = function () {
      var rows = [['التاريخ', 'الوقت', 'الفرد', 'الحركة', 'الملعب', 'السيارة', 'المسافة (م)', 'التحقق', 'خط العرض', 'خط الطول', 'ملاحظة']];
      recs.forEach(function (r) {
        var c = checkDef(r.kind); var a = S.byId('assignments', r.assignmentId);
        var dt = new Date(r.ts);
        rows.push([AMB.toISODay(dt), dt.toTimeString().slice(0, 5), M.staffName(r.staffId),
          c ? c.t : r.kind, a ? M.venueName(a.venueId) : '', M.vehicleName(r.vehicleId || (a && a.vehicleId)),
          r.distance == null ? '' : r.distance,
          r.method === 'يدوي' ? 'يدوي' : (r.valid === true ? 'داخل النطاق' : r.valid === false ? 'خارج النطاق' : ''),
          r.lat == null ? '' : r.lat, r.lng == null ? '' : r.lng, r.note || '']);
      });
      UI.downloadCSV('سجل-الحضور.csv', rows);
      AMB.toast('تم التصدير', 'ok');
    };

    host.querySelectorAll('[data-att]').forEach(function (b) {
      b.onclick = function () { showAttendPoint(b.dataset.att); };
    });
  }

  var attFrom = null, attTo = null, attStaff = '', attKind = '', attWho = 'att';

  function showAttendPoint(id) {
    var r = S.byId('attendance', id);
    if (!r) return;
    var a = S.byId('assignments', r.assignmentId);
    var vn = a ? M.venue(a.venueId) : null;
    var st = S.settings();
    var c = checkDef(r.kind);

    var m = UI.modal({
      title: (c ? c.ic + ' ' + c.t : 'تسجيل') + ' — ' + M.staffName(r.staffId),
      size: 'wide',
      body: '<div class="row" style="margin-bottom:12px">' +
        '<div><div class="small muted">الوقت</div><strong>' + esc(AMB.fmtStamp(r.ts)) + '</strong></div>' +
        '<div><div class="small muted">المسافة عن الهدف</div><strong>' + esc(AMB.fmtDistance(r.distance)) + '</strong></div>' +
        '<div><div class="small muted">دقة الجهاز</div><strong>' + (r.acc ? '±' + r.acc + ' م' : '—') + '</strong></div>' +
        '<div><div class="small muted">التحقق</div>' +
          (r.valid === true ? '<span class="tag ok">داخل النطاق</span>' : r.valid === false ? '<span class="tag bad">خارج النطاق</span>' : '<span class="tag">—</span>') +
        '</div></div>' +
        '<div id="_amap" class="map-mid" style="border:1px solid var(--line)"></div>' +
        '<div class="small mono muted center" style="margin-top:6px">' + (r.lat != null ? r.lat.toFixed(6) + ', ' + r.lng.toFixed(6) : '') + '</div>',
      buttons: [
        { text: 'فتح في جوجل مابس', onClick: function () {
            if (r.lat != null) window.open('https://www.google.com/maps?q=' + r.lat + ',' + r.lng, '_blank', 'noopener');
          } },
        { spacer: true }, { text: 'إغلاق' }
      ]
    });

    setTimeout(function () {
      var mp = new MiniMap(m.body.querySelector('#_amap'), {});
      var mk = [{ lat: r.lat, lng: r.lng, color: c ? c.color : '#c1121f', label: 'مكان التسجيل' }];
      var ci = [];
      var target = (c && c.ref === 'garage') ? st.garage : vn;
      if (target && target.lat != null) {
        mk.push({ lat: target.lat, lng: target.lng, color: '#1d75d8', kind: 'venue', label: target.name || 'الهدف' });
        ci.push({ lat: target.lat, lng: target.lng, radius: target.radius || 200, color: '#1d75d8' });
      }
      mp.setMarkers(mk); mp.setCircles(ci); mp.fit(50);
    }, 50);
  }

  /* ============================================================
     4ب) التحصيل والفلوس
     ============================================================ */

  var payFrom = null, payTo = null, payFilter = 'due', payVenue = '';

  function viewPay(host) {
    var d = new Date(); d.setMonth(d.getMonth() - 3);
    var from = payFrom || AMB.toISODay(d);
    var to = payTo || AMB.toISODay(new Date(Date.now() + 90 * 86400000));

    var all = billable(M.assignmentsBetween(from, to));
    var t = payTotals(all);

    var h = '<div class="filters no-print">' +
      '<label>من</label><input type="date" id="pyFrom" value="' + from + '">' +
      '<label>إلى</label><input type="date" id="pyTo" value="' + to + '">' +
      '<label>العرض</label><select id="pyF">' +
        '<option value="due">المتأخر فقط</option>' +
        '<option value="upcoming">مستحق لاحقاً</option>' +
        '<option value="all">الكل</option>' +
        '<option value="' + esc(PAY.DRIVER) + '">مع السواقين</option>' +
        '<option value="' + esc(PAY.IN) + '">المحصّل</option>' +
        '<option value="' + esc(PAY.LATER) + '">المؤجل</option>' +
      '</select>' +
      '<label>النادي</label><select id="pyV"><option value="">الكل</option>' +
        S.all('venues').sort(byOrder).map(function (v) {
          return '<option value="' + v._id + '"' + (payVenue === v._id ? ' selected' : '') + '>' + esc(v.name) + '</option>';
        }).join('') + '</select>' +
      '<span class="spacer"></span>' +
      '<button class="btn sm" id="pyPrint">🖨 طباعة</button>' +
      '<button class="btn sm" id="pyExp">⤓ تصدير</button></div>';

    h += '<div class="print-head"><h2>كشف التحصيل من ' + esc(AMB.fmtDay(from)) + ' إلى ' + esc(AMB.fmtDay(to)) + '</h2></div>';

    h += '<div class="grid g4" style="margin-bottom:16px">' +
      stat('متأخر على الأندية', fmoney(t.due), t.nDue + ' مباراة فاتت وما اتحصّلتش', t.due ? '#c1121f' : '#17864a') +
      stat('مع السواقين', fmoney(t.withDriver), t.nDriver ? t.nDriver + ' مباراة لسه ما وصلتش المكتب' : 'لا يوجد', t.withDriver ? '#a86300' : '#17864a') +
      stat('محصّل بالفعل', fmoney(t.collected), t.nIn + ' مباراة', '#17864a') +
      stat('مستحق لاحقاً', fmoney(t.upcoming), t.nUpcoming + ' مباراة — جاية أو مؤجلة لموعد لسه ما جاش', '#1d75d8') +
      '</div>';

    /* فلوس مع كل سائق */
    var byDriver = {};
    all.forEach(function (j) {
      if (payStatusOf(j) !== PAY.DRIVER) return;
      var k = j.payTo || '_';
      byDriver[k] = (byDriver[k] || 0) + paidAmount(j);
    });
    var dk = Object.keys(byDriver);
    if (dk.length) {
      h += '<div class="note warn"><strong>فلوس لسه مع الفريق:</strong> ' +
        dk.map(function (k) {
          return esc(k === '_' ? 'غير محدد' : M.staffName(k)) + ' — <strong>' + esc(fmoney(byDriver[k])) + '</strong>';
        }).join(' · ') + '</div>';
    }

    /* مؤجل ومتأخر عن موعده */
    var todayIso = AMB.today();
    var late = all.filter(function (j) {
      return payStatusOf(j) === PAY.LATER && j.payDue && j.payDue < todayIso;
    });
    if (late.length) {
      h += '<div class="note bad"><strong>' + late.length + ' مباراة عدّى موعد دفعها المتفق عليه</strong> — بإجمالي ' +
        esc(fmoney(late.reduce(function (a, j) { return a + (Number(j.fee) || 0); }, 0))) + '. كلّم الأندية دي.</div>';
    }

    /* الجدول */
    var rows = all.filter(function (j) {
      if (payVenue && j.venueId !== payVenue) return false;
      var st = payStatusOf(j);
      if (payFilter === 'all') return true;
      if (payFilter === 'due') return isDue(j);
      if (payFilter === 'upcoming') return !isDue(j) && dueAmount(j) > 0;
      return st === payFilter;
    }).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });

    h += '<div class="card"><div class="card-h"><h3>المباريات</h3><span class="spacer"></span>' +
      '<span class="tag">' + rows.length + ' مباراة · ' +
      esc(fmoney(rows.reduce(function (a, j) { return a + (Number(j.fee) || 0); }, 0))) + '</span></div>';

    if (!rows.length) {
      h += '<div class="card-b tight">' + UI.empty('₤',
        payFilter === 'due' ? 'مفيش فلوس متأخرة 🎉' : 'مفيش مباريات في الفلتر ده',
        payFilter === 'due' ? 'كل المباريات اللي فاتت اتحصّلت' : 'غيّر الفلتر أو الفترة') + '</div>';
    } else {
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>اللعبة</th><th>اليوم</th><th>الوقت</th><th>النادي</th><th>المبلغ</th><th>حالة التحصيل</th><th>الطريقة</th><th>تاريخ الاستلام</th><th>الباقي</th><th class="no-print"></th>' +
        '</tr></thead><tbody>';
      rows.forEach(function (j) {
        var rem = dueAmount(j);
        var overdue = payStatusOf(j) === PAY.LATER && j.payDue && j.payDue < todayIso;
        h += '<tr' + (overdue ? ' style="background:var(--bad-bg)"' : '') + '>' +
          sportCell(j) +
          '<td class="nowrap">' + esc(AMB.fmtDayShort(j.date)) + '</td>' +
          '<td class="num nowrap">' + esc(AMB.fmtTime(j.time)) + '</td>' +
          '<td>' + esc(M.venueName(j.venueId)) + '</td>' +
          '<td class="num nowrap"><strong>' + esc(fmoney(j.fee)) + '</strong></td>' +
          '<td class="nowrap">' + payTag(j) + '</td>' +
          '<td class="small nowrap">' + esc(j.payMethod || '—') + (j.payRef ? '<div class="muted mono">' + esc(j.payRef) + '</div>' : '') + '</td>' +
          '<td class="small nowrap">' + (j.payDate ? esc(AMB.fmtDayShort(j.payDate)) : '<span class="muted">—</span>') + '</td>' +
          '<td class="num nowrap">' + (rem ? '<span style="color:var(--bad)">' + esc(fmoney(rem)) + '</span>' : '<span class="muted">—</span>') + '</td>' +
          '<td class="acts no-print">' +
            (payStatusOf(j) !== PAY.IN ? '<button class="btn sm ok" data-quick="' + j._id + '" title="تحصيل كامل فوراً">✓</button> ' : '') +
            '<button class="btn sm" data-pay="' + j._id + '">₤ تعديل</button>' +
          '</td>' +
        '</tr>';
      });
      h += '</tbody></table></div></div>';
    }

    /* ملخص كل نادي */
    var byVenue = {};
    all.forEach(function (j) {
      var k = j.venueId || '_';
      if (!byVenue[k]) byVenue[k] = { fee: 0, due: 0, n: 0 };
      byVenue[k].fee += Number(j.fee) || 0;
      byVenue[k].due += dueAmount(j);
      byVenue[k].n++;
    });
    var vk = Object.keys(byVenue).sort(function (a, b) { return byVenue[b].due - byVenue[a].due; });
    if (vk.length) {
      h += '<div class="card"><div class="card-h"><h3>ملخص كل نادي</h3></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>النادي</th><th>مباريات</th><th>الإجمالي</th><th>المستحق</th><th>نسبة التحصيل</th></tr></thead><tbody>';
      vk.forEach(function (k) {
        var x = byVenue[k];
        var pct = x.fee ? Math.round((x.fee - x.due) / x.fee * 100) : 100;
        h += '<tr><td>' + esc(M.venueName(k)) + '</td>' +
          '<td class="num">' + x.n + '</td>' +
          '<td class="num nowrap">' + esc(fmoney(x.fee)) + '</td>' +
          '<td class="num nowrap">' + (x.due ? '<strong style="color:var(--bad)">' + esc(fmoney(x.due)) + '</strong>' : '<span class="muted">—</span>') + '</td>' +
          '<td><span class="tag ' + (pct >= 100 ? 'ok' : pct >= 50 ? 'warn' : 'bad') + '">' + pct + '%</span></td></tr>';
      });
      h += '</tbody></table></div></div>';
    }

    host.innerHTML = h;
    host.querySelector('#pyF').value = payFilter;

    host.querySelector('#pyFrom').onchange = function () { payFrom = this.value; render(); };
    host.querySelector('#pyTo').onchange = function () { payTo = this.value; render(); };
    host.querySelector('#pyF').onchange = function () { payFilter = this.value; render(); };
    host.querySelector('#pyV').onchange = function () { payVenue = this.value; render(); };
    host.querySelector('#pyPrint').onclick = function () { window.print(); };

    host.querySelectorAll('[data-pay]').forEach(function (b) {
      b.onclick = function () { collectPayment(b.dataset.pay); };
    });
    host.querySelectorAll('[data-quick]').forEach(function (b) {
      b.onclick = function () {
        var j = S.byId('assignments', b.dataset.quick);
        UI.confirm('تسجيل تحصيل ' + fmoney(j.fee) + ' من ' + M.venueName(j.venueId) + (sportDef(j.sport) ? ' — ' + sportIcon(j.sport) + ' ' + sportLabel(j.sport) : '') + '؟', {
          title: 'تحصيل سريع', yes: 'نعم، اتحصّلت',
          detail: 'هتتسجّل «محصّل» كاش بتاريخ النهاردة. لو الطريقة مختلفة استخدم «₤ تعديل».'
        }).then(function (ok) {
          if (!ok) return;
          j.payStatus = PAY.IN; j.payMethod = 'كاش';
          j.payAmount = Number(j.fee) || 0; j.payDate = AMB.today();
          S.put('assignments', j);
          AMB.toast('تم التحصيل ✓', 'ok');
        });
      };
    });

    host.querySelector('#pyExp').onclick = function () {
      var out = [['التاريخ', 'الوقت', 'النادي', 'المبلغ', 'حالة التحصيل', 'الطريقة',
                  'المبلغ المستلم', 'تاريخ الاستلام', 'مع مين', 'رقم التحويل', 'موعد الدفع المؤجل', 'الباقي', 'ملاحظات']];
      rows.forEach(function (j) {
        out.push([j.date, j.time, M.venueName(j.venueId), Number(j.fee) || 0, payStatusOf(j),
          j.payMethod || '', paidAmount(j), j.payDate || '', j.payTo ? M.staffName(j.payTo) : '',
          j.payRef || '', j.payDue || '', dueAmount(j), j.payNotes || '']);
      });
      out.push([], ['الإجمالي', '', '', t.fee], ['محصّل', '', '', t.collected],
               ['مع السواقين', '', '', t.withDriver], ['مستحق', '', '', t.outstanding]);
      UI.downloadCSV('كشف-التحصيل-' + from + '_' + to + '.csv', out);
      AMB.toast('تم التصدير', 'ok');
    };
  }

  /* ============================================================
     4ج) مستحقات الفريق — تقرير أسبوعي ومحاسبة
     ============================================================ */

  var rollWeek = null;   // {from,to}

  function currentWeek() {
    var st = S.settings();
    if (!rollWeek) rollWeek = M.weekRange(AMB.today(), st.weekStart);
    return rollWeek;
  }

  function weekLabel(r) {
    var f = AMB.parseDay(r.from), t = AMB.parseDay(r.to);
    var same = f.getMonth() === t.getMonth();
    return f.getDate() + (same ? '' : ' ' + AMB.AR_MONTHS[f.getMonth()]) + ' – ' +
           t.getDate() + ' ' + AMB.AR_MONTHS[t.getMonth()] + ' ' + t.getFullYear();
  }

  /* «4 × 150 ج» — أو «4 مباراة بأجور مختلفة» لو الأجر اختلف من مباراة للتانية */
  function jobsXRate(sw) {
    return sw.rate == null ? sw.jobs + ' مباراة بأجور مختلفة' : sw.jobs + ' × ' + fmoney(sw.rate);
  }

  function viewPayroll(host) {
    var st = S.settings();
    var w = currentWeek();
    var staff = S.all('staff').sort(byName);
    var isThisWeek = M.weekRange(AMB.today(), st.weekStart).from === w.from;

    var h = '<div class="filters no-print">' +
      '<button class="btn sm" id="wPrev">‹ الأسبوع السابق</button>' +
      '<strong style="min-width:190px;text-align:center">' + esc(weekLabel(w)) + '</strong>' +
      '<button class="btn sm" id="wNext">التالي ›</button>' +
      '<button class="btn sm" id="wNow">الأسبوع الحالي</button>' +
      '<span class="spacer"></span>' +
      '<label>يبدأ يوم</label><select id="wStart">' +
        AMB.AR_DAYS.map(function (d, i) {
          return '<option value="' + i + '"' + (Number(st.weekStart) === i ? ' selected' : '') + '>' + d + '</option>';
        }).join('') + '</select>' +
      '<button class="btn sm" id="wPrint">🖨 طباعة</button>' +
      '<button class="btn sm" id="wExp">⤓ تصدير</button></div>';

    h += '<div class="print-head"><h2>مستحقات الفريق — ' + esc(weekLabel(w)) + '</h2>' +
         '<p>' + esc(st.company) + '</p></div>';

    if (!staff.length) {
      host.innerHTML = h + '<div class="card"><div class="card-b tight">' +
        UI.empty('☺', 'مفيش أفراد مسجلين', 'ضيف السواقين والمسعفين الأول',
                 '<button class="btn pri" data-go="staff">شاشة الأفراد</button>') + '</div></div>';
      host.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.v || b.dataset.go); }; });
      return;
    }

    /* احسب لكل فرد */
    var rows = staff.map(function (s) {
      var sw = M.staffWeek(s._id, w.from, w.to);
      sw.staff = s;
      sw.payout = M.payoutFor(s._id, w.from, w.to);
      return sw;
    });
    var active = rows.filter(function (r) { return r.jobs > 0; });
    var noRate = active.filter(function (r) { return !r.earned; });

    var totalJobs = active.reduce(function (a, r) { return a + r.jobs; }, 0);
    var totalEarned = active.reduce(function (a, r) { return a + r.earned; }, 0);
    var totalBonus = active.reduce(function (a, r) { return a + r.autoBonus; }, 0);
    var totalPaid = active.reduce(function (a, r) { return a + (r.payout ? Number(r.payout.total) || 0 : 0); }, 0);
    var nPaid = active.filter(function (r) { return r.payout; }).length;
    var anyBonus = st.autoBonus && active.some(function (r) { return r.bonusRate > 0; });

    h += '<div class="grid g' + (anyBonus ? '5' : '4') + '" style="margin-bottom:16px">' +
      stat('أفراد اشتغلوا', active.length, 'من ' + staff.length + ' مسجلين', '#1d75d8') +
      stat('إجمالي المباريات', totalJobs, 'مجموع مشاركات الفريق', '#7b61ff') +
      stat('الأجور', fmoney(totalEarned), 'قبل البونص', '#a86300') +
      (anyBonus ? stat('🎁 البونص التلقائي', fmoney(totalBonus),
          active.reduce(function (a, r) { return a + r.bonusJobs; }, 0) + ' من ' + totalJobs + ' مباراة استحقت', '#17864a') : '') +
      stat('اتصرف', fmoney(totalPaid), nPaid + ' من ' + active.length + ' اتحاسبوا', nPaid === active.length && active.length ? '#17864a' : '#c1121f') +
      '</div>';

    if (anyBonus) {
      h += '<div class="note ok no-print">🎁 البونص التلقائي شغّال — <strong>' +
        esc(M.bonusRuleText(st.bonusRule)) + '</strong>. بينزل لوحده في حساب كل واحد، ' +
        'وتقدر تزوّد عليه بونص يدوي وقت الصرف. ' +
        '<button class="btn sm" data-go="settings" style="margin-top:6px">تعديل الإعداد</button></div>';
    }

    if (noRate.length) {
      h += '<div class="note warn no-print"><strong>' + noRate.length + ' فرد من غير أجر مباراة محدد</strong> (' +
        esc(noRate.map(function (r) { return r.staff.name; }).join('، ')) + ') — ' +
        'المستحق بتاعهم هيطلع صفر. حدد الأجر من بيانات كل واحد، أو حط أجر افتراضي للوظيفة من الإعدادات. ' +
        '<button class="btn sm" data-go="staff" style="margin-top:6px">شاشة الأفراد</button></div>';
    }

    if (!active.length) {
      h += '<div class="card"><div class="card-b tight">' +
        UI.empty('☰', 'مفيش مباريات للفريق في الأسبوع ده',
                 'جرّب أسبوع تاني، أو اتأكد إنك كلّفت الطاقم في المباريات') + '</div></div>';
    } else {
      h += '<div class="card"><div class="card-h"><h3>تفصيل الأسبوع</h3><span class="spacer"></span>' +
        '<span class="small muted no-print">اضغط على أي اسم عشان التقرير التفصيلي</span></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>الفرد</th><th>الوظيفة</th><th>مباريات</th><th>حضور متحقق</th><th>تأخير</th>' +
        '<th>أجر المباراة</th><th>المستحق</th>' +
        (anyBonus ? '<th>🎁 بونص تلقائي</th>' : '') +
        '<th>يدوي</th><th>الصافي</th><th>الحالة</th><th class="no-print"></th>' +
        '</tr></thead><tbody>';

      active.forEach(function (r) {
        var p = r.payout;
        var adj = p ? (Number(p.bonus) || 0) - (Number(p.deduction) || 0) : 0;
        var net = p ? (Number(p.total) || 0) : (r.earned + r.autoBonus);
        h += '<tr>' +
          '<td><strong class="lnk" data-rep="' + r.staffId + '" style="cursor:pointer;color:var(--accent)">' + esc(r.staff.name) + '</strong></td>' +
          '<td class="small">' + esc(r.staff.role || '—') + '</td>' +
          '<td class="num"><strong>' + r.jobs + '</strong></td>' +
          '<td class="num nowrap">' + (r.countsAttendance
              ? r.verified + ' / ' + r.jobs +
                (r.missed ? ' <span class="tag bad">' + r.missed + ' بدون تسجيل</span>' : '')
              : '<span class="muted small">مش محسوب</span>') + '</td>' +
          '<td class="num">' + (r.countsAttendance
              ? (r.late ? '<span style="color:var(--bad)">' + r.late + '</span>' : '0')
              : '<span class="muted">—</span>') + '</td>' +
          '<td class="num nowrap">' + (r.rate == null ? '<span class="small">مختلف</span>' : fmoney(r.rate)) + '</td>' +
          '<td class="num nowrap">' + fmoney(r.earned) + '</td>' +
          (anyBonus ? '<td class="num nowrap">' + (r.autoBonus
              ? '<span style="color:var(--ok)">+' + fmoney(r.autoBonus) + '</span>' +
                '<div class="sub muted">' + r.bonusJobs + ' من ' + r.jobs + ' × ' + fmoney(r.bonusRate) + '</div>'
              : (r.bonusRate ? '<span class="muted">—</span><div class="sub muted">مستحقش</div>'
                             : '<span class="muted">مستثنى</span>')) + '</td>' : '') +
          '<td class="num nowrap">' + (adj ? (adj > 0 ? '<span style="color:var(--ok)">+' + fmoney(adj) + '</span>'
                                                      : '<span style="color:var(--bad)">' + fmoney(adj) + '</span>')
                                            : '<span class="muted">—</span>') + '</td>' +
          '<td class="num nowrap"><strong>' + fmoney(net) + '</strong></td>' +
          '<td class="nowrap">' + (p
              ? '<span class="tag ok dot">اتصرف ' + esc(AMB.fmtDayShort(p.paidDate)) + '</span>'
              : '<span class="tag bad">لسه</span>') + '</td>' +
          '<td class="acts no-print nowrap">' +
            '<button class="btn sm" data-rep="' + r.staffId + '">تقرير</button> ' +
            '<button class="btn sm ' + (p ? '' : 'ok') + '" data-settle="' + r.staffId + '">' +
              (p ? '✎' : '💵 صرف') + '</button>' +
          '</td>' +
        '</tr>';
      });

      h += '</tbody><tfoot><tr style="background:var(--panel2);font-weight:700">' +
        '<td colspan="2">الإجمالي</td>' +
        '<td class="num">' + totalJobs + '</td><td colspan="3"></td>' +
        '<td class="num nowrap">' + fmoney(totalEarned) + '</td>' +
        (anyBonus ? '<td class="num nowrap" style="color:var(--ok)">+' + fmoney(totalBonus) + '</td>' : '') +
        '<td></td>' +
        '<td class="num nowrap">' + fmoney(active.reduce(function (a, r) {
          return a + (r.payout ? Number(r.payout.total) || 0 : r.earned + r.autoBonus); }, 0)) + '</td>' +
        '<td colspan="2"></td></tr></tfoot></table></div></div>';

      /* أزرار جماعية */
      var unpaid = active.filter(function (r) { return !r.payout && (r.earned + r.autoBonus) > 0; });
      if (unpaid.length) {
        h += '<div class="note no-print" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
          '<span style="flex:1"><strong>' + unpaid.length + ' فرد</strong> لسه ما اتحاسبوش الأسبوع ده — بإجمالي ' +
          fmoney(unpaid.reduce(function (a, r) { return a + r.earned + r.autoBonus; }, 0)) + '</span>' +
          '<button class="btn pri sm" id="settleAll">💵 صرف للكل</button></div>';
      }
    }

    host.innerHTML = h;

    host.querySelector('#wPrev').onclick = function () { rollWeek = M.shiftWeek(w, -1, st.weekStart); render(); };
    host.querySelector('#wNext').onclick = function () { rollWeek = M.shiftWeek(w, 1, st.weekStart); render(); };
    host.querySelector('#wNow').onclick = function () { rollWeek = M.weekRange(AMB.today(), st.weekStart); render(); };
    host.querySelector('#wStart').onchange = function () {
      st.weekStart = Number(this.value); S.saveSettings(st);
      rollWeek = M.weekRange(AMB.today(), st.weekStart); render();
    };
    host.querySelector('#wPrint').onclick = function () { window.print(); };
    host.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });
    host.querySelectorAll('[data-rep]').forEach(function (b) {
      b.onclick = function () { staffWeekReport(b.dataset.rep, w); };
    });
    host.querySelectorAll('[data-settle]').forEach(function (b) {
      b.onclick = function () { settlePayout(b.dataset.settle, w); };
    });

    var sa = host.querySelector('#settleAll');
    if (sa) sa.onclick = function () { settleAll(w); };

    host.querySelector('#wExp').onclick = function () {
      var out = [['مستحقات الفريق', weekLabel(w)], [],
        ['الفرد', 'الوظيفة', 'مباريات', 'حضور متحقق', 'غياب', 'تأخير', 'أجر المباراة',
         'الأجور', 'مباريات استحقت بونص', 'بونص المباراة', 'البونص التلقائي',
         'بونص يدوي', 'خصم', 'الصافي', 'الحالة', 'تاريخ الصرف', 'طريقة الصرف', 'ملاحظات']];
      active.forEach(function (r) {
        var p = r.payout;
        out.push([r.staff.name, r.staff.role || '', r.jobs,
          r.countsAttendance ? r.verified : '', r.countsAttendance ? r.missed : '',
          r.countsAttendance ? r.late : '', r.rate == null ? 'مختلف' : r.rate, r.earned,
          r.bonusRate ? r.bonusJobs : '', r.bonusRate || '', r.autoBonus || '',
          p ? (p.bonus || 0) : '', p ? (p.deduction || 0) : '',
          p ? p.total : (r.earned + r.autoBonus), p ? 'اتصرف' : 'لسه',
          p ? p.paidDate : '', p ? (p.method || '') : '', p ? (p.notes || '') : '']);
      });
      out.push([], ['الإجمالي', '', totalJobs, '', '', '', '', totalEarned, '', '', totalBonus, '', '',
                    active.reduce(function (a, r) { return a + (r.payout ? Number(r.payout.total) || 0 : r.earned + r.autoBonus); }, 0)]);
      if (anyBonus) out.push([], ['شرط البونص التلقائي', M.bonusRuleText(st.bonusRule)]);
      UI.downloadCSV('مستحقات-الفريق-' + w.from + '.csv', out);
      AMB.toast('تم التصدير', 'ok');
    };
  }

  /* ---------- تقرير الفرد الأسبوعي ---------- */

  function staffWeekReport(staffId, w) {
    var s = S.byId('staff', staffId);
    if (!s) return;
    var st = S.settings();
    var sw = M.staffWeek(staffId, w.from, w.to);
    var p = M.payoutFor(staffId, w.from, w.to);
    var adj = p ? (Number(p.bonus) || 0) - (Number(p.deduction) || 0) : 0;
    var net = p ? Number(p.total) || 0 : (sw.earned + sw.autoBonus);
    var showBonus = sw.bonusRate > 0;

    var h = '<div class="print-head"><h2>' + esc(st.company) + '</h2>' +
            '<p>تقرير أسبوعي — ' + esc(weekLabel(w)) + '</p></div>';

    h += '<div class="row" style="margin-bottom:14px">' +
      '<div><div class="small muted">الاسم</div><strong style="font-size:1.05rem">' + esc(s.name) + '</strong></div>' +
      '<div><div class="small muted">الوظيفة</div><strong>' + esc(s.role || '—') + '</strong></div>' +
      '<div><div class="small muted">الموبايل</div><strong class="mono">' + telLink(s.phone) + '</strong></div>' +
      '<div><div class="small muted">الأسبوع</div><strong>' + esc(weekLabel(w)) + '</strong></div>' +
      '</div>';

    h += '<div class="grid g4" style="margin-bottom:14px">' +
      stat('المباريات', sw.jobs, 'خلال الأسبوع', '#1d75d8') +
      (sw.countsAttendance
        ? stat('حضور متحقق', sw.verified + ' / ' + sw.jobs, sw.missed ? sw.missed + ' من غير تسجيل' : 'كامل', sw.missed ? '#c1121f' : '#17864a')
        : stat('نوع التسجيل', 'حركة سيارة', 'سائق — مش داخل تقييم الحضور', '#8b97a8')) +
      (sw.countsAttendance
        ? stat('مرات التأخير', sw.late, sw.late ? 'بمتوسط ' + AMB.fmtMins(sw.avgLate) : 'ملتزم', sw.late ? '#a86300' : '#17864a')
        : stat('—', '—', '', '#8b97a8')) +
      stat('الصافي المستحق', fmoney(net),
           jobsXRate(sw) + (sw.autoBonus ? ' + 🎁 ' + fmoney(sw.autoBonus) : ''), '#17864a') +
      '</div>';

    if (!sw.jobs) {
      h += '<div class="note">مفيش مباريات للفرد ده في الأسبوع ده.</div>';
    } else {
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>اليوم</th><th>الملعب</th><th>الموعد</th><th>السيارة</th>' +
        (sw.countsAttendance ? '<th>وصل الساعة</th><th>الالتزام</th>' : '<th>سجّل خروج</th>') +
        '<th>الأجر</th>' + (showBonus ? '<th>🎁 بونص</th>' : '') + '</tr></thead><tbody>';
      sw.rows.forEach(function (r) {
        var j = r.job;
        h += '<tr>' +
          '<td class="nowrap">' + esc(AMB.fmtDayShort(j.date)) + '</td>' +
          '<td>' + esc(M.venueName(j.venueId)) + '</td>' +
          '<td class="num nowrap">' + esc(AMB.fmtTime(j.time)) + '</td>' +
          '<td class="small nowrap">' + esc(M.vehicleName(j.vehicleId)) + '</td>';
        if (sw.countsAttendance) {
          h += '<td class="num nowrap">' + (r.arrive ? esc(AMB.fmtClock(r.arrive.ts)) : '<span class="tag bad">ما سجّلش</span>') + '</td>' +
            '<td class="nowrap">' + (!r.arrive ? '<span class="muted">—</span>'
              : r.lateBy == null ? '<span class="muted">—</span>'
              : r.lateBy === 0 ? '<span class="tag ok">في الميعاد بالظبط</span>'
              : r.lateBy < 0 ? '<span class="tag ok">قبل الموعد بـ ' + esc(AMB.fmtMins(-r.lateBy)) + '</span>'
              : r.lateBy <= (st.lateGraceMin || 15) ? '<span class="tag warn">+' + esc(AMB.fmtMins(r.lateBy)) + '</span>'
              : '<span class="tag bad">متأخر ' + esc(AMB.fmtMins(r.lateBy)) + '</span>') +
            (r.arrive && r.arrive.valid === false ? ' <span class="tag bad">خارج النطاق</span>' : '') + '</td>';
        } else {
          h += '<td class="nowrap">' + (r.depart ? esc(AMB.fmtClock(r.depart.ts)) : '<span class="muted">—</span>') + '</td>';
        }
        h += '<td class="num nowrap">' + fmoney(r.pay) + '</td>';
        if (showBonus) {
          h += '<td class="num nowrap">' + (r.earnsBonus
            ? '<span style="color:var(--ok)">+' + fmoney(sw.bonusRate) + '</span>'
            : '<span class="muted">—</span>' +
              (r.whyNoBonus ? '<div class="sub muted">' + esc(r.whyNoBonus) + '</div>' : '')) + '</td>';
        }
        h += '</tr>';
      });
      h += '</tbody><tfoot><tr style="background:var(--panel2);font-weight:700">' +
        '<td colspan="' + (sw.countsAttendance ? 5 : 4) + '">إجمالي ' + sw.jobs + ' مباراة</td>' +
        '<td class="num nowrap">' + fmoney(sw.earned) + '</td>' +
        (showBonus ? '<td class="num nowrap" style="color:var(--ok)">' +
          (sw.autoBonus ? '+' + fmoney(sw.autoBonus) : '—') + '</td>' : '') +
        '</tr></tfoot></table></div>';
    }

    /* خلاصة المحاسبة */
    h += '<div class="card" style="margin-top:14px"><div class="card-h"><h3>خلاصة المحاسبة</h3></div><div class="card-b">' +
      '<div class="kv"><span class="k">' + esc(jobsXRate(sw)) + '</span><span class="v">' + fmoney(sw.earned) + '</span></div>' +
      (sw.autoBonus ? '<div class="kv"><span class="k">🎁 بونص تلقائي — ' + sw.bonusJobs + ' مباراة × ' + fmoney(sw.bonusRate) +
        '<div class="small muted">' + esc(M.bonusRuleText(sw.bonusRule)) + '</div></span>' +
        '<span class="v" style="color:var(--ok)">+ ' + fmoney(sw.autoBonus) + '</span></div>' : '') +
      (p && Number(p.bonus) ? '<div class="kv"><span class="k">بونص إضافي' + (p.bonusReason ? ' — ' + esc(p.bonusReason) : '') + '</span>' +
        '<span class="v" style="color:var(--ok)">+ ' + fmoney(p.bonus) + '</span></div>' : '') +
      (p && Number(p.deduction) ? '<div class="kv"><span class="k">خصم' + (p.deductionReason ? ' — ' + esc(p.deductionReason) : '') + '</span>' +
        '<span class="v" style="color:var(--bad)">− ' + fmoney(p.deduction) + '</span></div>' : '') +
      '<div class="kv" style="border-top:2px solid var(--line);padding-top:8px;margin-top:4px">' +
        '<span class="k" style="font-weight:700;color:var(--ink)">الصافي المستحق</span>' +
        '<span class="v" style="font-size:1.15rem">' + fmoney(net) + '</span></div>' +
      (p ? '<div class="note ok" style="margin:12px 0 0">✓ اتصرف يوم ' + esc(AMB.fmtDay(p.paidDate)) +
           (p.method ? ' — ' + esc(p.method) : '') + (p.notes ? '<br><span class="small">' + esc(p.notes) + '</span>' : '') + '</div>'
         : '<div class="note warn" style="margin:12px 0 0">لسه ما اتصرفش.</div>') +
      '<div style="margin-top:26px;display:flex;gap:40px;flex-wrap:wrap" class="print-only">' +
        '<div style="flex:1;min-width:150px;border-top:1px solid var(--ink3);padding-top:6px;text-align:center" class="small">توقيع المستلم</div>' +
        '<div style="flex:1;min-width:150px;border-top:1px solid var(--ink3);padding-top:6px;text-align:center" class="small">توقيع الإدارة</div>' +
      '</div>' +
    '</div></div>';

    UI.modal({
      title: '☰ تقرير ' + s.name, size: 'wide', body: h,
      buttons: [
        { text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () { window.print(); return false; } },
        { text: p ? '✎ تعديل الصرف' : '💵 صرف', cls: p ? '' : 'ok',
          onClick: function () { setTimeout(function () { settlePayout(staffId, w); }, 130); } },
        { spacer: true }, { text: 'إغلاق' }
      ]
    });
  }

  /* ---------- تسجيل الصرف ---------- */

  function settlePayout(staffId, w, after) {
    var s = S.byId('staff', staffId);
    var sw = M.staffWeek(staffId, w.from, w.to);
    var p = M.payoutFor(staffId, w.from, w.to);
    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }

    var body =
      '<div class="row" style="margin-bottom:8px">' +
        '<div><div class="small muted">الفرد</div><strong>' + esc(s.name) + '</strong></div>' +
        '<div><div class="small muted">الأسبوع</div><strong>' + esc(weekLabel(w)) + '</strong></div>' +
        '<div><div class="small muted">المباريات</div><strong>' + esc(jobsXRate(sw)) + '</strong></div>' +
        '<div><div class="small muted">المستحق الأساسي</div><strong>' + fmoney(sw.earned) + '</strong></div>' +
      '</div>' +
      (sw.bonusRate > 0
        ? '<div class="note ' + (sw.autoBonus ? 'ok' : 'warn') + '">🎁 <strong>البونص التلقائي:</strong> ' +
          (sw.autoBonus
            ? '<strong>' + fmoney(sw.autoBonus) + '</strong> — ' + sw.bonusJobs + ' مباراة استحقت × ' + fmoney(sw.bonusRate) +
              (sw.bonusJobs < sw.jobs ? ' <span class="small">(' + (sw.jobs - sw.bonusJobs) + ' مباراة ما استحقتش)</span>' : '')
            : 'مفيش — ولا مباراة استحقت البونص الأسبوع ده') +
          '<div class="small muted" style="margin-top:3px">الشرط: ' + esc(M.bonusRuleText(sw.bonusRule)) + '</div></div>'
        : '') +
      (sw.countsAttendance && (sw.missed || sw.late)
        ? '<div class="note warn">للعلم قبل ما تحاسبه: ' +
          (sw.missed ? '<strong>' + sw.missed + '</strong> مباراة ما سجّلش فيها حضور. ' : '') +
          (sw.late ? 'اتأخر <strong>' + sw.late + '</strong> مرة بمتوسط ' + esc(AMB.fmtMins(sw.avgLate)) + '.' : '') +
          '</div>' : '') +
      '<div class="row">' +
        F({ key: 'bonus', label: 'بونص يدوي إضافي (ج)', type: 'number', value: p ? p.bonus : '', min: 0,
            hint: sw.bonusRate ? 'فوق البونص التلقائي' : '' }) +
        F({ key: 'bonusReason', label: 'سبب البونص اليدوي', value: p ? p.bonusReason : '', placeholder: 'مجهود إضافي' }) +
      '</div>' +
      '<div class="row">' +
        F({ key: 'deduction', label: 'خصم (ج)', type: 'number', value: p ? p.deduction : '', min: 0 }) +
        F({ key: 'deductionReason', label: 'سبب الخصم', value: p ? p.deductionReason : '', placeholder: 'تأخير / غياب' }) +
      '</div>' +
      '<div class="note" id="_calc"></div>' +
      '<div class="row">' +
        F({ key: 'paidDate', label: 'تاريخ الصرف', type: 'date', value: p ? p.paidDate : AMB.today() }) +
        F({ key: 'method', label: 'طريقة الصرف', type: 'select', value: p ? p.method : 'كاش',
            options: ['كاش', 'تحويل بنكي', 'انستاباي / محفظة', 'شيك'] }) +
      '</div>' +
      F({ key: 'notes', label: 'ملاحظات', value: p ? p.notes : '' });

    var btns = [{ text: p ? 'حفظ التعديل' : '💵 تسجيل الصرف', cls: 'pri', keepOpen: true, onClick: function (api) {
      var d = UI.readForm(api.body, ids);
      var bonus = Number(d.bonus) || 0, ded = Number(d.deduction) || 0;
      var rec = p ? Object.assign({}, p) : {};
      Object.assign(rec, {
        staffId: staffId, from: w.from, to: w.to,
        jobs: sw.jobs, rate: sw.rate, earned: sw.earned,
        autoBonus: sw.autoBonus, bonusJobs: sw.bonusJobs, bonusRate: sw.bonusRate,
        bonus: bonus, bonusReason: d.bonusReason,
        deduction: ded, deductionReason: d.deductionReason,
        total: sw.earned + sw.autoBonus + bonus - ded,
        paidDate: d.paidDate || AMB.today(), method: d.method, notes: d.notes
      });
      S.put('payouts', rec);
      api.close();
      AMB.toast('تم تسجيل صرف ' + money(rec.total) + ' لـ ' + s.name, 'ok');
      if (after) after();
      return true;
    } }];
    if (p) btns.push({ text: 'إلغاء الصرف', cls: 'danger', keepOpen: true, onClick: function (api) {
      UI.confirm('إلغاء تسجيل الصرف؟', { danger: true, detail: 'الأسبوع هيرجع «لسه ما اتصرفش».' })
        .then(function (ok) { if (ok) { S.remove('payouts', p._id); api.close(); AMB.toast('تم الإلغاء'); if (after) after(); } });
      return false;
    } });
    btns.push({ spacer: true }, { text: 'إغلاق' });

    var m = UI.modal({ title: '💵 محاسبة ' + s.name, body: body, buttons: btns });

    function calc() {
      var b = Number(m.body.querySelector('#' + ids.bonus.id).value) || 0;
      var d2 = Number(m.body.querySelector('#' + ids.deduction.id).value) || 0;
      m.body.querySelector('#_calc').innerHTML =
        fmoney(sw.earned) +
        (sw.autoBonus ? ' + <span style="color:var(--ok)">' + fmoney(sw.autoBonus) + ' 🎁</span>' : '') +
        (b ? ' + ' + fmoney(b) : '') + (d2 ? ' − ' + fmoney(d2) : '') +
        ' = <strong style="font-size:1.1rem">' + fmoney(sw.earned + sw.autoBonus + b - d2) + '</strong>';
    }
    m.body.querySelector('#' + ids.bonus.id).addEventListener('input', calc);
    m.body.querySelector('#' + ids.deduction.id).addEventListener('input', calc);
    calc();
  }

  function settleAll(w) {
    var staff = S.all('staff');
    var pending = staff.map(function (s) {
      var sw = M.staffWeek(s._id, w.from, w.to);
      return { s: s, sw: sw, p: M.payoutFor(s._id, w.from, w.to) };
    }).filter(function (x) { return x.sw.jobs > 0 && !x.p && (x.sw.earned + x.sw.autoBonus) > 0; });

    if (!pending.length) { AMB.toast('مفيش حد مستني الصرف', 'warn'); return; }
    var total = pending.reduce(function (a, x) { return a + x.sw.earned + x.sw.autoBonus; }, 0);
    var bonusTotal = pending.reduce(function (a, x) { return a + x.sw.autoBonus; }, 0);

    UI.confirm('تسجيل صرف لـ ' + pending.length + ' فرد بإجمالي ' + money(total) + '؟', {
      title: '💵 صرف جماعي', yes: 'أيوه، سجّل الصرف',
      detail: (bonusTotal ? 'شامل ' + money(bonusTotal) + ' بونص تلقائي. ' : '') +
              'من غير بونص يدوي ولا خصم، بتاريخ النهاردة كاش. تقدر تعدّل أي واحد بعد كده.'
    }).then(function (ok) {
      if (!ok) return;
      var recs = pending.map(function (x) {
        return {
          staffId: x.s._id, from: w.from, to: w.to,
          jobs: x.sw.jobs, rate: x.sw.rate, earned: x.sw.earned,
          autoBonus: x.sw.autoBonus, bonusJobs: x.sw.bonusJobs, bonusRate: x.sw.bonusRate,
          bonus: 0, deduction: 0, total: x.sw.earned + x.sw.autoBonus,
          paidDate: AMB.today(), method: 'كاش', notes: 'صرف جماعي'
        };
      });
      S.putBatch('payouts', recs);
      AMB.toast('تم تسجيل صرف ' + recs.length + ' فرد', 'ok');
    });
  }

  /* ============================================================
     لم تُحصّل: كل مباراة لعبت ولسه فلوسها ما دخلتش — تحصيل بضغطة
     ============================================================ */

  var dueVenue = '';   /* فلتر النادي في شاشة «لم تُحصّل» */
  var QUICK_METHODS = [
    { m: 'كاش', ic: '💵' },
    { m: 'تحويل بنكي', ic: '🏦' },
    { m: 'انستاباي / محفظة', ic: '📱' }
  ];

  /* المباريات اللي فلوسها لسه ما دخلتش: لعبت (لحد النهارده) ولسه عليها مبلغ،
     ومش مع السواق — دي في العهدة وبتتسلم من شاشة الخزنة */
  function uncollected() {
    var t = AMB.today();
    return billable(S.all('assignments')).filter(function (j) {
      return j.date <= t && dueAmount(j) > 0 && payStatusOf(j) !== PAY.DRIVER;
    }).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
  }

  /* تحصيل فوري: المباريات دي بتبقى «محصّل» بالمبلغ كامل وتاريخ النهارده،
     وبتدخل الخزنة في نفس اليوم */
  function collectNow(jobs, method) {
    var total = jobs.reduce(function (a, j) { return a + dueAmount(j); }, 0);
    UI.confirm('تحصيل ' + money(total) + ' — ' + method + '؟', {
      detail: jobs.length + ' مباراة: ' + jobs.map(function (j) {
        return (sportIcon(j.sport) ? sportIcon(j.sport) + ' ' : '') + M.venueName(j.venueId) + ' ' + AMB.fmtDayShort(j.date) + ' (' + money(dueAmount(j)) + ')';
      }).join('، ')
    }).then(function (ok) {
      if (!ok) return;
      jobs.forEach(function (j) {
        var r = S.byId('assignments', j._id);
        if (!r) return;
        S.put('assignments', Object.assign({}, r, {
          payStatus: PAY.IN, payAmount: Number(r.fee) || 0, payMethod: method,
          payDate: AMB.today(), payTo: '', payDue: ''
        }));
      });
      AMB.toast('✓ اتحصّل ' + money(total) + ' — ' + method, 'ok');
    });
  }

  function viewDue(host) {
    var t = AMB.today();
    var all = uncollected();
    var venues = {};
    all.forEach(function (j) { venues[j.venueId] = 1; });
    var list = dueVenue ? all.filter(function (j) { return j.venueId === dueVenue; }) : all;
    var total = list.reduce(function (a, j) { return a + dueAmount(j); }, 0);
    var nLater = list.filter(function (j) { return payStatusOf(j) === PAY.LATER; }).length;
    var oldest = list[0];

    var h = '<div class="filters no-print"><label>النادي</label><select id="duV"><option value="">كل الأندية</option>' +
      Object.keys(venues).map(function (k) {
        return '<option value="' + esc(k) + '"' + (k === dueVenue ? ' selected' : '') + '>' + esc(M.venueName(k)) + '</option>';
      }).join('') + '</select><span class="spacer"></span>' +
      '<button class="btn sm" id="duOld">🕘 إضافة مباراة قديمة</button>' +
      '<button class="btn sm" id="duPrint">🖨 طباعة</button></div>';

    h += '<div class="print-head"><h2>مباريات لم تُحصّل — ' + esc(AMB.fmtDay(t)) + '</h2></div>';
    h += '<div class="grid g3" style="margin-bottom:14px">' +
      stat('مباريات لم تُحصّل', list.length, nLater ? 'منها ' + nLater + ' مؤجلة باتفاق' : '', list.length ? '#c1121f' : '#17864a') +
      stat('إجمالي المستحق', fmoney(total), dueVenue ? M.venueName(dueVenue) : 'على كل الأندية', '#a86300') +
      stat('أقدم مباراة', oldest ? AMB.fmtDayShort(oldest.date) : '—',
           oldest ? 'من ' + Math.round((AMB.parseDay(t) - AMB.parseDay(oldest.date)) / 86400000) + ' يوم' : 'مفيش متأخرات', '#1d75d8') +
      '</div>';

    if (!list.length) {
      h += '<div class="card"><div class="card-b tight">' + UI.empty('✓', 'كل المباريات اتحصّلت', 'مفيش فلوس متأخرة على أي نادي') + '</div></div>';
      host.innerHTML = h;
      host.querySelector('#duV').onchange = function () { dueVenue = this.value; render(); };
      host.querySelector('#duPrint').onclick = function () { window.print(); };
      host.querySelector('#duOld').onclick = function () { editAssignment(null, '', { legacy: true }); };
      return;
    }

    /* متجمعين بالنادي — عشان النادي غالباً بيدفع كذا مباراة مرة واحدة */
    var groups = {};
    list.forEach(function (j) { (groups[j.venueId] = groups[j.venueId] || []).push(j); });
    var keys = Object.keys(groups).sort(function (a, b) {
      return groups[b].reduce(function (s, j) { return s + dueAmount(j); }, 0) - groups[a].reduce(function (s, j) { return s + dueAmount(j); }, 0);
    });

    keys.forEach(function (k) {
      var g = groups[k], gt = g.reduce(function (s, j) { return s + dueAmount(j); }, 0);
      h += '<div class="card due-club"><div class="card-h"><h3>' + esc(M.venueName(k)) + '</h3>' +
        '<span class="tag bad">' + g.length + ' مباراة · ' + esc(fmoney(gt)) + '</span><span class="spacer"></span>' +
        (g.length > 1 ? '<span class="small muted no-print">تحصيل الكل:</span>' +
          QUICK_METHODS.map(function (q) {
            return '<button class="btn sm no-print" data-all="' + esc(k) + '" data-m="' + esc(q.m) + '">' + q.ic + ' ' + esc(q.m) + '</button>';
          }).join('') : '') +
        '</div><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>اللعبة</th><th>اليوم</th><th>الوقت</th><th>المبلغ</th><th>الحالة</th><th>متأخرة</th><th class="no-print">تحصيل فوري</th></tr></thead><tbody>';
      g.forEach(function (j) {
        var days = Math.round((AMB.parseDay(t) - AMB.parseDay(j.date)) / 86400000);
        var partial = payStatusOf(j) === PAY.IN;
        h += '<tr>' +
          sportCell(j) +
          '<td class="nowrap">' + esc(AMB.fmtDayShort(j.date)) + '</td>' +
          '<td class="num nowrap">' + esc(AMB.fmtTime(j.time)) + '</td>' +
          '<td class="num nowrap"><strong>' + esc(fmoney(dueAmount(j))) + '</strong>' +
            (partial ? '<div class="sub muted">باقي من ' + esc(fmoney(j.fee)) + '</div>' : '') + '</td>' +
          '<td class="nowrap">' + payTag(j) + '</td>' +
          '<td class="num nowrap">' + (days ? '<span style="color:' + (days > 7 ? 'var(--bad)' : 'var(--warn)') + '">' + days + ' يوم</span>' : 'النهارده') + '</td>' +
          '<td class="acts no-print nowrap">' +
            QUICK_METHODS.map(function (q) {
              return '<button class="btn sm ok" data-one="' + j._id + '" data-m="' + esc(q.m) + '" title="' + esc(q.m) + '">' + q.ic + ' ' + esc(q.m.split(' ')[0]) + '</button>';
            }).join(' ') +
            ' <button class="btn sm" data-more="' + j._id + '" title="تحصيل جزئي، تأجيل، أو مع السواق">…</button>' +
          '</td></tr>';
      });
      h += '</tbody></table></div></div>';
    });

    host.innerHTML = h;
    host.querySelector('#duV').onchange = function () { dueVenue = this.value; render(); };
    host.querySelector('#duPrint').onclick = function () { window.print(); };
    host.querySelector('#duOld').onclick = function () { editAssignment(null, '', { legacy: true }); };
    host.querySelectorAll('[data-one]').forEach(function (b) {
      b.onclick = function () { collectNow([S.byId('assignments', b.dataset.one)], b.dataset.m); };
    });
    host.querySelectorAll('[data-all]').forEach(function (b) {
      b.onclick = function () { collectNow(groups[b.dataset.all], b.dataset.m); };
    });
    host.querySelectorAll('[data-more]').forEach(function (b) {
      b.onclick = function () { collectPayment(b.dataset.more); };
    });
  }

  /* ============================================================
     الخزنة العامة: الرصيد دلوقتي، وحساب كل يوم، وحركة الفلوس فيه
     ============================================================ */

  var cashDay = null;   /* اليوم المعروض في شاشة الخزنة */
  var stmtFrom = null, stmtTo = null;   /* فترة كشف الخزنة */
  var EXPENSE_CATS = ['إيجار', 'كهرباء ومياه', 'تليفونات ونت', 'أدوات ومستلزمات طبية', 'مواصلات',
                      'ضيافة وأكل', 'رسوم وتراخيص', 'صيانة المقر', 'أخرى'];
  var DAILY_ITEMS = ['شاي وقهوة ومياه', 'أكل الطاقم', 'مواصلات', 'كارتة / جراج', 'غسيل العربية',
                     'أدوات نظافة', 'كروت شحن', 'نثريات'];
  var CASH_IC = { match: '⚽', extra: '🧾', crew: '👥', payout: '💵', fuel: '⛽', maint: '⚙', expense: '🧾',
                  income: '➕', withdraw: '⇣', deposit: '⇡', adjust: '⚖' };

  function shiftDay(iso, n) {
    var d = AMB.parseDay(iso); d.setDate(d.getDate() + n); return AMB.toISODay(d);
  }

  /* سطر «البند ... المبلغ». open = يظهر حتى والقفل شغّال (حساب المهمة الواحدة) */
  function kvLine(label, amount, sign, color, open) {
    return '<div class="kv"><span class="k">' + label + '</span><span class="v"' +
      (color ? ' style="color:' + color + '"' : '') + '>' + (sign || '') + ' ' +
      esc(open ? money(amount) : fmoney(amount)) + '</span></div>';
  }

  /* مباريات اليوم: مبلغها كام، اتحصّل منها كام، ولسه كام — للعلم، مش داخلة في الصافي غير لما تتحصّل */
  function dueLine(A) {
    if (!A.rows.length) return '';
    var fee = 0, got = 0;
    A.rows.forEach(function (r) {
      fee += Number(r.job.fee) || 0;
      if (r.job.payStatus === 'محصّل') got += M.paidOf(r.job);
    });
    var left = Math.max(0, fee - got);
    return '<div class="note ' + (left ? 'warn' : 'ok') + '" style="margin:0 0 10px">⚽ مبلغ مباريات اليوم ' + esc(fmoney(fee)) +
      ' — اتحصّل منه ' + esc(fmoney(got)) + (left ? ' · <strong>لسه ' + esc(fmoney(left)) + ' عند الأندية</strong> (هيدخل الإيراد يوم ما يتحصّل)' : ' ✓') + '</div>';
  }

  /* كشف الخزنة بشكل واحد في كل الشاشات: الإيراد − المصروفات = الصافي، والصافي بيروح الخزنة */
  function stmtHtml(R, title) {
    var col = function (n) { return n >= 0 ? 'var(--ok)' : 'var(--bad)'; };
    var h = '<div class="stmt">' + (title ? '<div class="stmt-t">' + esc(title) + '</div>' : '');
    h += '<div class="stmt-sec">➕ الإيراد (الفلوس اللي دخلت فعلاً)</div>' +
      kvLine('تحصيل مباريات (' + R.collectedJobs.length + ')', R.collected, '+') +
      (R.otherIn ? kvLine('إيرادات تانية', R.otherIn, '+') : '') +
      '<div class="kv sub"><span class="k">إجمالي الإيراد</span><span class="v" style="color:var(--ok)">' + esc(fmoney(R.revenue)) + '</span></div>';
    h += '<div class="stmt-sec">➖ المصروفات</div>' +
      kvLine('مكافآت الطاقم', R.crew, '−') +
      (R.extra ? kvLine('مصاريف المباريات', R.extra, '−') : '') +
      (R.fuel ? kvLine('بنزين', R.fuel, '−') : '') +
      (R.maint ? kvLine('صيانة', R.maint, '−') : '') +
      (R.otherOut ? kvLine('مصروفات تانية ويومية', R.otherOut, '−') : '') +
      '<div class="kv sub"><span class="k">إجمالي المصروفات</span><span class="v" style="color:var(--bad)">' + esc(fmoney(R.expenses)) + '</span></div>';
    h += '<div class="kv total"><span class="k">✅ الصافي (الإيراد − المصروفات)</span><span class="v" style="color:' + col(R.net) + '">' +
      esc(fmoney(R.net)) + '</span></div>';
    if (R.before) {
      h += '<div class="small muted" style="margin-top:6px">الفترة دي قبل بداية الخزنة — الصافي للعلم بس.</div>';
    } else {
      h += '<div class="stmt-sec">🏦 الخزنة</div>' +
        kvLine('رصيد أول المدة', R.start) +
        kvLine('+ الصافي', R.net, '', col(R.net)) +
        (R.withdraw ? kvLine('سحب المالك', R.withdraw, '−', 'var(--bad)') : '') +
        (R.deposit ? kvLine('إيداع', R.deposit, '+', 'var(--ok)') : '') +
        (R.adjust ? kvLine('تسوية جرد', Math.abs(R.adjust), R.adjust > 0 ? '+' : '−') : '') +
        '<div class="kv total"><span class="k">🏦 رصيد آخر المدة</span><span class="v" style="color:' + col(R.end) + '">' +
        esc(fmoney(R.end)) + '</span></div>';
    }
    return h + '</div>';
  }

  function viewCash(host) {
    var t = AMB.today();
    var day = cashDay || t;
    var op = M.cashOpening();
    var bal = M.cashBalance(t);
    var cust = M.custody();
    var custT = cust.reduce(function (a, c) { return a + c.amount; }, 0);
    var custN = cust.reduce(function (a, c) { return a + c.jobs.length; }, 0);
    var mFrom = t.slice(0, 8) + '01';
    var mMoves = M.cashMoves(op && op.date > mFrom ? op.date : mFrom, t.slice(0, 8) + '31');
    var mIn = 0, mOut = 0;
    mMoves.forEach(function (x) { if (x.dir === 'in') mIn += x.amount; else mOut += x.amount; });

    var h = '<div class="print-head"><h2>' + esc(S.settings().company) + ' — الخزنة</h2>' +
            '<p>' + esc(AMB.fmtDay(day)) + '</p></div>';

    if (!op) {
      h += '<div class="note warn no-print" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
        '<span style="flex:1"><strong>لسه ما حددتش رصيد الخزنة الافتتاحي.</strong> ' +
        'اعد الفلوس اللي في الخزنة دلوقتي واكتبها — الرصيد بيتحسب من اليوم ده. ' +
        'لحد ما تكتبه، الرقم اللي تحت محسوب من أول ما السيستم اشتغل ومش دقيق.</span>' +
        '<button class="btn sm pri" id="cStart">🏦 ابدأ الخزنة</button></div>';
    }

    h += '<div class="grid g4" style="margin-bottom:14px">' +
      stat('🏦 رصيد الخزنة الآن', fmoney(bal),
           op ? 'من رصيد ' + AMB.fmtDayShort(op.date) : 'من غير رصيد افتتاحي', bal >= 0 ? '#17864a' : '#c1121f') +
      stat('💼 مع السواقين', fmoney(custT), custN ? custN + ' مباراة لسه ما اتسلمتش' : 'مفيش عهدة', custT ? '#a86300' : '#17864a') +
      stat('⇡ دخل الشهر ده', fmoney(mIn), AMB.AR_MONTHS[AMB.parseDay(t).getMonth()], '#1d75d8') +
      stat('⇣ خرج الشهر ده', fmoney(mOut), 'مكافآت، بنزين، صيانة، مصروفات', '#7b61ff') +
      '</div>';

    /* كشف الخزنة لفترة — نفس الأرقام اللي المحاسب محتاجها في ورقة واحدة */
    var sF = stmtFrom || (op && op.date > mFrom ? op.date : mFrom), sT = stmtTo || t;
    var SR = M.cashStatement(sF, sT);
    h += '<div class="card"><div class="card-h"><h3>📒 كشف الخزنة</h3><span class="spacer"></span>' +
      '<span class="small muted">من ' + esc(AMB.fmtDayShort(sF)) + ' لـ ' + esc(AMB.fmtDayShort(sT)) + '</span></div><div class="card-b">' +
      '<div class="filters no-print" style="margin-bottom:10px">' +
        '<label>من</label><input type="date" id="sF" value="' + sF + '">' +
        '<label>إلى</label><input type="date" id="sT" value="' + sT + '">' +
        '<button class="btn sm" data-sq="d">النهارده</button>' +
        '<button class="btn sm" data-sq="m">الشهر ده</button>' +
        (op ? '<button class="btn sm" data-sq="op">من بداية الخزنة</button>' : '') +
        '<span class="spacer"></span><button class="btn sm" id="sPrint">🖨 طباعة الكشف</button>' +
      '</div>' + stmtHtml(SR) +
      '<div class="hint" style="margin-top:8px">قاعدة واحدة: كل بند بيتحسب يوم ما الفلوس دخلت أو خرجت فعلاً. ' +
      'المباريات اللي لسه ما اتحصّلتش مش داخلة هنا — ظاهرة في «⏳ لم تُحصّل».</div>' +
      '</div></div>';

    h += '<div class="filters no-print">' +
      '<button class="btn sm pri" data-cnew="expense">− مصروف</button>' +
      '<button class="btn sm" data-cnew="income">+ إيراد تاني</button>' +
      '<button class="btn sm" data-cnew="withdraw">⇣ سحب المالك</button>' +
      '<button class="btn sm" id="cWdr">📤 كشف السحوبات</button>' +
      '<button class="btn sm" id="cProfit">📈 أرباح الأيام</button>' +
      '<button class="btn sm" data-cnew="deposit">⇡ إيداع</button>' +
      '<button class="btn sm acc" id="cCount">⚖ جرد الخزنة</button>' +
      '<button class="btn sm ok" id="cSettle">🧾 تصفية الفترة</button>' +
      '<span class="spacer"></span>' +
      '<button class="btn sm" id="cOpen">' + (op ? 'الرصيد الافتتاحي' : 'ابدأ الخزنة') + '</button>' +
      '<button class="btn sm" id="cExp">⤓ كشف الشهر</button>' +
      '<button class="btn sm danger" id="cFresh">♻ بداية جديدة</button></div>';

    /* آخر تصفية */
    var lastS = lastSettle();
    if (lastS) {
      h += '<div class="note ok no-print" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
        '<span style="flex:1">🧾 آخر تصفية: <strong>' + esc(AMB.fmtDay(lastS.to)) + '</strong> — اتسحب ' + esc(fmoney(lastS.withdrawn || 0)) +
        '، واترحّل ' + esc(fmoney(lastS.carried)) + ' للفترة الجديدة.</span>' +
        '<button class="btn sm" id="cSettles">سجل التصفيات</button></div>';
    }

    /* المصروفات اليومية: إدخال سريع (بند + مبلغ) لليوم المعروض */
    var daily = S.all('cash').filter(function (c) { return c.type === 'expense' && c.daily && c.date === day; })
      .sort(function (a, b) { return (a._ts || 0) - (b._ts || 0); });
    var dailyT = daily.reduce(function (a, c) { return a + (Number(c.amount) || 0); }, 0);
    h += '<div class="card no-print"><div class="card-h"><h3>☕ مصروفات يومية — ' + esc(AMB.fmtDayShort(day)) + '</h3>' +
      '<span class="spacer"></span><strong>' + esc(fmoney(dailyT)) + '</strong></div><div class="card-b">' +
      '<div class="row" style="align-items:end">' +
        '<div class="field" style="margin:0;flex:2"><label>البند</label>' +
          '<input type="text" id="dxItem" list="dxItems" placeholder="شاي ومياه، أكل الطاقم، كارتة...">' +
          '<datalist id="dxItems">' + DAILY_ITEMS.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist></div>' +
        '<div class="field" style="margin:0"><label>المبلغ (ج)</label><input type="number" id="dxAmt" min="0" step="5" inputmode="numeric"></div>' +
        '<button class="btn pri" id="dxAdd" style="margin-bottom:1px">+ إضافة</button>' +
      '</div>' +
      (daily.length
        ? '<ul class="mv-list" style="margin-top:10px">' + daily.map(function (c) {
            return '<li><span>🧾 ' + esc(c.category || 'مصروف') + (c.note ? ' <span class="muted small">' + esc(c.note) + '</span>' : '') + '</span>' +
              '<span class="num out">− ' + esc(fmoney(c.amount)) + '</span>' +
              '<button class="btn sm ghost" data-dxdel="' + c._id + '" title="حذف">✕</button></li>';
          }).join('') + '</ul>'
        : '<div class="small muted" style="margin-top:8px">مفيش مصروفات يومية متسجلة لليوم ده.</div>') +
      '</div></div>';

    /* العهدة: فلوس اتحصّلت ولسه مع السواق */
    if (cust.length) {
      h += '<div class="card no-print"><div class="card-h"><h3>💼 فلوس مع السواقين</h3><span class="spacer"></span>' +
        '<span class="small muted">اتحصّلت من الأندية ولسه ما دخلتش الخزنة</span></div><ul class="list">';
      cust.forEach(function (c, i) {
        h += '<li><div style="flex:1;min-width:0"><div class="ttl">' + esc(c.staffId ? M.staffName(c.staffId) : 'مش محدد مين') + '</div>' +
          '<div class="sub">' + esc(c.jobs.map(function (j) { return M.venueName(j.venueId) + ' ' + AMB.fmtDayShort(j.date); }).join('، ')) + '</div></div>' +
          '<strong class="num nowrap">' + esc(fmoney(c.amount)) + '</strong>' +
          '<button class="btn sm ok" data-hand="' + i + '">✓ استلمتها</button></li>';
      });
      h += '</ul></div>';
    }

    /* اختيار اليوم */
    h += '<div class="filters no-print">' +
      '<button class="btn sm" id="dPrev">‹ اليوم اللي قبله</button>' +
      '<input type="date" id="dPick" value="' + day + '">' +
      '<button class="btn sm" id="dNext">اللي بعده ›</button>' +
      (day !== t ? '<button class="btn sm" id="dToday">النهارده</button>' : '') +
      '<strong>' + esc(AMB.fmtDay(day)) + '</strong>' +
      '<span class="spacer"></span><button class="btn sm" id="dPrint">🖨 طباعة اليوم</button></div>';

    var A = M.dayAccount(day);
    h += '<div class="grid g2">';

    /* 1) حساب اليوم: المباريات ومصروفات اليوم والمتبقي */
    h += '<div class="card"><div class="card-h"><h3>📊 حساب اليوم</h3></div><div class="card-b">';
    if (A.rows.length) {
      h += '<div class="tbl-wrap" style="margin-bottom:10px"><table class="tbl"><thead><tr>' +
        '<th>المباراة</th><th>المبلغ</th><th>الطاقم</th><th>مصاريف</th><th>الصافي</th></tr></thead><tbody>';
      A.rows.forEach(function (r) {
        var j = r.job, ic = sportIcon(j.sport);
        h += '<tr data-job="' + j._id + '" style="cursor:pointer">' +
          '<td>' + (ic ? ic + ' ' : '') + esc(M.venueName(j.venueId)) + ' <span class="muted small">' + esc(AMB.fmtTime(j.time)) + '</span></td>' +
          '<td class="num nowrap">' + esc(fmoney(j.fee)) + '</td>' +
          '<td class="num nowrap">' + esc(fmoney(r.cost.crew)) + '</td>' +
          '<td class="num nowrap">' + (r.cost.extra ? esc(fmoney(r.cost.extra)) : '<span class="muted">—</span>') + '</td>' +
          '<td class="num nowrap" style="color:' + (r.cost.profit >= 0 ? 'var(--ok)' : 'var(--bad)') + '"><strong>' +
            esc(fmoney(r.cost.profit)) + '</strong></td></tr>';
      });
      h += '</tbody></table></div>';
    } else {
      h += '<div class="small muted" style="margin-bottom:10px">مفيش مباريات اليوم ده.</div>';
    }

    var lines = [];
    A.fuel.forEach(function (f) {
      lines.push('<li data-mv="fuel|' + f._id + '"><span>⛽ بنزين ' + esc(M.vehicleName(f.vehicleId)) +
        (f.liters ? ' <span class="muted small">' + esc(num(f.liters)) + ' لتر</span>' : '') + '</span>' +
        '<span class="num out">− ' + esc(fmoney(f.total)) + '</span></li>');
    });
    A.maint.forEach(function (m) {
      lines.push('<li data-mv="maintenance|' + m._id + '"><span>⚙ صيانة ' + esc(M.vehicleName(m.vehicleId)) +
        ' <span class="muted small">' + esc(m.type || '') + '</span></span>' +
        '<span class="num out">− ' + esc(fmoney(m.cost)) + '</span></li>');
    });
    A.other.forEach(function (c) {
      var isIn = c.type === 'income';
      lines.push('<li data-mv="cash|' + c._id + '"><span>' + (isIn ? '➕ ' : '🧾 ') + esc(c.category || M.CASH_TYPES[c.type].t) +
        (c.note ? ' <span class="muted small">' + esc(c.note) + '</span>' : '') + '</span>' +
        '<span class="num ' + (isIn ? 'in' : 'out') + '">' + (isIn ? '+ ' : '− ') + esc(fmoney(c.amount)) + '</span></li>');
    });
    if (lines.length) {
      h += '<div class="small muted" style="margin-bottom:4px">مصروفات اليوم</div><ul class="mv-list">' + lines.join('') + '</ul>';
    }

    h += dueLine(A) + stmtHtml(M.cashStatement(day, day), 'حساب اليوم') +
      '<div class="hint" style="margin-top:6px">الإيراد بيتحسب يوم ما الفلوس تتحصّل فعلاً. مكافآت الطاقم بتتخصم يوم المباراة.</div>' +
      '</div></div>';

    /* 2) حركة الخزنة في اليوم: رصيد أول اليوم + الداخل − الخارج = رصيد آخره */
    var moves = M.cashMoves(day, day);
    var before = op && day < op.date;
    var startBal = before ? null : (op && day === op.date ? Number(op.amount) || 0 : M.cashBalance(shiftDay(day, -1)));
    var dIn = 0, dOut = 0;
    moves.forEach(function (x) { if (x.dir === 'in') dIn += x.amount; else dOut += x.amount; });

    h += '<div class="card"><div class="card-h"><h3>🏦 حركة الخزنة في اليوم</h3></div><div class="card-b">';
    if (before) {
      h += '<div class="note warn">اليوم ده قبل بداية الخزنة (الرصيد الافتتاحي يوم ' + esc(AMB.fmtDay(op.date)) +
           ') — الحركة ظاهرة للعلم بس ومش داخلة في الرصيد.</div>';
    } else {
      h += kvLine('رصيد أول اليوم', startBal, '', startBal < 0 ? 'var(--bad)' : '');
    }
    if (moves.length) {
      h += '<ul class="mv-list">' + moves.map(function (x) {
        return '<li data-mv="' + x.col + '|' + x.ref + '"><span>' + (CASH_IC[x.src] || '•') + ' ' + esc(x.label) + '</span>' +
          '<span class="num ' + x.dir + '">' + (x.dir === 'in' ? '+ ' : '− ') + esc(fmoney(x.amount)) + '</span></li>';
      }).join('') + '</ul>';
    } else {
      h += '<div class="small muted" style="margin:8px 0">مفيش فلوس دخلت أو خرجت اليوم ده.</div>';
    }
    h += '<div class="day-sum">' +
      kvLine('داخل', dIn, '+', 'var(--ok)') + kvLine('خارج', dOut, '−', 'var(--bad)') +
      (before ? '' : '<div class="kv total"><span class="k">رصيد آخر اليوم</span><span class="v">' +
        esc(fmoney(startBal + dIn - dOut)) + '</span></div>') +
      '</div></div></div>';

    h += '</div>'; /* grid */

    host.innerHTML = h;

    var openBtn = function () { openingCash(); };
    var cs = host.querySelector('#cStart'); if (cs) cs.onclick = openBtn;
    host.querySelector('#cOpen').onclick = openBtn;
    host.querySelector('#cCount').onclick = countCash;
    host.querySelector('#cSettle').onclick = settlePeriod;
    host.querySelector('#cFresh').onclick = freshStart;
    host.querySelector('#cWdr').onclick = function () { withdrawSheet(); };
    host.querySelector('#cProfit').onclick = function () {
      profitSheet(function (d) { cashDay = d; render(); setTimeout(function () {
        var c = host.querySelector('#dPick'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }, 50); });
    };
    host.querySelector('#sF').onchange = function () { if (this.value) { stmtFrom = this.value; if (!stmtTo || stmtTo < this.value) stmtTo = sT < this.value ? this.value : sT; render(); } };
    host.querySelector('#sT').onchange = function () { if (this.value) { stmtTo = this.value; if (!stmtFrom || stmtFrom > this.value) stmtFrom = sF > this.value ? this.value : sF; render(); } };
    host.querySelectorAll('[data-sq]').forEach(function (b) {
      b.onclick = function () {
        var q = b.dataset.sq;
        if (q === 'd') { stmtFrom = t; stmtTo = t; }
        else if (q === 'm') { stmtFrom = null; stmtTo = null; }
        else if (q === 'op' && op) { stmtFrom = op.date; stmtTo = t; }
        render();
      };
    });
    host.querySelector('#sPrint').onclick = function () {
      var w = UI.modal({ title: 'كشف الخزنة', body: '<div class="print-head"><h2>' + esc(S.settings().company) + ' — كشف الخزنة</h2>' +
        '<p>من ' + esc(AMB.fmtDay(sF)) + ' إلى ' + esc(AMB.fmtDay(sT)) + '</p></div>' + stmtHtml(SR),
        buttons: [{ text: '🖨 طباعة', cls: 'pri', keepOpen: true, onClick: function () { window.print(); } }, { spacer: true }, { text: 'إغلاق' }] });
      return w;
    };
    var cs2 = host.querySelector('#cSettles'); if (cs2) cs2.onclick = settleHistory;
    var dxI = host.querySelector('#dxItem'), dxA = host.querySelector('#dxAmt');
    function addDaily() {
      var amt = Number(dxA.value) || 0, item = dxI.value.trim();
      if (!item) { AMB.toast('اكتب البند', 'error'); dxI.focus(); return; }
      if (amt <= 0) { AMB.toast('اكتب المبلغ', 'error'); dxA.focus(); return; }
      S.put('cash', { type: 'expense', dir: 'out', daily: true, date: day, amount: amt, category: item, method: 'كاش' }) && AMB.toast('✓ اتسجل ' + item + ' — ' + money(amt), 'ok');
    }
    host.querySelector('#dxAdd').onclick = addDaily;
    dxA.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addDaily(); } });
    host.querySelectorAll('[data-dxdel]').forEach(function (b) {
      b.onclick = function () {
        var c = S.byId('cash', b.dataset.dxdel);
        UI.confirm('حذف «' + c.category + '» ' + money(c.amount) + '؟', { danger: true }).then(function (ok) { if (ok) S.remove('cash', c._id); });
      };
    });
    host.querySelectorAll('[data-cnew]').forEach(function (b) { b.onclick = function () { editCash(null, b.dataset.cnew); }; });
    host.querySelectorAll('[data-hand]').forEach(function (b) { b.onclick = function () { handOver(cust[+b.dataset.hand]); }; });
    host.querySelector('#dPrev').onclick = function () { cashDay = shiftDay(day, -1); render(); };
    host.querySelector('#dNext').onclick = function () { cashDay = shiftDay(day, 1); render(); };
    var dt = host.querySelector('#dToday'); if (dt) dt.onclick = function () { cashDay = null; render(); };
    host.querySelector('#dPick').onchange = function () { cashDay = this.value || null; render(); };
    host.querySelector('#dPrint').onclick = function () { window.print(); };
    host.querySelectorAll('[data-job]').forEach(function (r) { r.onclick = function () { jobDetail(r.dataset.job); }; });
    host.querySelectorAll('[data-mv]').forEach(function (li) {
      li.style.cursor = 'pointer';
      li.onclick = function () {
        var p = li.dataset.mv.split('|'), col = p[0], id = p[1];
        if (col === 'assignments') jobDetail(id);
        else if (col === 'fuel') editFuel(id);
        else if (col === 'maintenance') editMaint(id);
        else if (col === 'cash') editCash(id);
        else if (col === 'payouts') {
          var po = S.byId('payouts', id);
          if (po) staffWeekReport(po.staffId, { from: po.from, to: po.to });
        }
      };
    });

    /* كشف حركة الخزنة للشهر بتاع اليوم المعروض — برصيد بعد كل حركة */
    host.querySelector('#cExp').onclick = function () {
      var f = day.slice(0, 8) + '01';
      var to = AMB.toISODay(new Date(+day.slice(0, 4), +day.slice(5, 7), 0));   /* آخر يوم في الشهر */
      if (op && op.date > f) f = op.date;
      var run = op && f === op.date ? Number(op.amount) || 0 : (M.cashBalance(shiftDay(f, -1)) || 0);
      var rows = [['كشف الخزنة', f, 'إلى', to], [], ['رصيد أول الفترة', '', '', '', run], [],
                  ['التاريخ', 'البيان', 'داخل', 'خارج', 'الرصيد']];
      M.cashMoves(f, to).forEach(function (x) {
        run += x.dir === 'in' ? x.amount : -x.amount;
        rows.push([x.date, x.label, x.dir === 'in' ? x.amount : '', x.dir === 'out' ? x.amount : '', run]);
      });
      rows.push([], ['رصيد آخر الفترة', '', '', '', run]);
      UI.downloadCSV('كشف-الخزنة-' + day.slice(0, 7) + '.csv', rows);
      AMB.toast('تم التصدير', 'ok');
    };
  }

  /* كشف سحوبات المالك لفترة — كل سحب (يدوي أو من التصفية) بتاريخه ومبلغه وملاحظته، والإجمالي */
  function withdrawSheet(f0, t0) {
    var t = AMB.today();
    var op = M.cashOpening();
    var from = f0 || t.slice(0, 8) + '01', to = t0 || t;
    var m = UI.modal({ title: '📤 كشف سحوبات المالك', size: 'wide', body: '',
      buttons: [
        { text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () { window.print(); return false; } },
        { text: '⤓ Excel', keepOpen: true, onClick: function () {
            var L = list();
            var rows = [['كشف سحوبات المالك'], ['من', from, 'إلى', to], [], ['التاريخ', 'البيان', 'السبب', 'المبلغ']];
            L.forEach(function (c) { rows.push([c.date, c.category || 'سحب المالك', c.note || '', Number(c.amount) || 0]); });
            rows.push([], ['الإجمالي', '', '', total(L)], ['عدد السحوبات', L.length]);
            UI.downloadCSV('سحوبات-المالك_' + from + '_' + to + '.csv', rows);
            AMB.toast('تم التصدير', 'ok');
            return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ] });
    function list() {
      return S.all('cash').filter(function (c) { return c.type === 'withdraw' && c.date && c.date >= from && c.date <= to && Number(c.amount) > 0; })
        .sort(function (a, b) { return a.date === b.date ? (a._ts || 0) - (b._ts || 0) : a.date.localeCompare(b.date); });
    }
    function total(L) { return L.reduce(function (a, c) { return a + (Number(c.amount) || 0); }, 0); }
    function draw() {
      var L = list(), T = total(L);
      var h = '<div class="print-head"><h2>' + esc(S.settings().company) + ' — كشف سحوبات المالك</h2>' +
        '<p>من ' + esc(AMB.fmtDay(from)) + ' إلى ' + esc(AMB.fmtDay(to)) + '</p></div>' +
        '<div class="filters no-print">' +
          '<label>من</label><input type="date" id="wF" value="' + from + '">' +
          '<label>إلى</label><input type="date" id="wT" value="' + to + '">' +
          '<button class="btn sm" data-wq="m">الشهر ده</button>' +
          '<button class="btn sm" data-wq="pm">الشهر اللي فات</button>' +
          '<button class="btn sm" data-wq="y">السنة</button>' +
          (op ? '<button class="btn sm" data-wq="op">من بداية الخزنة</button>' : '') +
        '</div>' +
        '<div class="grid g2" style="margin-bottom:12px">' +
          stat('⇣ إجمالي السحوبات', fmoney(T), AMB.fmtDayShort(from) + ' — ' + AMB.fmtDayShort(to), '#c1121f') +
          stat('عدد السحوبات', L.length, '', '#7b61ff') + '</div>';
      if (!L.length) {
        h += '<div class="note">مفيش سحوبات في الفترة دي.</div>';
      } else {
        h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>التاريخ</th><th>البيان</th><th>السبب</th><th>المبلغ</th></tr></thead><tbody>' +
          L.map(function (c, i) {
            return '<tr data-wid="' + c._id + '" style="cursor:pointer"><td class="num">' + (i + 1) + '</td>' +
              '<td class="nowrap">' + esc(AMB.fmtDay(c.date)) + '</td>' +
              '<td>' + esc(c.category || 'سحب المالك') + '</td>' +
              '<td class="small">' + esc(c.note || '—') + '</td>' +
              '<td class="num nowrap"><strong>' + esc(fmoney(c.amount)) + '</strong></td></tr>';
          }).join('') +
          '</tbody><tfoot><tr><td colspan="4"><strong>الإجمالي</strong></td><td class="num nowrap"><strong>' + esc(fmoney(T)) + '</strong></td></tr></tfoot></table></div>';
      }
      m.setBody(h);
      m.body.querySelector('#wF').onchange = function () { if (this.value) { from = this.value; if (to < from) to = from; draw(); } };
      m.body.querySelector('#wT').onchange = function () { if (this.value) { to = this.value; if (from > to) from = to; draw(); } };
      m.body.querySelectorAll('[data-wq]').forEach(function (b) {
        b.onclick = function () {
          var q = b.dataset.wq, d = new Date();
          if (q === 'm') { from = t.slice(0, 8) + '01'; to = t; }
          else if (q === 'pm') { from = AMB.toISODay(new Date(d.getFullYear(), d.getMonth() - 1, 1)); to = AMB.toISODay(new Date(d.getFullYear(), d.getMonth(), 0)); }
          else if (q === 'y') { from = t.slice(0, 4) + '-01-01'; to = t; }
          else if (q === 'op' && op) { from = op.date; to = t; }
          draw();
        };
      });
      m.body.querySelectorAll('[data-wid]').forEach(function (tr) {
        tr.onclick = function () { m.close(); editCash(tr.dataset.wid); };
      });
    }
    draw();
  }

  /* أرباح الأيام: لكل يوم في الفترة — إيراد مبارياته (اتحصّلت أو لأ) + إيرادات تانية،
     ناقص كل مصروفات اليوم (مكافآت الطاقم، مصاريف المباريات، بنزين، صيانة، مصروفات تانية)
     = صافي ربح اليوم. ده حساب ربح مش حساب خزنة: سحب المالك والإيداع مش داخلين. */
  function profitSheet(onPick) {
    var t = AMB.today();
    var from = t.slice(0, 8) + '01', to = t;
    var COLS = [['revenue', 'الإيراد'], ['crew', 'مكافآت الطاقم'], ['extra', 'مصاريف المباريات'],
                ['fuelT', 'بنزين'], ['maintT', 'صيانة'], ['otherOut', 'مصروفات تانية']];
    var m = UI.modal({ title: '📈 أرباح الأيام — الإيراد والمصروفات والصافي', size: 'wide', body: '',
      buttons: [
        { text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () { window.print(); return false; } },
        { text: '⤓ Excel', keepOpen: true, onClick: function () {
            var D = calc();
            var rows = [['أرباح الأيام'], ['من', from, 'إلى', to], [],
              ['اليوم', 'عدد المباريات'].concat(COLS.map(function (c) { return c[1]; }), ['إجمالي المصروفات', 'صافي الربح'])];
            D.days.forEach(function (r) {
              rows.push([r.day, r.n].concat(COLS.map(function (c) { return r[c[0]]; }), [r.exp, r.net]));
            });
            rows.push([], ['الإجمالي', D.T.n].concat(COLS.map(function (c) { return D.T[c[0]]; }), [D.T.exp, D.T.net]));
            UI.downloadCSV('أرباح-الأيام_' + from + '_' + to + '.csv', rows);
            AMB.toast('تم التصدير', 'ok');
            return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ] });
    function calc() {
      var days = [], T = { n: 0, exp: 0, net: 0 };
      COLS.forEach(function (c) { T[c[0]] = 0; });
      var d = AMB.parseDay(from), end = AMB.parseDay(to), guard = 0;
      while (d <= end && guard++ < 800) {
        var iso = AMB.toISODay(d);
        var A = M.dayAccount(iso);
        var r = { day: iso, n: A.rows.length, revenue: A.revenue + A.otherIn, crew: A.crew, extra: A.extra,
                  fuelT: A.fuelT, maintT: A.maintT, otherOut: A.otherOut };
        r.exp = r.crew + r.extra + r.fuelT + r.maintT + r.otherOut;
        r.net = r.revenue - r.exp;
        if (r.n || r.revenue || r.exp) {
          days.push(r);
          T.n += r.n; T.exp += r.exp; T.net += r.net;
          COLS.forEach(function (c) { T[c[0]] += r[c[0]]; });
        }
        d.setDate(d.getDate() + 1);
      }
      return { days: days, T: T };
    }
    function money(v, neg) {
      if (!v) return '<span class="muted">—</span>';
      return esc(fmoney(v));
    }
    function netCell(v, tag) {
      return '<' + tag + ' class="num nowrap" style="color:' + (v >= 0 ? 'var(--ok)' : 'var(--bad)') + '"><strong>' + esc(fmoney(v)) + '</strong></' + tag + '>';
    }
    function draw() {
      var D = calc(), T = D.T;
      var h = '<div class="print-head"><h2>' + esc(S.settings().company) + ' — أرباح الأيام</h2>' +
        '<p>من ' + esc(AMB.fmtDay(from)) + ' إلى ' + esc(AMB.fmtDay(to)) + '</p></div>' +
        '<div class="filters no-print">' +
          '<label>من</label><input type="date" id="pF" value="' + from + '">' +
          '<label>إلى</label><input type="date" id="pT" value="' + to + '">' +
          '<button class="btn sm" data-pq="d">النهارده</button>' +
          '<button class="btn sm" data-pq="y1">امبارح</button>' +
          '<button class="btn sm" data-pq="m">الشهر ده</button>' +
          '<button class="btn sm" data-pq="pm">الشهر اللي فات</button>' +
        '</div>' +
        '<div class="grid g4" style="margin-bottom:12px">' +
          stat('➕ الإيراد', fmoney(T.revenue), T.n + ' مباراة', '#1d75d8') +
          stat('➖ المصروفات', fmoney(T.exp), 'طاقم، بنزين، صيانة، تانية', '#c1121f') +
          stat('✅ صافي الربح', fmoney(T.net), D.days.length + ' يوم فيه شغل', T.net >= 0 ? '#17864a' : '#c1121f') +
          stat('متوسط ربح اليوم', fmoney(D.days.length ? Math.round(T.net / D.days.length) : 0), 'على أيام الشغل', '#7b61ff') +
        '</div>';
      if (!D.days.length) {
        h += '<div class="note">مفيش مباريات ولا مصروفات في الفترة دي.</div>';
      } else {
        h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>اليوم</th><th>مباريات</th>' +
          COLS.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') +
          '<th>إجمالي المصروفات</th><th>صافي الربح</th></tr></thead><tbody>' +
          D.days.map(function (r) {
            return '<tr data-pday="' + r.day + '" style="cursor:pointer"><td class="nowrap">' + esc(AMB.fmtDay(r.day)) + '</td>' +
              '<td class="num">' + (r.n || '<span class="muted">—</span>') + '</td>' +
              COLS.map(function (c) { return '<td class="num nowrap">' + money(r[c[0]]) + '</td>'; }).join('') +
              '<td class="num nowrap">' + money(r.exp) + '</td>' + netCell(r.net, 'td') + '</tr>';
          }).join('') +
          '</tbody><tfoot><tr><td><strong>الإجمالي</strong></td><td class="num"><strong>' + T.n + '</strong></td>' +
          COLS.map(function (c) { return '<td class="num nowrap"><strong>' + money(T[c[0]]) + '</strong></td>'; }).join('') +
          '<td class="num nowrap"><strong>' + money(T.exp) + '</strong></td>' + netCell(T.net, 'td') + '</tr></tfoot></table></div>' +
          '<div class="hint no-print" style="margin-top:8px">اضغط على أي يوم يفتحلك «حساب اليوم» بالتفصيل. ' +
          'الإيراد هنا محسوب على يوم المباراة حتى لو لسه ما اتحصّلتش — ده ربح الشغل، مش الفلوس اللي في الخزنة. ' +
          'سحب المالك مش مصروف ومش داخل هنا.</div>';
      }
      m.setBody(h);
      m.body.querySelector('#pF').onchange = function () { if (this.value) { from = this.value; if (to < from) to = from; draw(); } };
      m.body.querySelector('#pT').onchange = function () { if (this.value) { to = this.value; if (from > to) from = to; draw(); } };
      m.body.querySelectorAll('[data-pq]').forEach(function (b) {
        b.onclick = function () {
          var q = b.dataset.pq, d = new Date();
          if (q === 'd') { from = t; to = t; }
          else if (q === 'y1') { var y = new Date(); y.setDate(y.getDate() - 1); from = to = AMB.toISODay(y); }
          else if (q === 'm') { from = t.slice(0, 8) + '01'; to = t; }
          else if (q === 'pm') { from = AMB.toISODay(new Date(d.getFullYear(), d.getMonth() - 1, 1)); to = AMB.toISODay(new Date(d.getFullYear(), d.getMonth(), 0)); }
          draw();
        };
      });
      m.body.querySelectorAll('[data-pday]').forEach(function (tr) {
        tr.onclick = function () { m.close(); if (onPick) onPick(tr.dataset.pday); };
      });
    }
    draw();
  }

  /* حركة يدوية: مصروف، إيراد تاني، سحب المالك، إيداع (والجرد بيتفتح هنا عشان يتمسح بس) */
  function editCash(id, type) {
    var rec = id ? Object.assign({}, S.byId('cash', id))
                 : { type: type || 'expense', date: cashDay || AMB.today(), amount: '', category: '', method: 'كاش', note: '' };
    if (!rec || rec._del) return;
    var T = M.CASH_TYPES;
    var KINDS = ['expense', 'income', 'withdraw', 'deposit'];
    var fixed = KINDS.indexOf(rec.type) < 0;   /* جرد أو رصيد افتتاحي — نوعه ما يتغيرش */
    var cur = rec.type;
    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }
    var PH = { expense: 'إيجار، تليفونات، أدوات...', income: 'مصدره', withdraw: 'مين سحب وليه', deposit: 'منين' };

    var body =
      (fixed
        ? '<div class="note">' + esc(T[rec.type].t) + (rec.counted != null ? ' — المعدود فعلاً ' + esc(money(rec.counted)) : '') + '</div>'
        : '<div class="field"><label>نوع الحركة</label><div class="seg" id="_ck" style="margin:0">' +
            KINDS.map(function (k) {
              return '<button type="button" data-k="' + k + '" class="' + (k === cur ? 'on' : '') + '">' + esc(T[k].t) + '</button>';
            }).join('') + '</div></div>') +
      '<div class="row">' +
        F({ key: 'date', label: 'التاريخ', type: 'date', value: rec.date, req: true }) +
        F({ key: 'amount', label: 'المبلغ (ج)', type: 'number', value: rec.amount, min: 0, step: 10, req: true }) +
      '</div>' +
      '<div class="row">' +
        '<div class="field"><label for="_cat">البند</label>' +
          '<input type="text" id="_cat" list="_cats" value="' + esc(rec.category || '') + '" placeholder="' + esc(PH[cur] || '') + '">' +
          '<datalist id="_cats">' + EXPENSE_CATS.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></div>' +
        F({ key: 'method', label: 'الطريقة', type: 'select', value: rec.method || 'كاش', options: PAY_METHODS }) +
      '</div>' +
      F({ key: 'note', label: 'ملاحظات', value: rec.note, placeholder: 'اختياري — رقم الإيصال مثلاً' });

    var btns = [{ text: id ? 'حفظ' : 'تسجيل', cls: 'pri', keepOpen: true, onClick: function (api) {
      var d = UI.readForm(api.body, ids);
      var amt = Number(d.amount) || 0;
      if (!d.date) { AMB.toast('التاريخ مطلوب', 'error'); return false; }
      if (amt <= 0) { AMB.toast('اكتب المبلغ', 'error'); return false; }
      Object.assign(rec, d, { amount: amt, type: cur, category: api.body.querySelector('#_cat').value.trim() });
      if (!fixed) rec.dir = T[cur].dir;
      if (!S.put('cash', rec)) return false;
      api.close();
      AMB.toast('تم تسجيل ' + T[cur].t + ' ' + money(amt), 'ok');
      return true;
    } }];
    if (id) btns.push({ text: 'حذف', cls: 'danger', keepOpen: true, onClick: function (api) {
      UI.confirm('حذف الحركة دي؟', { danger: true, detail: T[rec.type].t + ' ' + money(rec.amount) + ' — هتتشال من الخزنة.' })
        .then(function (ok) { if (ok) { S.remove('cash', id); api.close(); AMB.toast('تم الحذف'); } });
      return false;
    } });
    btns.push({ spacer: true }, { text: 'إغلاق' });

    var m = UI.modal({ title: (id ? 'تعديل ' : '') + '🏦 ' + T[cur].t, size: 'narrow', body: body, buttons: btns });
    var seg = m.body.querySelector('#_ck');
    if (seg) seg.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        seg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
        cur = b.dataset.k;
        m.body.querySelector('#_cat').placeholder = PH[cur] || '';
        m.el.querySelector('.modal-h h3').textContent = (id ? 'تعديل ' : '') + '🏦 ' + T[cur].t;
      };
    });
  }

  /* الرصيد الافتتاحي: الفلوس اللي في الخزنة أول يوم معيّن — الحساب بيبدأ منه */
  function openingCash() {
    var op = M.cashOpening();
    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }
    UI.modal({
      title: '🏦 رصيد الخزنة الافتتاحي', size: 'narrow',
      body: '<p class="small muted">اعد الفلوس اللي في الخزنة واكتبها. السيستم بيحسب الرصيد من أول اليوم ده: ' +
            'أي تحصيل أو صرف قبله مش هيتحسب.</p>' +
            '<div class="row">' +
              F({ key: 'date', label: 'أول يوم', type: 'date', value: op ? op.date : AMB.today(), req: true }) +
              F({ key: 'amount', label: 'الفلوس اللي في الخزنة (ج)', type: 'number', value: op ? op.amount : '', min: 0, step: 10 }) +
            '</div>',
      buttons: [{ text: 'حفظ', cls: 'pri', keepOpen: true, onClick: function (api) {
          var d = UI.readForm(api.body, ids);
          if (!d.date) { AMB.toast('اختار اليوم', 'error'); return false; }
          var rec = op ? Object.assign({}, op) : { type: 'opening', category: 'رصيد افتتاحي', dir: 'in' };
          rec.date = d.date; rec.amount = Number(d.amount) || 0;
          S.put('cash', rec);
          api.close();
          AMB.toast('الخزنة بدأت من ' + AMB.fmtDay(rec.date) + ' برصيد ' + money(rec.amount), 'ok');
          return true;
        } }, { spacer: true }, { text: 'إغلاق' }]
    });
  }

  /* جرد: المحاسب بيعد الخزنة ويكتب الرقم — الفرق بيتسجل «تسوية» بسببه */
  function countCash() {
    if (!M.cashOpening()) { openingCash(); return; }
    var t = AMB.today(), sys = M.cashBalance(t);
    var m = UI.modal({
      title: '⚖ جرد الخزنة', size: 'narrow',
      body: kvLine('الرصيد في السيستم النهارده', sys) +
            '<div class="field" style="margin-top:12px"><label for="_cnt">الفلوس اللي عديتها فعلاً (ج)</label>' +
              '<input type="number" id="_cnt" min="0" step="10"></div>' +
            '<div id="_diff"></div>' +
            '<div class="field"><label for="_cnote">سبب الفرق</label><input type="text" id="_cnote" placeholder="اختياري"></div>',
      buttons: [{ text: 'تسجيل الجرد', cls: 'pri', keepOpen: true, onClick: function (api) {
          var v = api.body.querySelector('#_cnt').value;
          if (v === '') { AMB.toast('اكتب المبلغ اللي عديته', 'error'); return false; }
          var counted = Number(v) || 0, diff = counted - sys;
          api.close();
          if (!diff) { AMB.toast('✓ الخزنة مطابقة للسيستم', 'ok'); return true; }
          S.put('cash', {
            type: 'adjust', dir: diff > 0 ? 'in' : 'out', amount: Math.abs(diff), date: t,
            category: diff > 0 ? 'زيادة في الجرد' : 'عجز في الجرد', counted: counted,
            note: api.body.querySelector('#_cnote').value.trim()
          });
          AMB.toast('اتسجل ' + (diff > 0 ? 'زيادة ' : 'عجز ') + money(Math.abs(diff)) + ' — الرصيد بقى ' + money(counted), 'ok', 6000);
          return true;
        } }, { spacer: true }, { text: 'إغلاق' }]
    });
    m.body.querySelector('#_cnt').addEventListener('input', function () {
      var box = m.body.querySelector('#_diff');
      if (this.value === '') { box.innerHTML = ''; return; }
      var diff = (Number(this.value) || 0) - sys;
      box.innerHTML = !diff ? '<div class="note ok">✓ مطابق للسيستم</div>'
        : '<div class="note ' + (diff > 0 ? 'warn' : 'bad') + '">' + (diff > 0 ? 'زيادة ' : 'عجز ') +
          '<strong>' + esc(money(Math.abs(diff))) + '</strong> عن السيستم</div>';
    });
  }

  /* ---------- تصفية الفترة ----------
     كل فترة المدير بيقفل الحسابات: ملخص كل اللي دخل وخرج من آخر تصفية، جرد
     للفلوس الفعلية، والمبلغ اللي بيتسحب (أرباح)، والباقي بيترحّل للفترة الجديدة. */

  function lastSettle() {
    var l = S.all('cash').filter(function (c) { return c.type === 'settle' && c.to; });
    l.sort(function (a, b) { return a.to === b.to ? (b._ts || 0) - (a._ts || 0) : b.to.localeCompare(a.to); });
    return l[0] || null;
  }

  /* ملخص فترة: رصيد أولها، وكل الداخل والخارج مقسوم ببنوده، ورصيد آخرها */
  function periodSummary(from, to) {
    var op = M.cashOpening();
    var start = op && from <= op.date ? Number(op.amount) || 0 : (M.cashBalance(shiftDay(from, -1)) || 0);
    var f = op && from < op.date ? op.date : from;
    var G = { match: 0, income: 0, deposit: 0, adjIn: 0, crew: 0, extra: 0, fuel: 0, maint: 0, daily: 0, expense: 0, withdraw: 0, adjOut: 0 };
    M.cashMoves(f, to).forEach(function (x) {
      if (x.src === 'adjust') { G[x.dir === 'in' ? 'adjIn' : 'adjOut'] += x.amount; return; }
      if (x.src === 'expense') {
        var c = S.byId('cash', x.ref);
        G[c && c.daily ? 'daily' : 'expense'] += x.amount; return;
      }
      if (G[x.src] != null) G[x.src] += x.amount;
    });
    var inT = G.match + G.income + G.deposit + G.adjIn;
    var outT = G.crew + G.extra + G.fuel + G.maint + G.daily + G.expense + G.withdraw + G.adjOut;
    var fin = M.finance(from, to);
    var due = uncollected().filter(function (j) { return j.date >= from && j.date <= to; })
      .reduce(function (a, j) { return a + dueAmount(j); }, 0);
    var cust = M.custody().reduce(function (a, c) { return a + c.amount; }, 0);
    return { from: from, to: to, start: start, G: G, inT: inT, outT: outT, end: start + inT - outT,
             fin: fin, due: due, custody: cust };
  }

  function summaryHTML(P, extra) {
    var G = P.G;
    function line(label, v, sign, color) { return v ? kvLine(label, v, sign, color) : ''; }
    return '<div class="grid g2" style="gap:12px">' +
      '<div class="day-sum" style="margin-top:0"><div class="small muted" style="margin-bottom:4px">💰 الفلوس (الخزنة)</div>' +
        kvLine('رصيد أول الفترة', P.start) +
        line('تحصيل المباريات', G.match, '+', 'var(--ok)') + line('إيرادات تانية', G.income, '+', 'var(--ok)') +
        line('إيداعات', G.deposit, '+', 'var(--ok)') + line('زيادة جرد', G.adjIn, '+', 'var(--ok)') +
        line('مكافآت الطاقم', G.crew, '−') + line('مصاريف المباريات', G.extra, '−') +
        line('بنزين', G.fuel, '−') + line('صيانة', G.maint, '−') +
        line('مصروفات يومية', G.daily, '−') + line('مصروفات تانية', G.expense, '−') +
        line('سحب المالك', G.withdraw, '−') + line('عجز جرد', G.adjOut, '−', 'var(--bad)') +
        '<div class="kv total"><span class="k">رصيد آخر الفترة (حسب السيستم)</span><span class="v">' + esc(fmoney(P.end)) + '</span></div>' +
      '</div>' +
      '<div class="day-sum" style="margin-top:0"><div class="small muted" style="margin-bottom:4px">📊 الربح عن الفترة</div>' +
        kvLine('مبلغ المباريات (' + P.fin.jobs + ')', P.fin.revenue, '+') +
        line('إيرادات تانية', P.fin.otherIn, '+') +
        kvLine('مكافآت الطاقم', P.fin.crewCost, '−') +
        line('مصاريف المباريات', P.fin.extraCost, '−') + line('بنزين', P.fin.fuelCost, '−') +
        line('صيانة', P.fin.maintCost, '−') + line('مصروفات (يومية وتانية)', P.fin.otherOut, '−') +
        '<div class="kv total"><span class="k">صافي الربح</span><span class="v" style="color:' +
          (P.fin.net >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + esc(fmoney(P.fin.net)) + '</span></div>' +
        (P.due ? '<div class="note warn" style="margin:8px 0 0">⚠ ' + esc(fmoney(P.due)) + ' من مباريات الفترة لسه ما اتحصّلتش — داخلة في الربح بس مش في الخزنة.</div>' : '') +
        (P.custody ? '<div class="note warn" style="margin:8px 0 0">💼 ' + esc(fmoney(P.custody)) + ' لسه مع السواقين.</div>' : '') +
      '</div></div>' + (extra || '');
  }

  function settlePeriod() {
    var op = M.cashOpening(), last = lastSettle(), t = AMB.today();
    var from = last ? shiftDay(last.to, 1) : (op ? op.date : t.slice(0, 8) + '01');
    if (from > t) { AMB.toast('آخر تصفية كانت النهارده — مفيش فترة جديدة لسه', 'warn'); return; }
    var to = t, P = periodSummary(from, to);
    var m = UI.modal({
      title: '🧾 تصفية الحسابات', size: 'wide',
      body: '',
      buttons: [{ text: '✓ تأكيد التصفية', cls: 'pri', keepOpen: true, onClick: function (api) { save(api); return false; } },
                { spacer: true }, { text: 'إلغاء' }]
    });
    function draw() {
      P = periodSummary(from, to);
      m.setBody(
        '<div class="row" style="margin-bottom:10px">' +
          '<div class="field" style="margin:0"><label>من</label><input type="date" id="stF" value="' + from + '" disabled></div>' +
          '<div class="field" style="margin:0"><label>لحد يوم</label><input type="date" id="stT" value="' + to + '" min="' + from + '" max="' + t + '"></div>' +
        '</div>' +
        (last ? '' : '<div class="small muted" style="margin-bottom:8px">دي أول تصفية — بتبدأ من ' + (op ? 'الرصيد الافتتاحي' : 'أول الشهر') + '.</div>') +
        summaryHTML(P) +
        '<div class="row" style="margin-top:14px">' +
          '<div class="field"><label>الفلوس اللي في الخزنة فعلاً (بعد العد)</label>' +
            '<input type="number" id="stCnt" min="0" step="10" value="' + Math.round(P.end) + '"><div class="hint" id="stDiff"></div></div>' +
          '<div class="field"><label>المبلغ اللي هيتسحب (أرباح / تصفية)</label>' +
            '<input type="number" id="stWd" min="0" step="10" value="0"><div class="hint" id="stCar"></div></div>' +
        '</div>' +
        '<div class="field"><label>ملاحظات</label><input type="text" id="stNote" placeholder="اختياري — مين استلم، أو أي ملاحظة على الفترة"></div>');
      var cnt = m.body.querySelector('#stCnt'), wd = m.body.querySelector('#stWd');
      function calc() {
        var c = Number(cnt.value) || 0, w = Number(wd.value) || 0, d = c - P.end;
        m.body.querySelector('#stDiff').innerHTML = !d ? '✓ مطابق للسيستم'
          : '<span style="color:' + (d > 0 ? 'var(--warn)' : 'var(--bad)') + '">' + (d > 0 ? 'زيادة ' : 'عجز ') + esc(money(Math.abs(d))) + ' — هيتسجل تسوية جرد</span>';
        m.body.querySelector('#stCar').innerHTML = w > c ? '<span style="color:var(--bad)">أكتر من اللي في الخزنة</span>'
          : 'هيترحّل للفترة الجديدة: <strong>' + esc(money(c - w)) + '</strong>';
      }
      cnt.oninput = wd.oninput = calc; calc();
      m.body.querySelector('#stT').onchange = function () { if (this.value && this.value >= from) { to = this.value; draw(); } };
    }
    function save(api) {
      var c = Number(m.body.querySelector('#stCnt').value), w = Number(m.body.querySelector('#stWd').value) || 0;
      var note = m.body.querySelector('#stNote').value.trim();
      if (m.body.querySelector('#stCnt').value === '' || c < 0) { AMB.toast('اكتب الفلوس اللي في الخزنة', 'error'); return; }
      if (w > c) { AMB.toast('المسحوب أكتر من اللي في الخزنة', 'error'); return; }
      UI.confirm('تأكيد تصفية الفترة؟', { detail: AMB.fmtDay(from) + ' ← ' + AMB.fmtDay(to) + ' · يتسحب ' + money(w) + ' ويترحّل ' + money(c - w) }).then(function (ok) {
        if (!ok) return;
        var ids = [], d = c - P.end;
        if (Math.round(d)) {
          var adj = S.put('cash', { type: 'adjust', dir: d > 0 ? 'in' : 'out', amount: Math.abs(d), date: to,
                                    category: d > 0 ? 'زيادة في التصفية' : 'عجز في التصفية', counted: c, note: note }, { unlock: true });
          ids.push(adj._id);
        }
        if (w > 0) {
          var wr = S.put('cash', { type: 'withdraw', dir: 'out', amount: w, date: to, category: 'تصفية — سحب أرباح', note: note, method: 'كاش' }, { unlock: true });
          ids.push(wr._id);
        }
        S.put('cash', {
          type: 'settle', date: to, from: from, to: to, start: P.start, inT: P.inT, outT: P.outT, sysBal: P.end,
          counted: c, diff: d, withdrawn: w, carried: c - w, revenue: P.fin.revenue, crew: P.fin.crewCost,
          net: P.fin.net, due: P.due, custody: P.custody, by: window.AMB_USER || '', note: note, links: ids, G: P.G
        });
        api.close();
        AMB.toast('✓ اتصفّت الفترة — اترحّل ' + money(c - w), 'ok', 6000);
      });
    }
    draw();
  }

  /* «بداية جديدة»: كل اللي قبل يوم معيّن يتقفل — المباريات اللي ما اتحصّلتش تتعلّم محصّلة
     في يومها (فمش بتدخل الخزنة الجديدة)، ورصيد افتتاحي جديد، وسجل تصفية للفترة القديمة،
     والأيام القديمة ما تطلبش اعتماد. قبلها بناخد نسخة احتياطية في السحابة */
  function freshStart() {
    var t = AMB.today();
    var m = UI.modal({
      title: '♻ تصفية كل اللي فات وبداية جديدة',
      body: '<div class="field"><label>الحسابات الجديدة تبدأ من يوم</label><input type="date" id="fsD" value="' + t + '" max="' + t + '"></div>' +
            '<div class="field"><label>رصيد الخزنة في أول اليوم ده</label><input type="number" id="fsA" min="0" step="10" value="0"></div>' +
            '<div id="fsInfo" class="small"></div>',
      buttons: [{ text: '✓ نفّذ', cls: 'pri', keepOpen: true, onClick: function (api) { run(api); return false; } },
                { spacer: true }, { text: 'إلغاء' }]
    });
    var dIn = m.body.querySelector('#fsD'), aIn = m.body.querySelector('#fsA');
    function old(d) {
      return S.all('assignments').filter(function (a) { return a.date < d && a.status !== 'ملغاة' && a.payStatus !== 'محصّل'; });
    }
    function info() {
      var d = dIn.value, l = old(d), sum = l.reduce(function (s, a) { return s + M.paidOf(a); }, 0);
      m.body.querySelector('#fsInfo').innerHTML =
        '• <strong>' + l.length + '</strong> مباراة قبل ' + esc(AMB.fmtDay(d)) + ' هتتعلّم «محصّلة» (' + esc(money(sum)) + ') — من غير ما تدخل الخزنة الجديدة<br>' +
        '• الخزنة هتبدأ يوم ' + esc(AMB.fmtDay(d)) + ' برصيد ' + esc(money(Number(aIn.value) || 0)) + '<br>' +
        '• الأيام اللي قبله مش هتطلب اعتماد تقرير<br>' +
        '<span class="muted">قبل التنفيذ بتتاخد نسخة احتياطية كاملة في السحابة.</span>';
    }
    dIn.onchange = aIn.oninput = info; info();
    function run(api) {
      var d = dIn.value, amt = Number(aIn.value) || 0;
      if (!d || d > t) { AMB.toast('اختار يوم صح', 'error'); return; }
      UI.confirm('تأكيد التصفية والبداية الجديدة من ' + AMB.fmtDay(d) + '؟', { detail: 'كل الحسابات اللي قبل اليوم ده هتتقفل' }).then(function (ok) {
        if (!ok) return;
        var bk = AMB.Backup && AMB.Backup.ready() ? AMB.Backup.snapshot() : Promise.resolve(true);
        bk.then(function (done) {
          if (!done && AMB.Backup && AMB.Backup.ready()) throw new Error('النسخة الاحتياطية ما اتاخدتش');
          var l = old(d), sum = 0;
          var recs = l.map(function (a) {
            sum += M.paidOf(a);
            var c = JSON.parse(JSON.stringify(a));
            c.payStatus = 'محصّل'; c.payDate = a.date; if (!c.payMethod) c.payMethod = 'كاش';
            c.payNote = 'تصفية ' + d;
            return c;
          });
          if (recs.length) S.putBatch('assignments', recs);
          var prev = shiftDay(d, -1);
          var first = S.all('assignments').reduce(function (x, a) { return a.date && a.date < x ? a.date : x; }, prev);
          S.put('cash', { type: 'settle', date: prev, from: first, to: prev, fresh: true, counted: 0, carried: amt,
                          withdrawn: 0, diff: 0, by: window.AMB_USER || '', note: 'تصفية كل ما قبل ' + d + ' — ' + recs.length + ' مباراة اتعلّمت محصّلة (' + sum + ' ج)' });
          S.put('cash', { type: 'opening', date: d, amount: amt, note: 'بداية جديدة' });
          var st = S.settings(); st.approveFrom = d; S.saveSettings(st);
          api.close();
          AMB.toast('✓ اتصفّى كل اللي فات — الخزنة بدأت من ' + AMB.fmtDay(d) + ' برصيد ' + money(amt), 'ok', 7000);
          go('cash');
        }).catch(function (e) { AMB.toast('ما اتنفّذش: ' + e.message, 'error', 7000); });
      });
    }
  }

  /* سجل التصفيات: كل فترة اتقفلت بأرقامها، وتقدر تطبع أي واحدة أو تلغي آخر واحدة */
  function settleHistory() {
    var list = S.all('cash').filter(function (c) { return c.type === 'settle'; })
      .sort(function (a, b) { return b.to.localeCompare(a.to); });
    var h = !list.length ? UI.empty('🧾', 'لسه مفيش تصفيات', '') :
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الفترة</th><th>صافي الربح</th><th>الخزنة</th><th>اتسحب</th><th>اترحّل</th><th></th></tr></thead><tbody>' +
      list.map(function (s, i) {
        return '<tr><td class="nowrap">' + esc(AMB.fmtDayShort(s.from)) + ' ← ' + esc(AMB.fmtDayShort(s.to)) + '</td>' +
          '<td class="num nowrap">' + esc(fmoney(s.net)) + '</td>' +
          '<td class="num nowrap">' + esc(fmoney(s.counted)) + (s.diff ? ' <span class="small" style="color:var(--bad)">(' + (s.diff > 0 ? '+' : '') + esc(num(s.diff, 0)) + ')</span>' : '') + '</td>' +
          '<td class="num nowrap">' + esc(fmoney(s.withdrawn)) + '</td>' +
          '<td class="num nowrap"><strong>' + esc(fmoney(s.carried)) + '</strong></td>' +
          '<td class="nowrap"><button class="btn sm" data-sv="' + s._id + '">🖨 عرض</button>' +
            (i === 0 ? ' <button class="btn sm danger" data-sx="' + s._id + '">إلغاء</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var m = UI.modal({ title: '🧾 سجل التصفيات', size: 'wide', body: h, buttons: [{ spacer: true }, { text: 'إغلاق' }] });
    m.body.querySelectorAll('[data-sv]').forEach(function (b) {
      b.onclick = function () {
        var s = S.byId('cash', b.dataset.sv), P = periodSummary(s.from, s.to);
        UI.modal({
          title: 'تصفية ' + AMB.fmtDay(s.from) + ' ← ' + AMB.fmtDay(s.to), size: 'wide',
          body: '<div class="print-head"><h2>' + esc(S.settings().company) + ' — تصفية حسابات</h2><p>' +
                esc(AMB.fmtDay(s.from)) + ' ← ' + esc(AMB.fmtDay(s.to)) + '</p></div>' +
                summaryHTML(P, '<div class="day-sum">' +
                  kvLine('اتعد في الخزنة', s.counted) + (s.diff ? kvLine(s.diff > 0 ? 'زيادة' : 'عجز', Math.abs(s.diff), '', 'var(--bad)') : '') +
                  kvLine('اتسحب', s.withdrawn, '−') +
                  '<div class="kv total"><span class="k">اترحّل للفترة الجديدة</span><span class="v">' + esc(fmoney(s.carried)) + '</span></div>' +
                  (s.by ? '<div class="small muted">صفّاها: ' + esc(s.by) + ' — ' + esc(AMB.fmtStamp(s._ts)) + '</div>' : '') +
                  (s.note ? '<div class="small">' + esc(s.note) + '</div>' : '') + '</div>'),
          buttons: [{ text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () { window.print(); return false; } }, { spacer: true }, { text: 'إغلاق' }]
        });
      };
    });
    m.body.querySelectorAll('[data-sx]').forEach(function (b) {
      b.onclick = function () {
        var s = S.byId('cash', b.dataset.sx);
        UI.confirm('إلغاء آخر تصفية؟', { danger: true, detail: 'هتتمسح التصفية وتسوية الجرد والسحب اللي اتعملوا معاها.' }).then(function (ok) {
          if (!ok) return;
          (s.links || []).forEach(function (id) { S.remove('cash', id, { unlock: true }); });
          S.remove('cash', s._id, { unlock: true });
          m.close(); AMB.toast('اتلغت التصفية');
        });
      };
    });
  }

  /* السواق سلّم الفلوس اللي معاه — مبارياته بتبقى «محصّل» بتاريخ النهارده وتدخل الخزنة */
  function handOver(c) {
    if (!c) return;
    var name = c.staffId ? M.staffName(c.staffId) : 'مش محدد';
    UI.confirm('استلمت ' + money(c.amount) + ' من ' + name + '؟', {
      detail: c.jobs.length + ' مباراة هتتسجل «محصّل» بتاريخ النهارده وتدخل الخزنة: ' +
              c.jobs.map(function (j) { return M.venueName(j.venueId) + ' ' + AMB.fmtDayShort(j.date); }).join('، ')
    }).then(function (ok) {
      if (!ok) return;
      c.jobs.forEach(function (j) {
        var r = S.byId('assignments', j._id);
        if (!r || r.payStatus !== PAY.DRIVER) return;
        r = Object.assign({}, r, { payStatus: PAY.IN, payDate: AMB.today() });
        S.put('assignments', r);
      });
      AMB.toast('✓ دخلت الخزنة ' + money(c.amount), 'ok');
    });
  }

  /* ============================================================
     5) السيارات
     ============================================================ */

  /* فترة البحث في شاشة السيارات — الافتراضي الشهر ده */
  var vehFrom = null, vehTo = null;

  /* مهام سيارة في فترة: العدد، حسب الملعب واللعبة، والجدول — بطباعة وتصدير */
  function vehicleJobs(vehicleId, from, to) {
    var v = S.byId('vehicles', vehicleId);
    if (!v) return;
    var all = M.assignmentsBetween(from, to).filter(function (a) { return a.vehicleId === vehicleId; });
    var jobs = all.filter(function (a) { return a.status !== 'ملغاة'; });
    var cancelled = all.length - jobs.length;
    var nDone = jobs.filter(function (j) { return j.status === 'منتهية'; }).length;
    var byVenue = {}, bySport = {};
    jobs.forEach(function (j) {
      byVenue[j.venueId] = (byVenue[j.venueId] || 0) + 1;
      var sd = sportDef(j.sport), k = sd ? sd.icon + ' ' + sd.label : 'غير محدد';
      bySport[k] = (bySport[k] || 0) + 1;
    });
    var period = AMB.fmtDay(from) + ' — ' + AMB.fmtDay(to);
    var dayFmt = from.slice(0, 4) === to.slice(0, 4) ? AMB.fmtDayShort : AMB.fmtDay;
    function tags(map, name) {
      var ks = Object.keys(map).sort(function (a, b) { return map[b] - map[a]; });
      return ks.length ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">' +
        ks.map(function (k) { return '<span class="tag info">' + esc(name(k)) + ' × ' + map[k] + '</span>'; }).join('') + '</div>' : '';
    }

    var h = '<div class="print-head"><h2>' + esc(S.settings().company) + '</h2>' +
            '<p>مهام سيارة ' + esc(v.name) + ' — ' + esc(period) + '</p></div>';
    h += '<div class="grid g4" style="margin-bottom:14px">' +
      stat('🚑 عدد المباريات', jobs.length, cancelled ? 'غير ' + cancelled + ' اتلغت' : 'خلال الفترة', '#1d75d8') +
      stat('انتهت', nDone, '', '#17864a') +
      stat('مجدولة / جارية', jobs.length - nDone, 'لسه ما انتهتش', '#a86300') +
      stat('اللوحة', v.plate || '—', [v.model, v.year].filter(Boolean).join(' '), '#7b61ff') +
      '</div>';
    if (jobs.length) {
      h += '<div class="small muted" style="margin-bottom:6px">حسب الملعب</div>' + tags(byVenue, function (k) { return M.venueName(k); }) +
           '<div class="small muted" style="margin-bottom:6px">حسب اللعبة</div>' + tags(bySport, function (k) { return k; });
    }
    if (!all.length) {
      h += '<div class="note">مفيش مهام للسيارة دي في الفترة دي.</div>';
    } else {
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>#</th><th>اليوم</th><th>الوقت</th><th>الملعب</th><th>اللعبة</th><th>الطاقم</th><th>الحالة</th></tr></thead><tbody>';
      var n = 0;
      all.forEach(function (j) {
        var off = j.status === 'ملغاة', sd = sportDef(j.sport);
        h += '<tr data-job="' + j._id + '" style="cursor:pointer' + (off ? ';opacity:.55' : '') + '">' +
          '<td class="num">' + (off ? '—' : ++n) + '</td>' +
          '<td class="nowrap">' + esc(dayFmt(j.date)) + '</td>' +
          '<td class="num nowrap">' + esc(AMB.fmtTime(j.time)) + '</td>' +
          '<td>' + esc(M.venueName(j.venueId)) + '</td>' +
          '<td class="nowrap">' + (sd ? esc(sd.icon + ' ' + sd.label) : '—') + '</td>' +
          '<td class="small">' + esc((j.crew || []).map(function (s) { return M.staffName(s); }).join('، ') || '—') + '</td>' +
          '<td>' + statusTag(j.status) + '</td></tr>';
      });
      h += '</tbody><tfoot><tr style="background:var(--panel2);font-weight:700"><td colspan="7">إجمالي ' + jobs.length + ' مباراة' +
        (cancelled ? ' — الملغاة (' + cancelled + ') مش محسوبة' : '') + '</td></tr></tfoot></table></div>';
    }

    var m = UI.modal({
      title: '🚑 مهام ' + v.name + ' — ' + period, size: 'wide', body: h,
      buttons: [
        { text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () { window.print(); return false; } },
        { text: '⤓ تصدير', keepOpen: true, onClick: function () {
            var rows = [['السيارة', v.name, 'اللوحة', v.plate || ''], ['من', from, 'إلى', to], ['عدد المباريات', jobs.length], [],
                        ['التاريخ', 'الوقت', 'الملعب', 'اللعبة', 'الطاقم', 'الحالة']];
            all.forEach(function (j) {
              var sd = sportDef(j.sport);
              rows.push([j.date, j.time, M.venueName(j.venueId), sd ? sd.label : '',
                         (j.crew || []).map(function (s) { return M.staffName(s); }).join('، '), j.status || 'مجدولة']);
            });
            UI.downloadCSV('مهام-' + v.name + '_' + from + '_' + to + '.csv', rows);
            AMB.toast('تم التصدير', 'ok');
            return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ]
    });
    m.body.querySelectorAll('[data-job]').forEach(function (tr) {
      tr.onclick = function () { m.close(); jobDetail(tr.dataset.job); };
    });
  }

  function viewFleet(host) {
    var vehicles = S.all('vehicles');
    var t0 = AMB.today();
    var vF = vehFrom || t0.slice(0, 8) + '01', vT = vehTo || t0;
    var inPeriod = M.assignmentsBetween(vF, vT).filter(function (a) { return a.status !== 'ملغاة'; });
    function cnt(id) { return inPeriod.filter(function (a) { return a.vehicleId === id; }).length; }
    var h = '<div class="filters no-print">' +
            '<label>🔍 مهام السيارات من</label><input type="date" id="vF" value="' + vF + '">' +
            '<label>إلى</label><input type="date" id="vT" value="' + vT + '">' +
            '<button class="btn sm" data-vq="m">الشهر ده</button>' +
            '<button class="btn sm" data-vq="pm">الشهر اللي فات</button>' +
            '<button class="btn sm" data-vq="y">السنة</button>' +
            '<span class="spacer"></span>' +
            '<button class="btn pri sm" id="addVeh">+ سيارة جديدة</button></div>';

    if (!vehicles.length) {
      h += '<div class="card"><div class="card-b tight">' + UI.empty('▣', 'مفيش سيارات مسجلة', '', '<button class="btn pri" id="addVeh2">أضف أول سيارة</button>') + '</div></div>';
    } else {
      h += '<div class="grid g3">';
      vehicles.forEach(function (v) {
        var odo = M.odometer(v._id);
        var cons = M.consumption(v._id);
        var p = M.lastPing(v._id);
        var due = M.dueMaintenance().filter(function (d) { return d.vehicleId === v._id; });
        var lastFuel = S.all('fuel').filter(function (f) { return f.vehicleId === v._id; })
                        .sort(function (a, b) { return b.date.localeCompare(a.date); })[0];
        var openNotes = S.all('incidents').filter(function (r) {
          return isNote(r) && r.vehicleId === v._id && r.status !== 'تم الحل';
        }).length;

        h += '<div class="card" style="margin:0"><div class="card-h" style="border-inline-start:5px solid ' + esc(v.color || '#888') + '">' +
          '<h3>' + esc(v.name) + '</h3><span class="spacer"></span>' + vehTag(v.status) + '</div><div class="card-b">' +
          '<div class="kv"><span class="k">مباريات الفترة</span><span class="v"><strong>' + cnt(v._id) + '</strong> ' +
            '<span class="muted small">(' + esc(AMB.fmtDayShort(vF)) + ' — ' + esc(AMB.fmtDayShort(vT)) + ')</span></span></div>' +
          '<div class="kv"><span class="k">رقم اللوحة</span><span class="v mono">' + esc(v.plate || '—') + '</span></div>' +
          '<div class="kv"><span class="k">الموديل</span><span class="v">' + esc([v.model, v.year].filter(Boolean).join(' ') || '—') + '</span></div>' +
          '<div class="kv"><span class="k">العداد</span><span class="v mono">' + (odo ? num(odo, 0) + ' كم' : '—') + '</span></div>' +
          '<div class="kv"><span class="k">الاستهلاك</span><span class="v">' + (cons ? num(cons.kmPerLiter, 1) + ' كم/لتر' : '<span class="muted small">محتاج تعبئتين على الأقل</span>') + '</span></div>' +
          '<div class="kv"><span class="k">آخر تفويل</span><span class="v">' + (lastFuel ? esc(AMB.fmtDayShort(lastFuel.date)) + ' · ' + esc(fmoney(lastFuel.total)) : '—') + '</span></div>' +
          '<div class="kv"><span class="k">آخر إشارة</span><span class="v">' + (p ? esc(AMB.ago(p.ts)) : '<span class="muted">لا يوجد</span>') + '</span></div>' +
          (due.length ? '<div class="note ' + (due.some(function (d) { return d.overdue; }) ? 'bad' : 'warn') + '" style="margin:10px 0 0">⚙ ' + due.length + ' صيانة مستحقة</div>' : '') +
          (openNotes ? '<div class="note" style="margin:10px 0 0">📝 ' + openNotes + ' ملاحظة مفتوحة</div>' : '') +
          '<div class="btn-row" style="margin-top:12px">' +
            '<button class="btn sm pri" data-vjobs="' + v._id + '">📋 مهام الفترة</button>' +
            '<button class="btn sm" data-veh="' + v._id + '">✎ تعديل</button>' +
            '<button class="btn sm" data-vfuel="' + v._id + '">⛽ تفويل</button>' +
            '<button class="btn sm" data-vmaint="' + v._id + '">⚙ صيانة</button>' +
            '<button class="btn sm' + (openNotes ? ' acc' : '') + '" data-vnotes="' + v._id + '">📝 ملاحظات' +
              (openNotes ? ' (' + openNotes + ')' : '') + '</button>' +
          '</div></div></div>';
      });
      h += '</div>';
    }

    host.innerHTML = h;
    var add = function () { editVehicle(null); };
    host.querySelector('#addVeh').onclick = add;
    var a2 = host.querySelector('#addVeh2'); if (a2) a2.onclick = add;
    host.querySelectorAll('[data-veh]').forEach(function (b) { b.onclick = function () { editVehicle(b.dataset.veh); }; });
    host.querySelectorAll('[data-vfuel]').forEach(function (b) { b.onclick = function () { editFuel(null, b.dataset.vfuel); }; });
    host.querySelectorAll('[data-vmaint]').forEach(function (b) { b.onclick = function () { editMaint(null, b.dataset.vmaint); }; });
    host.querySelectorAll('[data-vnotes]').forEach(function (b) { b.onclick = function () { vehicleNotes(b.dataset.vnotes); }; });
    host.querySelectorAll('[data-vjobs]').forEach(function (b) { b.onclick = function () { vehicleJobs(b.dataset.vjobs, vF, vT); }; });
    host.querySelector('#vF').onchange = function () { if (this.value) { vehFrom = this.value; if (vT < this.value) vehTo = this.value; render(); } };
    host.querySelector('#vT').onchange = function () { if (this.value) { vehTo = this.value; if (vF > this.value) vehFrom = this.value; render(); } };
    host.querySelectorAll('[data-vq]').forEach(function (b) {
      b.onclick = function () {
        var q = b.dataset.vq, d = new Date();
        if (q === 'm') { vehFrom = null; vehTo = null; }
        else if (q === 'pm') {
          vehFrom = AMB.toISODay(new Date(d.getFullYear(), d.getMonth() - 1, 1));
          vehTo = AMB.toISODay(new Date(d.getFullYear(), d.getMonth(), 0));
        } else if (q === 'y') { vehFrom = t0.slice(0, 4) + '-01-01'; vehTo = t0; }
        render();
      };
    });
  }

  /* ---------- ملاحظات السيارة ---------- */

  function vehicleNotes(vehicleId) {
    var v = S.byId('vehicles', vehicleId);
    if (!v) return;

    function draw(m) {
      var notes = S.all('incidents')
        .filter(function (r) { return isNote(r) && r.vehicleId === vehicleId; })
        .sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
      var open = notes.filter(function (r) { return r.status !== 'تم الحل'; });

      var h = '<div class="btn-row" style="margin-bottom:12px">' +
        '<button class="btn acc" id="_add">+ ملاحظة جديدة</button>' +
        '<span style="flex:1"></span>' +
        '<span class="tag' + (open.length ? ' warn' : ' ok') + '">' +
        (open.length ? open.length + ' مفتوحة' : 'مفيش ملاحظات مفتوحة') + '</span></div>';

      if (!notes.length) {
        h += UI.empty('📝', 'مفيش ملاحظات على ' + v.name,
          'السواقين والمسعفين بيقدروا يسجلوا ملاحظات من موبايلهم، وتقدر إنت كمان تضيف من هنا');
      } else {
        h += '<ul class="list" style="border:1px solid var(--line);border-radius:9px;max-height:400px;overflow-y:auto">';
        notes.forEach(function (r) {
          var done = r.status === 'تم الحل';
          h += '<li' + (done ? ' style="opacity:.55"' : '') + '>' +
            '<div style="flex:1;min-width:0">' +
              '<div class="ttl">' + (done ? '✓ ' : '') + esc(r.type || 'ملاحظة') + '</div>' +
              '<div class="sub" style="white-space:pre-wrap">' + esc(r.description) + '</div>' +
              '<div class="sub muted">' + esc(M.staffName(r.staffId)) + ' · ' + esc(AMB.fmtStamp(r.ts)) + '</div>' +
            '</div>' +
            (done ? '<span class="tag ok">تم</span>'
                  : '<button class="btn sm ok" data-ndone="' + r._id + '">✓ تم</button>') +
            ' <button class="btn sm danger" data-ndel="' + r._id + '" title="حذف">🗑</button>' +
          '</li>';
        });
        h += '</ul>';
      }

      m.body.innerHTML = h;

      m.body.querySelector('#_add').onclick = function () { addNote(vehicleId, function () { draw(m); }); };
      m.body.querySelectorAll('[data-ndone]').forEach(function (b) {
        b.onclick = function () {
          var r = S.byId('incidents', b.dataset.ndone);
          r.status = 'تم الحل'; r.resolvedAt = Date.now();
          S.put('incidents', r); draw(m);
        };
      });
      m.body.querySelectorAll('[data-ndel]').forEach(function (b) {
        b.onclick = function () {
          UI.confirm('حذف الملاحظة نهائياً؟', { danger: true }).then(function (ok) {
            if (ok) { S.remove('incidents', b.dataset.ndel); draw(m); }
          });
        };
      });
    }

    var m = UI.modal({
      title: '📝 ملاحظات ' + v.name, size: 'wide', body: '',
      buttons: [{ spacer: true }, { text: 'إغلاق' }]
    });
    draw(m);
  }

  function addNote(vehicleId, after) {
    var vehicles = S.all('vehicles');
    var staff = S.all('staff').sort(byName);
    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }

    var body =
      '<div class="row">' +
        F({ key: 'vehicleId', label: 'السيارة', type: 'select', value: vehicleId,
            options: vehicles.map(function (v) { return { value: v._id, text: v.name }; }) }) +
        F({ key: 'type', label: 'نوع الملاحظة', type: 'select', options: NOTE_TYPES }) +
      '</div>' +
      F({ key: 'staffId', label: 'مين لاحظها', type: 'select',
          options: [{ value: '', text: '— أنا (المدير) —' }].concat(staff.map(function (s) {
            return { value: s._id, text: s.name + (s.role ? ' — ' + s.role : '') }; })) }) +
      F({ key: 'description', label: 'الملاحظة', type: 'textarea', rows: 3, req: true,
          placeholder: 'مثلاً: ناقص شنطة إسعافات أولية / الكرسي المتحرك عجلته مكسورة' });

    UI.modal({
      title: '📝 ملاحظة جديدة', size: 'narrow', body: body,
      buttons: [{ text: 'حفظ الملاحظة', cls: 'pri', keepOpen: true, onClick: function (api) {
        var d = UI.readForm(api.body, ids);
        if (!d.description) { AMB.toast('اكتب الملاحظة', 'error'); return false; }
        S.put('incidents', {
          kind: 'ملاحظة', vehicleId: d.vehicleId, type: d.type,
          severity: 'ملاحظة', description: d.description,
          staffId: d.staffId, ts: Date.now(), status: 'جديد', lat: null, lng: null
        });
        api.close(); AMB.toast('تم حفظ الملاحظة', 'ok');
        if (after) after();
        return true;
      } }, { text: 'إلغاء' }]
    });
  }

  function editVehicle(id) {
    var rec = id ? Object.assign({}, S.byId('vehicles', id)) :
      { name: '', plate: '', model: '', year: '', color: PALETTE[S.all('vehicles').length % PALETTE.length],
        status: 'متاح', odometer: 0, fuelType: 'سولار', tankSize: 70, notes: '' };

    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }

    var body =
      '<div class="row">' +
        F({ key: 'name', label: 'اسم السيارة', value: rec.name, req: true, placeholder: 'إسعاف 1' }) +
        F({ key: 'plate', label: 'رقم اللوحة', value: rec.plate, placeholder: 'س ن ع ١٢٣' }) +
      '</div>' +
      '<div class="row">' +
        F({ key: 'model', label: 'الموديل', value: rec.model, placeholder: 'تويوتا هايس' }) +
        F({ key: 'year', label: 'سنة الصنع', value: rec.year, placeholder: '2019' }) +
        F({ key: 'status', label: 'الحالة', type: 'select', value: rec.status, options: VEH_STATUS }) +
      '</div>' +
      '<div class="row">' +
        F({ key: 'odometer', label: 'قراءة العداد الحالية (كم)', type: 'number', value: rec.odometer, min: 0,
            hint: 'مهمة عشان تنبيهات الصيانة وحساب الاستهلاك تطلع صح' }) +
        F({ key: 'fuelType', label: 'نوع الوقود', type: 'select', value: rec.fuelType, options: FUEL_TYPES }) +
        F({ key: 'tankSize', label: 'سعة التانك (لتر)', type: 'number', value: rec.tankSize, min: 0 }) +
      '</div>' +
      '<div class="field"><label>لون التمييز على الخريطة</label><div class="checks" id="_col">' +
        PALETTE.map(function (c) {
          return '<label class="chk' + (c === rec.color ? ' on' : '') + '" data-c="' + c + '" style="gap:5px">' +
            '<span class="swatch" style="width:16px;height:16px;background:' + c + '"></span></label>';
        }).join('') + '</div></div>' +
      F({ key: 'notes', label: 'ملاحظات', type: 'textarea', value: rec.notes, rows: 2 });

    var btns = [{ text: id ? 'حفظ' : 'إضافة', cls: 'pri', keepOpen: true, onClick: function (api) {
      var d = UI.readForm(api.body, ids);
      if (!d.name) { AMB.toast('اسم السيارة مطلوب', 'error'); return false; }
      d.color = api.body.querySelector('#_col .chk.on') ? api.body.querySelector('#_col .chk.on').dataset.c : rec.color;
      Object.assign(rec, d);
      S.put('vehicles', rec); api.close(); AMB.toast('تم الحفظ', 'ok'); return true;
    } }];
    if (id) btns.push({ text: 'حذف', cls: 'danger', keepOpen: true, onClick: function (api) {
      UI.confirm('حذف ' + rec.name + '؟', { danger: true, detail: 'المهام المرتبطة بيها هتفضل موجودة لكن من غير سيارة.' })
        .then(function (ok) { if (ok) { S.remove('vehicles', id); api.close(); AMB.toast('تم الحذف'); } });
      return false;
    } });
    btns.push({ spacer: true }, { text: 'إغلاق' });

    var m = UI.modal({ title: id ? 'تعديل سيارة' : 'سيارة جديدة', body: body, buttons: btns });
    m.body.querySelectorAll('#_col .chk').forEach(function (l) {
      l.onclick = function (e) {
        e.preventDefault();
        m.body.querySelectorAll('#_col .chk').forEach(function (x) { x.classList.remove('on'); });
        l.classList.add('on');
      };
    });
  }

  /* ============================================================
     6) الصيانة
     ============================================================ */

  function viewMaint(host) {
    var due = M.dueMaintenance();
    var recs = S.all('maintenance').sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });

    var h = '<div class="filters no-print">' +
      '<label>السيارة</label><select id="mfVeh"><option value="">الكل</option>' +
      S.all('vehicles').map(function (v) { return '<option value="' + v._id + '"' + (maintVeh === v._id ? ' selected' : '') + '>' + esc(v.name) + '</option>'; }).join('') + '</select>' +
      '<span class="spacer"></span><button class="btn sm" id="mfExp">⤓ تصدير</button>' +
      '<button class="btn pri sm" id="addMaint">+ سجل صيانة</button></div>';

    /* بلاغات السواقين المفتوحة — الملاحظات ليها مكانها في شاشة السيارات */
    var openIssues = S.all('incidents')
      .filter(function (r) { return isFault(r) && r.status !== 'تم الحل' && (!maintVeh || r.vehicleId === maintVeh); })
      .sort(function (a, b) {
        var rank = { 'عاجل': 0, 'مهم': 1, 'عادي': 2 };
        /* لازم !== undefined — لأن رتبة «عاجل» صفر، و`|| 3` كانت بتحوّلها لأدنى أولوية */
        var ra = rank[a.severity] !== undefined ? rank[a.severity] : 3;
        var rb = rank[b.severity] !== undefined ? rank[b.severity] : 3;
        return ra !== rb ? ra - rb : b.ts - a.ts;
      });

    if (openIssues.length) {
      h += '<div class="card"><div class="card-h" style="background:var(--bad-bg)"><h3>⚠ بلاغات من السواقين (' + openIssues.length + ')</h3></div><ul class="list">';
      openIssues.forEach(function (r) {
        h += '<li>' +
          '<span class="tag ' + (r.severity === 'عاجل' ? 'bad' : r.severity === 'مهم' ? 'warn' : '') + ' dot">' + esc(r.severity) + '</span>' +
          '<div style="flex:1;min-width:0">' +
            '<div class="ttl">' + esc(M.vehicleName(r.vehicleId)) + ' — ' + esc(r.type) + '</div>' +
            '<div class="sub">' + esc(r.description) + '</div>' +
            '<div class="sub muted">' + esc(M.staffName(r.staffId)) + ' · ' + esc(AMB.fmtStamp(r.ts)) +
              (r.status && r.status !== 'جديد' ? ' · ' + esc(r.status) : '') + '</div>' +
          '</div>' +
          (r.lat != null ? '<button class="btn sm" data-issueloc="' + r._id + '">📍</button> ' : '') +
          '<button class="btn sm acc" data-issuefix="' + r._id + '">حوّل لصيانة</button> ' +
          '<button class="btn sm" data-issuedone="' + r._id + '">✓ تم الحل</button>' +
        '</li>';
      });
      h += '</ul></div>';
    }

    if (due.length) {
      h += '<div class="card"><div class="card-h" style="background:var(--warn-bg)"><h3>⚙ مستحقة الآن</h3></div><ul class="list">';
      due.forEach(function (d) {
        h += '<li><span class="tag ' + (d.overdue ? 'bad' : 'warn') + ' dot">' + esc(d.reason) + '</span>' +
          '<div style="flex:1"><div class="ttl">' + esc(M.vehicleName(d.vehicleId)) + ' — ' + esc(d.record.type || 'صيانة') + '</div>' +
          '<div class="sub">آخر مرة: ' + esc(AMB.fmtDayShort(d.record.date)) +
          (d.record.odometer ? ' عند ' + num(d.record.odometer, 0) + ' كم' : '') + '</div></div>' +
          '<button class="btn sm pri" data-maintdone="' + d.record._id + '">تم التنفيذ</button></li>';
      });
      h += '</ul></div>';
    }

    var filtered = recs.filter(function (r) { return !maintVeh || r.vehicleId === maintVeh; });

    if (!filtered.length) {
      h += '<div class="card"><div class="card-b tight">' +
        UI.empty('⚙', 'مفيش سجلات صيانة', 'سجّل كل صيانة عشان النظام يعرف ينبهك على المواعيد الجاية') + '</div></div>';
    } else {
      var totalCost = filtered.reduce(function (a, r) { return a + (Number(r.cost) || 0); }, 0);
      h += '<div class="card"><div class="card-h"><h3>سجل الصيانة</h3><span class="spacer"></span>' +
           '<span class="tag">' + filtered.length + ' سجل · إجمالي ' + esc(fmoney(totalCost)) + '</span></div>' +
           '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>التاريخ</th><th>السيارة</th><th>النوع</th><th>العداد</th><th>الورشة</th><th>التكلفة</th><th>الموعد الجاي</th><th>الحالة</th><th></th>' +
        '</tr></thead><tbody>';
      filtered.forEach(function (r) {
        h += '<tr>' +
          '<td class="num nowrap">' + esc(AMB.fmtDayShort(r.date)) + '</td>' +
          '<td class="nowrap">' + esc(M.vehicleName(r.vehicleId)) + '</td>' +
          '<td>' + esc(r.type || '—') + '</td>' +
          '<td class="num">' + (r.odometer ? num(r.odometer, 0) : '—') + '</td>' +
          '<td class="small">' + esc(r.workshop || '—') + '</td>' +
          '<td class="num nowrap">' + esc(fmoney(r.cost)) + '</td>' +
          '<td class="small nowrap">' + (r.nextDate ? esc(AMB.fmtDayShort(r.nextDate)) : '') +
             (r.nextKm ? (r.nextDate ? ' / ' : '') + num(r.nextKm, 0) + ' كم' : '') +
             (!r.nextDate && !r.nextKm ? '<span class="muted">—</span>' : '') + '</td>' +
          '<td>' + (r.status === 'تمت' ? '<span class="tag ok">تمت</span>' : '<span class="tag warn">' + esc(r.status || 'قيد التنفيذ') + '</span>') + '</td>' +
          '<td class="acts no-print"><button class="btn sm" data-maint="' + r._id + '">✎</button></td>' +
        '</tr>';
      });
      h += '</tbody></table></div></div>';
    }

    host.innerHTML = h;
    host.querySelector('#mfVeh').onchange = function () { maintVeh = this.value; render(); };
    host.querySelector('#addMaint').onclick = function () { editMaint(null, maintVeh || null); };
    host.querySelector('#mfExp').onclick = function () {
      var rows = [['التاريخ', 'السيارة', 'النوع', 'العداد', 'الورشة', 'قطع الغيار', 'التكلفة', 'الموعد الجاي (تاريخ)', 'الموعد الجاي (كم)', 'الحالة', 'ملاحظات']];
      filtered.forEach(function (r) {
        rows.push([r.date, M.vehicleName(r.vehicleId), r.type, r.odometer || '', r.workshop || '',
                   r.parts || '', r.cost || 0, r.nextDate || '', r.nextKm || '', r.status || '', r.notes || '']);
      });
      UI.downloadCSV('سجل-الصيانة.csv', rows); AMB.toast('تم التصدير', 'ok');
    };
    host.querySelectorAll('[data-maint]').forEach(function (b) { b.onclick = function () { editMaint(b.dataset.maint); }; });
    host.querySelectorAll('[data-maintdone]').forEach(function (b) {
      b.onclick = function () {
        var old = S.byId('maintenance', b.dataset.maintdone);
        editMaint(null, old.vehicleId, { type: old.type, notes: 'تكرار لـ: ' + (old.type || 'صيانة') });
      };
    });

    /* أزرار البلاغات */
    host.querySelectorAll('[data-issuefix]').forEach(function (b) {
      b.onclick = function () {
        var r = S.byId('incidents', b.dataset.issuefix);
        editMaint(null, r.vehicleId, {
          type: mapIssueType(r.type),
          notes: 'بلاغ من ' + M.staffName(r.staffId) + ' (' + AMB.fmtDayShort(AMB.toISODay(new Date(r.ts))) + '): ' + r.description,
          status: 'قيد التنفيذ'
        }, function () {
          /* نعلّم البلاغ بعد الحفظ الفعلي — مش بمجرد فتح النافذة */
          r.status = 'حُوِّل لصيانة';
          S.put('incidents', r);
        });
      };
    });
    host.querySelectorAll('[data-issuedone]').forEach(function (b) {
      b.onclick = function () {
        var r = S.byId('incidents', b.dataset.issuedone);
        r.status = 'تم الحل'; r.resolvedAt = Date.now();
        S.put('incidents', r);
        AMB.toast('تم إغلاق البلاغ', 'ok');
      };
    });
    host.querySelectorAll('[data-issueloc]').forEach(function (b) {
      b.onclick = function () {
        var r = S.byId('incidents', b.dataset.issueloc);
        if (r.lat != null) window.open('https://www.google.com/maps?q=' + r.lat + ',' + r.lng, '_blank', 'noopener');
      };
    });
  }

  function mapIssueType(t) {
    var map = { 'عطل ميكانيكي': 'عطل طارئ', 'كهرباء': 'كهرباء', 'إطار': 'إطارات',
                'فرامل': 'فرامل', 'تكييف / تبريد': 'تبريد وتكييف',
                'نقص أجهزة طبية': 'أجهزة طبية', 'نقص مستلزمات': 'أخرى',
                'حادث': 'عطل طارئ', 'أخرى': 'أخرى' };
    return map[t] || 'أخرى';
  }

  var maintVeh = '';

  function editMaint(id, vehicleId, preset, onSaved) {
    var vehicles = S.all('vehicles');
    if (!vehicles.length) { AMB.toast('أضف سيارة الأول', 'warn'); go('fleet'); return; }

    var rec = id ? Object.assign({}, S.byId('maintenance', id)) : Object.assign({
      vehicleId: vehicleId || vehicles[0]._id, date: AMB.today(), type: 'صيانة دورية',
      odometer: vehicleId ? M.odometer(vehicleId) : '', workshop: '', parts: '',
      cost: '', nextDate: '', nextKm: '', status: 'تمت', notes: ''
    }, preset || {});

    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }

    var body =
      '<div class="row">' +
        F({ key: 'vehicleId', label: 'السيارة', type: 'select', value: rec.vehicleId,
            options: vehicles.map(function (v) { return { value: v._id, text: v.name }; }) }) +
        F({ key: 'date', label: 'التاريخ', type: 'date', value: rec.date }) +
        F({ key: 'type', label: 'نوع الصيانة', type: 'select', value: rec.type, options: MAINT_TYPES }) +
      '</div>' +
      '<div class="row">' +
        F({ key: 'odometer', label: 'قراءة العداد (كم)', type: 'number', value: rec.odometer, min: 0 }) +
        F({ key: 'cost', label: 'التكلفة (ج)', type: 'number', value: rec.cost, min: 0 }) +
        F({ key: 'status', label: 'الحالة', type: 'select', value: rec.status, options: ['تمت', 'قيد التنفيذ', 'مؤجلة'] }) +
      '</div>' +
      F({ key: 'workshop', label: 'الورشة / الفني', value: rec.workshop, placeholder: 'ورشة الحاج سيد — 010...' }) +
      F({ key: 'parts', label: 'قطع الغيار المستبدلة', value: rec.parts, placeholder: 'فلتر زيت، 4 لتر زيت 20W50' }) +
      '<div class="note">💡 املأ خانة أو اتنين من دول عشان النظام ينبهك تلقائياً قبل الموعد الجاي. ' +
      '<span id="_every"></span></div>' +
      '<div class="row">' +
        F({ key: 'nextDate', label: 'الصيانة الجاية — بتاريخ', type: 'date', value: rec.nextDate,
            hint: 'التنبيه بيظهر قبلها بأسبوعين' }) +
        F({ key: 'nextKm', label: 'الصيانة الجاية — عند عداد (كم)', type: 'number', value: rec.nextKm, min: 0,
            hint: 'التنبيه بيظهر قبلها بـ 1000 كم' }) +
      '</div>' +
      F({ key: 'notes', label: 'ملاحظات', type: 'textarea', value: rec.notes, rows: 2 });

    var btns = [{ text: id ? 'حفظ' : 'إضافة', cls: 'pri', keepOpen: true, onClick: function (api) {
      var d = UI.readForm(api.body, ids);
      d.cost = Number(d.cost) || 0;
      d.odometer = Number(d.odometer) || 0;
      d.nextKm = Number(d.nextKm) || 0;
      Object.assign(rec, d);
      if (!S.put('maintenance', rec)) return false;
      /* حدّث عداد السيارة لو أعلى */
      var v = S.byId('vehicles', rec.vehicleId);
      if (v && rec.odometer > (Number(v.odometer) || 0)) { v.odometer = rec.odometer; S.put('vehicles', v); }
      if (onSaved) onSaved(rec);
      api.close(); AMB.toast('تم الحفظ', 'ok'); return true;
    } }];
    if (id) btns.push({ text: 'حذف', cls: 'danger', keepOpen: true, onClick: function (api) {
      UI.confirm('حذف سجل الصيانة؟', { danger: true }).then(function (ok) {
        if (ok) { S.remove('maintenance', id); api.close(); AMB.toast('تم الحذف'); }
      }); return false;
    } });
    btns.push({ spacer: true }, { text: 'إغلاق' });

    var m = UI.modal({ title: id ? 'تعديل سجل صيانة' : 'سجل صيانة جديد', body: body, buttons: btns });
    /* عند تغيير السيارة، اقترح العداد */
    m.body.querySelector('#' + ids.vehicleId.id).onchange = function () {
      var o = m.body.querySelector('#' + ids.odometer.id);
      if (!o.value || Number(o.value) === 0) o.value = M.odometer(this.value) || '';
      suggestNext(true);
    };

    /* اقتراح الموعد الجاي حسب نوع الصيانة */
    function suggestNext(force) {
      var type = m.body.querySelector('#' + ids.type.id).value;
      var ev = MAINT_EVERY[type];
      var box = m.body.querySelector('#_every');
      var nd = m.body.querySelector('#' + ids.nextDate.id);
      var nk = m.body.querySelector('#' + ids.nextKm.id);

      if (!ev) { box.innerHTML = ''; return; }
      box.innerHTML = 'المعتاد لـ«' + esc(type) + '»: <strong>' + esc(ev.label) + '</strong> ' +
                      '<button type="button" class="btn sm" id="_applyEvery">طبّقه</button>';
      box.querySelector('#_applyEvery').onclick = function () { apply(); };
      if (force || (!nd.value && !nk.value)) apply();

      function apply() {
        if (ev.days) {
          var base = AMB.parseDay(m.body.querySelector('#' + ids.date.id).value) || new Date();
          nd.value = AMB.toISODay(new Date(base.getTime() + ev.days * 86400000));
        }
        if (ev.km) {
          var odo = Number(m.body.querySelector('#' + ids.odometer.id).value) || 0;
          if (odo) nk.value = odo + ev.km;
        }
      }
    }
    m.body.querySelector('#' + ids.type.id).onchange = function () { suggestNext(true); };
    m.body.querySelector('#' + ids.odometer.id).addEventListener('change', function () { suggestNext(false); });
    if (!id) suggestNext(true); else suggestNext(false);
  }

  /* ============================================================
     7) التفويل
     ============================================================ */

  function viewFuel(host) {
    var recs = S.all('fuel').sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    var filtered = recs.filter(function (r) { return !fuelVeh || r.vehicleId === fuelVeh; });

    var h = '<div class="filters no-print">' +
      '<label>السيارة</label><select id="ffVeh"><option value="">الكل</option>' +
      S.all('vehicles').map(function (v) { return '<option value="' + v._id + '"' + (fuelVeh === v._id ? ' selected' : '') + '>' + esc(v.name) + '</option>'; }).join('') + '</select>' +
      '<span class="spacer"></span><button class="btn sm" id="ffExp">⤓ تصدير</button>' +
      '<button class="btn pri sm" id="addFuel">+ تفويل</button></div>';

    /* ملخص الشهر */
    var mStart = AMB.today().slice(0, 8) + '01';
    var mRecs = filtered.filter(function (r) { return r.date >= mStart; });
    var mLiters = mRecs.reduce(function (a, r) { return a + (Number(r.liters) || 0); }, 0);
    var mCost = mRecs.reduce(function (a, r) { return a + (Number(r.total) || 0); }, 0);

    h += '<div class="grid g4" style="margin-bottom:14px">' +
      stat('تكلفة الشهر', fmoney(mCost), mRecs.length + ' عملية تفويل', '#a86300') +
      stat('لترات الشهر', num(mLiters, 0) + ' لتر', mLiters ? 'بمتوسط ' + fnum(mCost / mLiters, 2) + ' ج/لتر' : '', '#1d75d8') +
      stat('إجمالي السجل', fmoney(filtered.reduce(function (a, r) { return a + (Number(r.total) || 0); }, 0)), filtered.length + ' عملية', '#7b61ff') +
      '</div>';

    /* استهلاك كل سيارة */
    var vehs = S.all('vehicles').filter(function (v) { return !fuelVeh || v._id === fuelVeh; });
    if (vehs.length) {
      h += '<div class="card"><div class="card-h"><h3>معدل الاستهلاك</h3></div><ul class="list">';
      vehs.forEach(function (v) {
        var c = M.consumption(v._id);
        h += '<li><span class="swatch" style="width:14px;height:14px;background:' + esc(v.color) + '"></span>' +
          '<div style="flex:1"><div class="ttl">' + esc(v.name) + '</div>' +
          '<div class="sub">' + (c ? num(c.km, 0) + ' كم على ' + num(c.liters, 1) + ' لتر (' + c.fills + ' تعبئة)'
                                  : 'محتاج تعبئتين على الأقل بقراءات عداد صحيحة') + '</div></div>' +
          '<div style="text-align:end"><div class="ttl">' + (c ? num(c.kmPerLiter, 1) + ' <span class="small muted">كم/لتر</span>' : '—') + '</div>' +
          (c ? '<div class="sub">' + num(100 / c.kmPerLiter, 1) + ' لتر/100كم</div>' : '') + '</div></li>';
      });
      h += '</ul></div>';
    }

    if (!filtered.length) {
      h += '<div class="card"><div class="card-b tight">' +
        UI.empty('⛽', 'مفيش سجلات تفويل', 'سجّل كل تعبئة بقراءة العداد عشان النظام يحسب الاستهلاك') + '</div></div>';
    } else {
      h += '<div class="card"><div class="card-h"><h3>سجل التفويل</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>التاريخ</th><th>السيارة</th><th>لتر</th><th>سعر اللتر</th><th>الإجمالي</th><th>العداد</th><th>المحطة</th><th>السائق</th><th></th>' +
        '</tr></thead><tbody>';
      filtered.forEach(function (r) {
        h += '<tr>' +
          '<td class="num nowrap">' + esc(AMB.fmtDayShort(r.date)) + '</td>' +
          '<td class="nowrap">' + esc(M.vehicleName(r.vehicleId)) + '</td>' +
          '<td class="num">' + num(r.liters, 1) + '</td>' +
          '<td class="num">' + num(r.price, 2) + '</td>' +
          '<td class="num nowrap"><strong>' + esc(fmoney(r.total)) + '</strong></td>' +
          '<td class="num">' + (r.odometer ? num(r.odometer, 0) : '<span class="muted">—</span>') + '</td>' +
          '<td class="small">' + esc(r.station || '—') + '</td>' +
          '<td class="small">' + esc(r.driverId ? M.staffName(r.driverId) : '—') + '</td>' +
          '<td class="acts no-print"><button class="btn sm" data-fuel="' + r._id + '">✎</button></td>' +
        '</tr>';
      });
      h += '</tbody></table></div></div>';
    }

    host.innerHTML = h;
    host.querySelector('#ffVeh').onchange = function () { fuelVeh = this.value; render(); };
    host.querySelector('#addFuel').onclick = function () { editFuel(null, fuelVeh || null); };
    host.querySelector('#ffExp').onclick = function () {
      var rows = [['التاريخ', 'السيارة', 'لتر', 'سعر اللتر', 'الإجمالي', 'العداد', 'المحطة', 'السائق', 'ملاحظات']];
      filtered.forEach(function (r) {
        rows.push([r.date, M.vehicleName(r.vehicleId), r.liters, r.price, r.total, r.odometer || '',
                   r.station || '', r.driverId ? M.staffName(r.driverId) : '', r.notes || '']);
      });
      UI.downloadCSV('سجل-التفويل.csv', rows); AMB.toast('تم التصدير', 'ok');
    };
    host.querySelectorAll('[data-fuel]').forEach(function (b) { b.onclick = function () { editFuel(b.dataset.fuel); }; });
  }

  var fuelVeh = '';

  function editFuel(id, vehicleId) {
    var vehicles = S.all('vehicles');
    if (!vehicles.length) { AMB.toast('أضف سيارة الأول', 'warn'); go('fleet'); return; }
    var drivers = S.all('staff').sort(byName);

    var rec = id ? Object.assign({}, S.byId('fuel', id)) : {
      vehicleId: vehicleId || vehicles[0]._id, date: AMB.today(),
      liters: '', price: '', total: '', odometer: '', station: '', driverId: '', notes: ''
    };

    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }

    var body =
      '<div class="row">' +
        F({ key: 'vehicleId', label: 'السيارة', type: 'select', value: rec.vehicleId,
            options: vehicles.map(function (v) { return { value: v._id, text: v.name }; }) }) +
        F({ key: 'date', label: 'التاريخ', type: 'date', value: rec.date }) +
      '</div>' +
      '<div class="row">' +
        F({ key: 'liters', label: 'عدد اللترات', type: 'number', value: rec.liters, min: 0, step: '0.1', req: true }) +
        F({ key: 'price', label: 'سعر اللتر (ج)', type: 'number', value: rec.price, min: 0, step: '0.01' }) +
        F({ key: 'total', label: 'الإجمالي (ج)', type: 'number', value: rec.total, min: 0, step: '0.01' }) +
      '</div>' +
      '<div class="note">اكتب اتنين من التلاتة والتالت هيتحسب لوحده.</div>' +
      '<div class="row">' +
        F({ key: 'odometer', label: 'قراءة العداد (كم)', type: 'number', value: rec.odometer, min: 0,
            hint: 'مهمة جداً — من غيرها مش هينفع نحسب الاستهلاك' }) +
        F({ key: 'station', label: 'المحطة', value: rec.station, placeholder: 'موبيل — طريق النصر' }) +
      '</div>' +
      F({ key: 'driverId', label: 'السائق', type: 'select', value: rec.driverId,
          options: [{ value: '', text: '— غير محدد —' }].concat(drivers.map(function (s) { return { value: s._id, text: s.name }; })) }) +
      F({ key: 'notes', label: 'ملاحظات', type: 'textarea', value: rec.notes, rows: 2 });

    var btns = [{ text: id ? 'حفظ' : 'إضافة', cls: 'pri', keepOpen: true, onClick: function (api) {
      var d = UI.readForm(api.body, ids);
      d.liters = Number(d.liters) || 0;
      d.price = Number(d.price) || 0;
      d.total = Number(d.total) || 0;
      d.odometer = Number(d.odometer) || 0;
      if (!d.liters) { AMB.toast('عدد اللترات مطلوب', 'error'); return false; }
      Object.assign(rec, d);
      if (!S.put('fuel', rec)) return false;
      var v = S.byId('vehicles', rec.vehicleId);
      if (v && rec.odometer > (Number(v.odometer) || 0)) { v.odometer = rec.odometer; S.put('vehicles', v); }
      api.close(); AMB.toast('تم الحفظ', 'ok'); return true;
    } }];
    if (id) btns.push({ text: 'حذف', cls: 'danger', keepOpen: true, onClick: function (api) {
      UI.confirm('حذف سجل التفويل؟', { danger: true }).then(function (ok) {
        if (ok) { S.remove('fuel', id); api.close(); AMB.toast('تم الحذف'); }
      }); return false;
    } });
    btns.push({ spacer: true }, { text: 'إغلاق' });

    var m = UI.modal({ title: id ? 'تعديل تفويل' : 'تسجيل تفويل', body: body, buttons: btns });

    /* حساب تلقائي للحقل الناقص */
    var L = m.body.querySelector('#' + ids.liters.id);
    var P = m.body.querySelector('#' + ids.price.id);
    var T = m.body.querySelector('#' + ids.total.id);
    var lastEdited = [];
    function track(el, name) {
      el.addEventListener('input', function () {
        lastEdited = [name].concat(lastEdited.filter(function (x) { return x !== name; })).slice(0, 2);
        var l = Number(L.value), p = Number(P.value), t = Number(T.value);
        var has = lastEdited.slice(0, 2);
        if (has.indexOf('l') > -1 && has.indexOf('p') > -1 && l && p) T.value = (l * p).toFixed(2);
        else if (has.indexOf('l') > -1 && has.indexOf('t') > -1 && l && t) P.value = (t / l).toFixed(2);
        else if (has.indexOf('p') > -1 && has.indexOf('t') > -1 && p && t) L.value = (t / p).toFixed(1);
      });
    }
    track(L, 'l'); track(P, 'p'); track(T, 't');

    m.body.querySelector('#' + ids.vehicleId.id).onchange = function () {
      var o = m.body.querySelector('#' + ids.odometer.id);
      if (!o.value) o.value = M.odometer(this.value) || '';
    };
  }

  /* ============================================================
     8) الأفراد
     ============================================================ */

  /* البحث بالاسم وفترة عدّ المهام — الافتراضي الشهر الحالي */
  var stfQ = '', stfFrom = null, stfTo = null;

  /* حدود شهر بالنسبة للشهر الحالي: 0 الشهر ده، -1 اللي فات */
  function monthRange(offset) {
    var n = new Date();
    return { from: AMB.toISODay(new Date(n.getFullYear(), n.getMonth() + offset, 1)),
             to: AMB.toISODay(new Date(n.getFullYear(), n.getMonth() + offset + 1, 0)) };
  }

  function staffRanges() {
    var y = new Date().getFullYear();
    return {
      m0: { t: 'الشهر ده', r: monthRange(0) },
      m1: { t: 'الشهر اللي فات', r: monthRange(-1) },
      m3: { t: 'آخر 3 شهور', r: { from: monthRange(-2).from, to: monthRange(0).to } },
      y:  { t: 'السنة دي', r: { from: y + '-01-01', to: y + '-12-31' } }
    };
  }

  function viewStaff(host) {
    var staff = S.all('staff').sort(byRoleThenName);
    var from = stfFrom || monthRange(0).from, to = stfTo || monthRange(0).to;
    if (from > to) { stfFrom = to; stfTo = from; from = stfFrom; to = stfTo; }
    /* الشاشة بتترسم من جديد مع أي بيانات جاية من جهاز تاني —
       لو كان بيكتب في البحث وقتها، نرجّعله المؤشر مكانه */
    var typing = document.activeElement && document.activeElement.id === 'stQ';

    /* عدد المهام اللي اتكلّف بيها كل فرد في الفترة — الملغاة مش داخلة، زي المستحقات */
    var inRange = M.assignmentsBetween(from, to).filter(function (a) { return a.status !== 'ملغاة'; });
    var jobsOf = {};
    inRange.forEach(function (a) {
      (a.crew || []).forEach(function (sid) { jobsOf[sid] = (jobsOf[sid] || 0) + 1; });
    });

    var R = staffRanges();
    var h = '<div class="filters no-print">' +
            '<input type="search" id="stQ" placeholder="🔍 ابحث بالاسم أو الموبايل" value="' + esc(stfQ) + '" style="min-width:210px">' +
            /* كل عنوان مع خانته — عشان على الموبايل «من» ما تلزقش جنب البحث */
            '<span style="display:inline-flex;align-items:center;gap:6px"><label>من</label><input type="date" id="stFrom" value="' + from + '"></span>' +
            '<span style="display:inline-flex;align-items:center;gap:6px"><label>إلى</label><input type="date" id="stTo" value="' + to + '"></span>' +
            Object.keys(R).map(function (k) {
              var on = R[k].r.from === from && R[k].r.to === to;
              return '<button class="btn sm' + (on ? ' acc' : '') + '" data-rng="' + k + '">' + esc(R[k].t) + '</button>';
            }).join('') +
            '<span class="spacer"></span>' +
            '<button class="btn sm" id="stAcc">🔐 حسابات الفريق</button>' +
            '<button class="btn sm" id="stExp">⤓ تصدير</button>' +
            '<button class="btn pri sm" id="addStaff">+ فرد جديد</button></div>';

    if (!staff.length) {
      h += '<div class="card"><div class="card-b tight">' +
        UI.empty('☺', 'مفيش أفراد مسجلين', 'سجّل السواقين والمسعفين عشان تقدر تكلّفهم بالمهام وتتابع حضورهم',
                 '<button class="btn pri" id="addStaff2">أضف أول فرد</button>') + '</div></div>';
    } else {
      h += '<div class="note" id="stSum" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"></div>';
      h += '<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>الاسم</th><th>الوظيفة</th><th>الموبايل</th><th>الحساب</th><th>مهام الفترة</th><th>آخر حركة</th><th>رابط الموبايل</th><th></th>' +
        '</tr></thead><tbody>';
      var lastRole = null;
      staff.forEach(function (s) {
        if (s.role !== lastRole) {
          lastRole = s.role;
          var c = roleColor(s.role);
          var count = staff.filter(function (x) { return x.role === s.role; }).length;
          h += '<tr class="tbl-group" style="--c:' + c + '"><td colspan="8">' +
            esc(s.role || 'بدون وظيفة') + ' <span class="muted">(' + count + ')</span></td></tr>';
        }
        var jobs = jobsOf[s._id] || 0;
        var last = S.all('attendance').filter(function (r) { return r.staffId === s._id; })
                    .sort(function (a, b) { return b.ts - a.ts; })[0];
        h += '<tr data-q="' + esc(normAr(s.name) + ' ' + String(s.phone || '').replace(/\D/g, '')) + '"' +
             ' data-n="' + jobs + '" data-id="' + s._id + '" data-name="' + esc(s.name) + '">' +
          '<td><strong>' + esc(s.name) + '</strong></td>' +
          '<td>' + esc(s.role || '—') + '</td>' +
          '<td class="mono small">' + telLink(s.phone) + '</td>' +
          '<td>' + (function (a) { return '<span class="tag ' + a.k + '">' + esc(a.t) + '</span>'; })(acctStatus(s)) + '</td>' +
          '<td class="num"><button class="btn sm" data-jobs="' + s._id + '" title="اعرض مهامه في الفترة">' + jobs + '</button></td>' +
          '<td class="small">' + (last ? esc(AMB.ago(last.ts)) : '<span class="muted">لا يوجد</span>') + '</td>' +
          '<td class="no-print"><button class="btn sm" data-link="' + s._id + '">📱 نسخ</button></td>' +
          '<td class="acts no-print"><button class="btn sm" data-staff="' + s._id + '">✎</button></td>' +
        '</tr>';
      });
      h += '<tr id="stNone" class="hidden"><td colspan="8">' +
        UI.empty('🔍', 'مفيش حد بالاسم ده', 'جرّب جزء من الاسم بس، أو امسح البحث') + '</td></tr>';
      h += '</tbody></table></div></div>';
    }

    host.innerHTML = h;
    var add = function () { editStaff(null); };
    host.querySelector('#addStaff').onclick = add;
    var a2 = host.querySelector('#addStaff2'); if (a2) a2.onclick = add;
    host.querySelectorAll('[data-staff]').forEach(function (b) { b.onclick = function () { editStaff(b.dataset.staff); }; });
    host.querySelectorAll('[data-jobs]').forEach(function (b) { b.onclick = function () { staffJobs(b.dataset.jobs, from, to); }; });
    host.querySelectorAll('[data-link]').forEach(function (b) {
      b.onclick = function () { showDriverLink(b.dataset.link); };
    });

    host.querySelector('#stFrom').onchange = function () { stfFrom = this.value || null; render(); };
    host.querySelector('#stTo').onchange = function () { stfTo = this.value || null; render(); };
    host.querySelectorAll('[data-rng]').forEach(function (b) {
      b.onclick = function () { var r = R[b.dataset.rng].r; stfFrom = r.from; stfTo = r.to; render(); };
    });

    /* الفلترة بالاسم بتخفي الصفوف بس من غير إعادة رسم — عشان الكتابة ما تتقطعش */
    function applyQ() {
      var sum = host.querySelector('#stSum');
      if (!sum) return;
      var q = normAr(stfQ);
      if (/^[\d\s+-]+$/.test(q)) q = q.replace(/\D/g, '');
      var shown = [], group = null, inGroup = 0;
      function closeGroup() { if (group) group.classList.toggle('hidden', !inGroup); }
      host.querySelectorAll('tbody tr').forEach(function (tr) {
        if (tr.classList.contains('tbl-group')) { closeGroup(); group = tr; inGroup = 0; return; }
        if (!tr.dataset.id) return;
        var ok = !q || tr.dataset.q.indexOf(q) > -1;
        tr.classList.toggle('hidden', !ok);
        if (ok) { shown.push(tr); inGroup++; }
      });
      closeGroup();
      host.querySelector('#stNone').classList.toggle('hidden', shown.length > 0);

      var period = 'من ' + AMB.fmtDay(from) + ' إلى ' + AMB.fmtDay(to);
      var s1;
      if (q && shown.length === 1) {
        s1 = '<span style="flex:1"><strong>' + esc(shown[0].dataset.name) + '</strong> اتطلب منه <strong>' +
             shown[0].dataset.n + ' مهمة</strong> ' + esc(period) + '</span>' +
             '<button class="btn sm acc" id="stOne">اعرض المهام</button>';
      } else if (q) {
        var tot = shown.reduce(function (a, tr) { return a + (Number(tr.dataset.n) || 0); }, 0);
        s1 = '<span style="flex:1">نتيجة البحث: <strong>' + shown.length + '</strong> فرد — اتطلب منهم <strong>' +
             tot + '</strong> مهمة ' + esc(period) + '</span>';
      } else {
        s1 = '<span style="flex:1"><strong>' + inRange.length + '</strong> مهمة ' + esc(period) +
             ' — اكتب اسم عشان تعرف اتطلب منه كام مهمة، أو اضغط على الرقم جنب أي فرد.</span>';
      }
      sum.innerHTML = s1;
      var one = sum.querySelector('#stOne');
      if (one) one.onclick = function () { staffJobs(shown[0].dataset.id, from, to); };
    }
    var qi = host.querySelector('#stQ');
    qi.oninput = function () { stfQ = qi.value; applyQ(); };
    applyQ();
    if (typing) {
      qi.focus();
      try { qi.setSelectionRange(qi.value.length, qi.value.length); } catch (e) { }
    }

    host.querySelector('#stAcc').onclick = teamAccounts;
    var ex = host.querySelector('#stExp');
    if (ex) ex.onclick = function () {
      var rows = [['الاسم', 'الوظيفة', 'الموبايل', 'الرقم القومي', 'رقم الرخصة', 'تاريخ انتهاء الرخصة', 'العنوان', 'ملاحظات',
                   'عدد المهام من ' + from + ' إلى ' + to]];
      staff.forEach(function (s) {
        rows.push([s.name, s.role || '', s.phone || '', s.nid || '', s.license || '', s.licenseExp || '', s.address || '', s.notes || '',
                   jobsOf[s._id] || 0]);
      });
      UI.downloadCSV('بيانات-الأفراد.csv', rows); AMB.toast('تم التصدير', 'ok');
    };
  }

  /* كل المهام اللي اتكلّف بيها فرد خلال فترة — بتتفتح من عمود «مهام الفترة».
     العدد زي المستحقات بالظبط: الملغاة مش محسوبة، بس بتظهر في الجدول للعلم. */
  function staffJobs(staffId, from, to) {
    var s = S.byId('staff', staffId);
    if (!s) return;
    var st = S.settings();
    var all = M.assignmentsBetween(from, to).filter(function (a) { return (a.crew || []).indexOf(staffId) > -1; });
    var jobs = all.filter(function (a) { return a.status !== 'ملغاة'; });
    var cancelled = all.length - jobs.length;
    var counts = M.countsAttendance(staffId);
    var att = S.all('attendance').filter(function (r) { return r.staffId === staffId; });
    function showed(j) {
      return att.some(function (r) {
        return r.assignmentId === j._id && (r.kind === 'arrive_venue' || r.kind === 'depart_garage');
      });
    }

    var nDone = 0, nShowed = 0, byVenue = {};
    jobs.forEach(function (j) {
      if (j.status === 'منتهية') nDone++;
      if (showed(j)) nShowed++;
      byVenue[j.venueId] = (byVenue[j.venueId] || 0) + 1;
    });
    var period = AMB.fmtDay(from) + ' — ' + AMB.fmtDay(to);
    /* لو الفترة في سنة واحدة، اليوم من غير السنة كفاية */
    var dayFmt = from.slice(0, 4) === to.slice(0, 4) ? AMB.fmtDayShort : AMB.fmtDay;

    var h = '<div class="print-head"><h2>' + esc(st.company) + '</h2>' +
            '<p>مهام ' + esc(s.name) + ' — ' + esc(period) + '</p></div>';

    h += '<div class="row" style="margin-bottom:14px">' +
      '<div><div class="small muted">الاسم</div><strong style="font-size:1.05rem">' + esc(s.name) + '</strong></div>' +
      '<div><div class="small muted">الوظيفة</div><strong>' + esc(s.role || '—') + '</strong></div>' +
      '<div><div class="small muted">الموبايل</div><strong class="mono">' + telLink(s.phone) + '</strong></div>' +
      '<div><div class="small muted">الفترة</div><strong>' + esc(period) + '</strong></div>' +
      '</div>';

    h += '<div class="grid g4" style="margin-bottom:14px">' +
      stat('اتطلب منه', jobs.length + ' مهمة', cancelled ? 'غير ' + cancelled + ' اتلغت' : 'خلال الفترة', '#1d75d8') +
      stat('انتهت', nDone, '', '#17864a') +
      stat('مجدولة / جارية', jobs.length - nDone, 'لسه ما انتهتش', '#a86300') +
      stat(counts ? 'سجّل حضور' : 'سجّل حركة', nShowed + ' / ' + jobs.length,
           nShowed < nDone ? (nDone - nShowed) + ' مهمة انتهت من غير تسجيل' : '',
           nShowed < nDone ? '#c1121f' : '#17864a') +
      '</div>';

    var vk = Object.keys(byVenue).sort(function (a, b) { return byVenue[b] - byVenue[a]; });
    if (vk.length) {
      h += '<div class="small muted" style="margin-bottom:6px">حسب الملعب</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px">' +
        vk.map(function (k) { return '<span class="tag info">' + esc(M.venueName(k)) + ' × ' + byVenue[k] + '</span>'; }).join('') +
        '</div>';
    }

    if (!all.length) {
      h += '<div class="note">مفيش مهام للفرد ده في الفترة دي.</div>';
    } else {
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>اليوم</th><th>الوقت</th><th>الملعب</th><th>السيارة</th><th>الحالة</th><th>' + (counts ? 'الحضور' : 'الحركة') + '</th>' +
        '</tr></thead><tbody>';
      all.forEach(function (j) {
        var off = j.status === 'ملغاة';
        var ic = sportIcon(j.sport);
        h += '<tr data-job="' + j._id + '" style="cursor:pointer' + (off ? ';opacity:.55' : '') + '">' +
          '<td class="nowrap">' + esc(dayFmt(j.date)) + '</td>' +
          '<td class="num nowrap">' + esc(AMB.fmtTime(j.time)) + '</td>' +
          '<td>' + (ic ? ic + ' ' : '') + esc(M.venueName(j.venueId)) + '</td>' +
          '<td class="small nowrap">' + esc(M.vehicleName(j.vehicleId)) + '</td>' +
          '<td>' + statusTag(j.status) + '</td>' +
          '<td class="nowrap">' + (off ? '<span class="muted">—</span>'
            : showed(j) ? '<span class="tag ok">✓ سجّل</span>'
            : j.status === 'منتهية' ? '<span class="tag bad">ما سجّلش</span>'
            : '<span class="muted">—</span>') + '</td>' +
        '</tr>';
      });
      h += '</tbody><tfoot><tr style="background:var(--panel2);font-weight:700">' +
        '<td colspan="6">إجمالي ' + jobs.length + ' مهمة' + (cancelled ? ' — الملغاة (' + cancelled + ') مش محسوبة' : '') + '</td>' +
        '</tr></tfoot></table></div>';
    }

    var m = UI.modal({
      title: '☺ مهام ' + s.name, size: 'wide', body: h,
      buttons: [
        { text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () { window.print(); return false; } },
        { text: '⤓ تصدير', keepOpen: true, onClick: function () {
            var rows = [['الاسم', s.name], ['الوظيفة', s.role || ''], ['من', from, 'إلى', to], ['عدد المهام', jobs.length], [],
                        ['التاريخ', 'الوقت', 'الملعب', 'السيارة', 'الحالة', 'سجّل حضور']];
            all.forEach(function (j) {
              rows.push([j.date, j.time, M.venueName(j.venueId), M.vehicleName(j.vehicleId), j.status || 'مجدولة',
                         j.status === 'ملغاة' ? '' : (showed(j) ? 'نعم' : 'لا')]);
            });
            UI.downloadCSV('مهام-' + s.name + '_' + from + '_' + to + '.csv', rows);
            AMB.toast('تم التصدير', 'ok');
            return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ]
    });
    m.body.querySelectorAll('[data-job]').forEach(function (tr) {
      tr.onclick = function () { m.close(); jobDetail(tr.dataset.job); };
    });
  }

  /* ---------- حسابات الفريق: رقم الموبايل + رقم سري 4 أرقام ----------
     المدير بيفعّل الحساب ويدّي الفرد رقم مؤقت، والفرد بيغيّره أول ما يدخل.
     الحساب بيتربط بأول موبايل يدخل منه — إلا «الإدارة» (أو أي حد متعلّم له)
     بيقدر يدخل من أكتر من جهاز. */

  function tempPin() { return String(1000 + Math.floor(Math.random() * 9000)); }

  /* تفعيل أو رقم مؤقت جديد — بيرجع الرقم عشان يتقال للفرد مرة واحدة */
  function issuePin(s) {
    var pin = tempPin();
    var acct = Object.assign({}, s.acct || {}, { on: true, salt: AMB.newSalt(), temp: true });
    if (acct.multi == null) acct.multi = s.role === 'إدارة';
    return AMB.hashPin(acct.salt, pin).then(function (h) {
      acct.pinH = h;
      S.patch('staff', s._id, { acct: acct, acctReq: null });
      return pin;
    });
  }

  function pinMessage(s, pin) {
    return 'أهلاً ' + s.name + ' 👋\nحسابك في تطبيق الإسعاف اتفعّل.\n' +
           'ادخل من «مسعف / سواق» برقم موبايلك: ' + (s.phone || '') + '\n' +
           'والرقم السري المؤقت: ' + pin + '\n' +
           'أول ما تدخل هيطلب منك تختار رقمك السري.';
  }

  function sendText(text) {
    if (window.AndroidApp && AndroidApp.share) { AndroidApp.share(text); return; }
    if (navigator.share) { navigator.share({ text: text }).catch(function () { }); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
      .then(function () { AMB.toast('اتنسخت الرسالة — الصقها في واتساب', 'ok'); },
            function () { AMB.toast('انسخ الرسالة بإيدك', 'warn'); });
  }

  function showPin(s, pin) {
    UI.modal({
      title: '🔐 الرقم المؤقت — ' + s.name, size: 'narrow',
      body: '<div class="confirm-fee" style="letter-spacing:10px">' + esc(pin) + '</div>' +
            '<p class="small muted center">ابعته لـ ' + esc(s.name) + ' بس. أول ما يدخل برقم موبايله والرقم ده، هيختار رقمه هو.</p>',
      buttons: [{ text: '📤 ابعته واتساب', cls: 'pri', keepOpen: true, onClick: function () { sendText(pinMessage(s, pin)); return false; } },
                { spacer: true }, { text: 'تم' }]
    });
  }

  function acctStatus(s) {
    var a = s.acct;
    if (!a || !a.on) return s.acctReq ? { k: 'warn', t: 'طلب تسجيل جديد' } : { k: '', t: 'مالوش حساب' };
    if (a.temp) return { k: 'info', t: 'مستني يغيّر الرقم المؤقت' };
    return { k: 'ok', t: 'مفعّل' };
  }

  /* قسم الحساب جوه بيانات الفرد */
  function staffAcctBox(box, rec) {
    if (!box) return;
    if (!rec._id) { box.innerHTML = '<div class="small muted">احفظ الفرد الأول، وبعدين فعّل حسابه.</div>'; return; }
    var s = S.byId('staff', rec._id) || rec;
    var a = s.acct || {}, st = acctStatus(s), last = s.acctLast;
    box.innerHTML = '<div class="acct">' +
      '<div class="acct-row"><span class="grow"><span class="tag ' + st.k + ' dot">' + esc(st.t) + '</span>' +
        (a.on ? ' <span class="small muted">' + (a.multi ? 'يدخل من أكتر من جهاز' : a.device ? 'مربوط بموبايل واحد' : 'هيتربط بأول موبايل يدخل منه') + '</span>' : '') +
      '</span></div>' +
      (last ? '<div class="small muted" style="margin-bottom:8px">آخر دخول ' + esc(AMB.ago(last.at)) + (last.dn ? ' — ' + esc(last.dn) : '') + '</div>' : '') +
      (!AMB.phoneKey(s.phone) || AMB.phoneKey(s.phone).length < 10
        ? '<div class="note warn" style="margin:0">اكتب رقم موبايل الفرد واحفظ — هيدخل بيه.</div>'
        : '<div class="btn-row">' +
            (a.on ? '<button type="button" class="btn sm" data-ac="pin">🔑 رقم مؤقت جديد</button>' +
                    (a.device && !a.multi ? '<button type="button" class="btn sm" data-ac="unbind">📱 فك ربط الموبايل</button>' : '') +
                    '<button type="button" class="btn sm danger" data-ac="off">إيقاف الحساب</button>'
                  : '<button type="button" class="btn sm pri" data-ac="on">✓ تفعيل الحساب</button>') +
          '</div>' +
          '<label class="chk' + (a.multi ? ' on' : '') + '" style="margin-top:8px"><input type="checkbox" id="_acMulti"' +
            (a.multi ? ' checked' : '') + (a.on ? '' : ' disabled') + '> يسمح له يدخل من أكتر من جهاز (للمدير)</label>') +
      '</div>';

    function sync() { rec.acct = (S.byId('staff', rec._id) || {}).acct; rec.acctReq = null; staffAcctBox(box, rec); }
    box.querySelectorAll('[data-ac]').forEach(function (b) {
      b.onclick = function () {
        var cur = S.byId('staff', rec._id);
        if (b.dataset.ac === 'on' || b.dataset.ac === 'pin') {
          issuePin(cur).then(function (pin) { sync(); showPin(cur, pin); });
        } else if (b.dataset.ac === 'unbind') {
          S.patch('staff', rec._id, { acct: Object.assign({}, cur.acct, { device: '' }) });
          AMB.toast('اتفك الربط — هيتربط بالموبايل اللي هيدخل منه الجاي', 'ok'); sync();
        } else if (b.dataset.ac === 'off') {
          UI.confirm('إيقاف حساب ' + cur.name + '؟', { danger: true, detail: 'مش هيقدر يدخل صفحة المسعفين لحد ما تفعّله تاني.' }).then(function (ok) {
            if (!ok) return;
            S.patch('staff', rec._id, { acct: Object.assign({}, cur.acct, { on: false }) }); sync();
          });
        }
      };
    });
    var mu = box.querySelector('#_acMulti');
    if (mu) mu.onchange = function () {
      var cur = S.byId('staff', rec._id);
      S.patch('staff', rec._id, { acct: Object.assign({}, cur.acct, { multi: mu.checked }) }); sync();
    };
  }

  /* شاشة حسابات الفريق: مين ليه حساب، تفعيل للكل، ومفتاح «الدخول إجباري» */
  function teamAccounts() {
    var m;
    function draw() {
      var st = S.settings(), staff = S.all('staff').sort(byRoleThenName);
      var noAcct = staff.filter(function (s) { return !(s.acct && s.acct.on); });
      var noPhone = noAcct.filter(function (s) { return AMB.phoneKey(s.phone).length < 10; });
      var h = '<div class="note ' + (st.staffLogin ? 'ok' : 'warn') + '" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
        '<span style="flex:1"><strong>الدخول بالحساب في صفحة المسعفين: ' + (st.staffLogin ? 'إجباري ✓' : 'مقفول') + '</strong><br>' +
        '<span class="small">' + (st.staffLogin ? 'كل فرد لازم يدخل برقم موبايله ورقمه السري.'
          : 'لسه الصفحة بتشتغل بالطريقة القديمة (اختيار الاسم). فعّل الحسابات للفريق الأول، وبعدين شغّله.') + '</span></span>' +
        '<button class="btn ' + (st.staffLogin ? 'danger' : 'pri') + '" id="_tlSw">' + (st.staffLogin ? 'إيقاف' : 'تشغيل') + '</button></div>';
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الاسم</th><th>الوظيفة</th><th>الموبايل</th><th>الحساب</th><th>آخر دخول</th></tr></thead><tbody>' +
        staff.map(function (s) {
          var a = acctStatus(s);
          return '<tr><td><strong>' + esc(s.name) + '</strong></td><td class="small">' + esc(s.role || '') + '</td>' +
            '<td class="mono small">' + esc(s.phone || '—') + '</td>' +
            '<td><span class="tag ' + a.k + '">' + esc(a.t) + '</span></td>' +
            '<td class="small">' + (s.acctLast ? esc(AMB.ago(s.acctLast.at)) : '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        (noAcct.length ? '<div class="btn-row" style="margin-top:10px"><button class="btn pri" id="_tlAll">✓ فعّل الحساب لكل اللي مالهمش (' +
          (noAcct.length - noPhone.length) + ')</button></div>' : '') +
        (noPhone.length ? '<div class="small muted" style="margin-top:6px">' + noPhone.length + ' من غير رقم موبايل — اكتبه في بياناتهم الأول: ' +
          esc(noPhone.map(function (s) { return s.name; }).join('، ')) + '</div>' : '');
      if (m) m.setBody(h);
      return h;
    }
    m = UI.modal({ title: '🔐 حسابات الفريق', size: 'wide', body: draw(), buttons: [{ spacer: true }, { text: 'إغلاق' }] });
    function bind() {
      var sw = m.body.querySelector('#_tlSw');
      sw.onclick = function () {
        var st = S.settings();
        if (!st.staffLogin) {
          var left = S.all('staff').filter(function (s) { return !(s.acct && s.acct.on); }).length;
          UI.confirm('تشغيل الدخول بالحساب؟', { detail: left ? left + ' فرد لسه مالهمش حساب — مش هيقدروا يسجلوا حضور لحد ما تفعّلهم.' : 'كل الفريق لازم يدخل برقم موبايله ورقمه السري.' })
            .then(function (ok) { if (ok) { st.staffLogin = true; S.saveSettings(st); draw(); bind(); } });
        } else {
          st.staffLogin = false; S.saveSettings(st); draw(); bind();
        }
      };
      var all = m.body.querySelector('#_tlAll');
      if (all) all.onclick = function () {
        var list = S.all('staff').filter(function (s) { return !(s.acct && s.acct.on) && AMB.phoneKey(s.phone).length >= 10; });
        var out = [];
        (function next(i) {
          if (i >= list.length) { draw(); bind(); return showPins(out); }
          issuePin(list[i]).then(function (pin) { out.push({ s: list[i], pin: pin }); next(i + 1); });
        })(0);
      };
    }
    bind();
  }

  /* أرقام مؤقتة لأكتر من فرد — كل واحد له زرار يبعتله رسالته */
  function showPins(list) {
    if (!list.length) return;
    var h = '<p class="small muted">ابعت لكل واحد رقمه هو بس. الأرقام دي مش هتظهر تاني — لو حد ضيّعه، اعمله «رقم مؤقت جديد».</p>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الاسم</th><th>الموبايل</th><th>الرقم المؤقت</th><th></th></tr></thead><tbody>' +
      list.map(function (x, i) {
        return '<tr><td>' + esc(x.s.name) + '</td><td class="mono small">' + esc(x.s.phone) + '</td>' +
          '<td class="mono" style="font-size:1.2rem;letter-spacing:4px"><strong>' + esc(x.pin) + '</strong></td>' +
          '<td><button class="btn sm pri" data-sp="' + i + '">📤 ابعتله</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    var m = UI.modal({ title: '🔑 الأرقام المؤقتة (' + list.length + ')', size: 'wide', body: h,
      buttons: [{ text: '🖨 طباعة', keepOpen: true, onClick: function () { window.print(); return false; } }, { spacer: true }, { text: 'تم' }] });
    m.body.querySelectorAll('[data-sp]').forEach(function (b) {
      b.onclick = function () { var x = list[+b.dataset.sp]; sendText(pinMessage(x.s, x.pin)); };
    });
  }

  function editStaff(id) {
    var rec = id ? Object.assign({}, S.byId('staff', id)) :
      { name: '', role: 'مسعف', phone: '', nid: '', license: '', licenseExp: '', address: '', notes: '' };
    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }
    var paySpecs = {
      ratePerJob: { key: 'ratePerJob', label: 'مكافأة المباراة (ج)', type: 'number', value: rec.ratePerJob, min: 0,
                    hint: 'سيبها فاضية عشان ياخد مكافأة وظيفته من الإعدادات.' },
      bonusPerJob: { key: 'bonusPerJob', label: 'بونص المباراة (ج)', type: 'number', value: rec.bonusPerJob, min: 0,
                     hint: 'فاضي = ياخد الافتراضي · صفر = مستثنى من البونص' }
    };

    var body =
      '<div class="row">' +
        F({ key: 'name', label: 'الاسم', value: rec.name, req: true }) +
        F({ key: 'role', label: 'الوظيفة', type: 'select', value: rec.role, options: ROLES }) +
      '</div>' +
      '<div class="field"><label>الحضور والانصراف</label>' +
        '<label class="chk" id="_attWrap"><input type="checkbox" id="_att"' +
        (M.countsAttendance(rec._id || '__new__') || (!id && !M.NO_ATTENDANCE_ROLES[rec.role]) ? ' checked' : '') +
        '> يُحسب في تقارير الحضور والتأخير</label>' +
        '<div class="hint" id="_attHint"></div></div>' +
      '<div class="row">' +
        F({ key: 'phone', label: 'الموبايل', type: 'tel', value: rec.phone, placeholder: '01xxxxxxxxx' }) +
        F({ key: 'nid', label: 'الرقم القومي', value: rec.nid }) +
        moneyField(F, paySpecs.ratePerJob) +
        moneyField(F, paySpecs.bonusPerJob) +
      '</div>' +
      '<div class="row">' +
        F({ key: 'license', label: 'رقم الرخصة', value: rec.license }) +
        F({ key: 'licenseExp', label: 'انتهاء الرخصة', type: 'date', value: rec.licenseExp }) +
      '</div>' +
      F({ key: 'address', label: 'العنوان', value: rec.address }) +
      F({ key: 'notes', label: 'ملاحظات', type: 'textarea', value: rec.notes, rows: 2 }) +
      '<div class="field"><label>🔐 حساب الدخول لصفحة المسعفين</label><div id="_acctBox"></div></div>';

    var btns = [{ text: id ? 'حفظ' : 'إضافة', cls: 'pri', keepOpen: true, onClick: function (api) {
      var d = UI.readForm(api.body, ids);
      if (!d.name) { AMB.toast('الاسم مطلوب', 'error'); return false; }
      d.countsAttendance = api.body.querySelector('#_att').checked;
      /* لو القفل شغّال الخانتين مش في النموذج — الأجر والبونص بيفضلوا زي ما هما */
      if (ids.ratePerJob) d.ratePerJob = Number(d.ratePerJob) || 0;
      if (ids.bonusPerJob) {
        /* فاضي = وَرِّث الافتراضي · صفر = مستثنى — لازم نفرّق بينهم */
        var bp = api.body.querySelector('#' + ids.bonusPerJob.id).value.trim();
        d.bonusPerJob = bp === '' ? null : (Number(bp) || 0);
      }
      Object.assign(rec, d); S.put('staff', rec); api.close(); AMB.toast('تم الحفظ', 'ok'); return true;
    } }];
    if (id) btns.push({ text: 'حذف', cls: 'danger', keepOpen: true, onClick: function (api) {
      UI.confirm('حذف ' + rec.name + '؟', { danger: true }).then(function (ok) {
        if (ok) { S.remove('staff', id); api.close(); AMB.toast('تم الحذف'); }
      }); return false;
    } });
    btns.push({ spacer: true }, { text: 'إغلاق' });

    var m = UI.modal({ title: id ? 'تعديل بيانات فرد' : 'فرد جديد', body: body, buttons: btns });
    bindMoneyFields(m.body, F, paySpecs);
    staffAcctBox(m.body.querySelector('#_acctBox'), rec);

    var roleSel = m.body.querySelector('#' + ids.role.id);
    var attBox = m.body.querySelector('#_att');
    var attHint = m.body.querySelector('#_attHint');
    var touched = false;
    attBox.addEventListener('change', function () {
      touched = true;
      m.body.querySelector('#_attWrap').classList.toggle('on', attBox.checked);
      hint();
    });
    roleSel.addEventListener('change', function () {
      if (!touched) attBox.checked = !M.NO_ATTENDANCE_ROLES[roleSel.value];
      m.body.querySelector('#_attWrap').classList.toggle('on', attBox.checked);
      hint();
    });
    function hint() {
      attHint.textContent = attBox.checked
        ? 'حركاته هتظهر في شاشة الحضور وهيتحسبله تأخير في تقرير الانضباط.'
        : 'حركاته هتتسجّل كحركة سيارة للتتبع — لكن مش هيتحسبله حضور ولا تأخير. ' +
          'ده الافتراضي للسواقين والممرضين.';
    }
    m.body.querySelector('#_attWrap').classList.toggle('on', attBox.checked);
    hint();
  }

  /* ============================================================
     9) الملاعب
     ============================================================ */

  function viewVenues(host) {
    var venues = S.all('venues').sort(byOrder);
    var noLoc = venues.filter(function (v) { return v.lat == null; });

    var h = '<div class="filters no-print">' +
            '<span class="small muted">رتّب الأندية بالأولوية — الترتيب ده بيظهر في كل قوايم الاختيار</span>' +
            '<span class="spacer"></span>' +
            '<button class="btn sm" id="sortAZ">ترتيب أبجدي</button>' +
            '<button class="btn pri sm" id="addVenue">+ ملعب جديد</button></div>';

    if (noLoc.length) {
      h += '<div class="note warn"><strong>' + noLoc.length + ' ملعب من غير موقع.</strong> ' +
        'من غير الموقع، تسجيل الحضور بالـ GPS مش هيشتغل للملاعب دي. ' +
        'أسهل طريقة: وأنت واقف في الملعب، افتح النظام واضغط «خذ موقعي الآن».</div>';
    }

    h += '<div class="card"><div id="venuesMap" class="map-mid"></div></div>';

    h += '<div class="card"><div class="tbl-wrap"><table class="tbl" id="venuesTbl"><thead><tr>' +
      '<th style="width:1%">#</th><th style="width:1%">ترتيب</th>' +
      '<th>الملعب / النادي</th><th>الموقع</th><th>نطاق الحضور</th><th>مبلغ افتراضي</th><th>مسؤول التواصل</th><th>مهام سابقة</th><th></th>' +
      '</tr></thead><tbody>';
    venues.forEach(function (v, i) {
      var jobs = S.all('assignments').filter(function (a) { return a.venueId === v._id; }).length;
      h += '<tr draggable="true" data-row="' + v._id + '">' +
        '<td class="num"><span class="rank' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</span></td>' +
        '<td class="no-print nowrap">' +
          '<button class="btn sm mv" data-up="' + v._id + '"' + (i === 0 ? ' disabled' : '') + ' title="تحريك لفوق">▲</button>' +
          '<button class="btn sm mv" data-down="' + v._id + '"' + (i === venues.length - 1 ? ' disabled' : '') + ' title="تحريك لتحت">▼</button>' +
          '<button class="btn sm mv" data-top="' + v._id + '"' + (i === 0 ? ' disabled' : '') + ' title="نقل لأول القائمة">⤒</button>' +
        '</td>' +
        '<td><span class="grip" title="اسحب للترتيب">⠿</span> <strong>' + esc(v.name) + '</strong>' +
          (v.address ? '<div class="sub small muted">' + esc(v.address) + '</div>' : '') + '</td>' +
        '<td>' + (v.lat != null ? '<span class="tag ok dot">محدد</span> <span class="mono small muted">' + v.lat.toFixed(4) + ', ' + v.lng.toFixed(4) + '</span>'
                                : '<span class="tag bad">غير محدد</span>') + '</td>' +
        '<td class="num">' + (v.lat != null ? (v.radius || 200) + ' م' : '—') + '</td>' +
        '<td class="num nowrap">' + (v.defaultFee ? esc(fmoney(v.defaultFee)) : '—') + '</td>' +
        '<td class="small">' + esc(v.contact || '—') + (v.phone ? '<div class="mono muted">' + telLink(v.phone) + '</div>' : '') + '</td>' +
        '<td class="num">' + jobs + '</td>' +
        '<td class="acts no-print">' +
          '<button class="btn sm ' + (v.lat == null ? 'acc' : '') + '" data-vloc="' + v._id + '">📍 ' + (v.lat == null ? 'حدد' : 'عدّل') + '</button> ' +
          '<button class="btn sm" data-venue="' + v._id + '" title="تعديل البيانات">✎</button> ' +
          '<button class="btn sm danger" data-vdel="' + v._id + '" title="حذف النادي">🗑</button>' +
        '</td>' +
      '</tr>';
    });
    h += '</tbody></table></div></div>';

    host.innerHTML = h;

    var mp = new MiniMap(host.querySelector('#venuesMap'), {});
    var st = S.settings();
    var mk = [], ci = [];
    venues.forEach(function (v) {
      if (v.lat == null) return;
      mk.push({ lat: v.lat, lng: v.lng, color: '#c1121f', kind: 'venue', label: v.name });
      ci.push({ lat: v.lat, lng: v.lng, radius: v.radius || 200, color: '#c1121f' });
    });
    if (st.garage && st.garage.lat != null) {
      mk.push({ lat: st.garage.lat, lng: st.garage.lng, color: '#7b61ff', kind: 'garage', label: st.garage.name || 'الجراج' });
      ci.push({ lat: st.garage.lat, lng: st.garage.lng, radius: st.garage.radius || 200, color: '#7b61ff' });
    }
    mp.setMarkers(mk); mp.setCircles(ci);
    if (mk.length) mp.fit();

    host.querySelector('#addVenue').onclick = function () { editVenue(null); };
    host.querySelectorAll('[data-venue]').forEach(function (b) { b.onclick = function () { editVenue(b.dataset.venue); }; });
    host.querySelectorAll('[data-vdel]').forEach(function (b) {
      b.onclick = function () { deleteVenue(b.dataset.vdel); };
    });

    /* --- الترتيب اليدوي --- */
    host.querySelectorAll('[data-up]').forEach(function (b) { b.onclick = function () { moveVenue(b.dataset.up, -1); }; });
    host.querySelectorAll('[data-down]').forEach(function (b) { b.onclick = function () { moveVenue(b.dataset.down, 1); }; });
    host.querySelectorAll('[data-top]').forEach(function (b) { b.onclick = function () { moveVenue(b.dataset.top, 'top'); }; });

    host.querySelector('#sortAZ').onclick = function () {
      UI.confirm('ترتيب الأندية أبجدياً؟', { detail: 'ده هيلغي الترتيب اليدوي اللي عملته.' })
        .then(function (ok) {
          if (!ok) return;
          var list = S.all('venues').sort(byName);
          list.forEach(function (v, i) { v.order = i; });
          S.putBatch('venues', list);
          AMB.toast('تم الترتيب أبجدياً', 'ok');
        });
    };

    /* السحب والإفلات */
    var dragId = null;
    host.querySelectorAll('#venuesTbl tbody tr').forEach(function (tr) {
      tr.addEventListener('dragstart', function (e) {
        dragId = tr.dataset.row;
        tr.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', dragId); } catch (err) { }
      });
      tr.addEventListener('dragend', function () {
        tr.classList.remove('dragging');
        host.querySelectorAll('#venuesTbl tbody tr').forEach(function (r) { r.classList.remove('over'); });
        dragId = null;
      });
      tr.addEventListener('dragover', function (e) {
        if (!dragId || dragId === tr.dataset.row) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        tr.classList.add('over');
      });
      tr.addEventListener('dragleave', function () { tr.classList.remove('over'); });
      tr.addEventListener('drop', function (e) {
        e.preventDefault();
        tr.classList.remove('over');
        var src = dragId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
        if (src) dropVenue(src, tr.dataset.row);
      });
    });
    host.querySelectorAll('[data-vloc]').forEach(function (b) {
      b.onclick = function () {
        var v = S.byId('venues', b.dataset.vloc);
        UI.pickLocation({
          title: 'موقع ' + v.name, label: v.name, lat: v.lat, lng: v.lng, radius: v.radius || 200,
          others: S.all('venues').filter(function (x) { return x._id !== v._id && x.lat != null; })
        }).then(function (r) {
          if (!r) return;
          v.lat = r.lat; v.lng = r.lng; v.radius = r.radius;
          S.put('venues', v); AMB.toast('تم حفظ موقع ' + v.name, 'ok');
        });
      };
    });
  }

  /* حذف نادي — بنحذّر لو عليه مهام، وبنمنع الحذف لو لسه فيه مهام جاية */
  function deleteVenue(id) {
    var v = S.byId('venues', id);
    if (!v || v._del) return;

    var jobs = S.all('assignments').filter(function (a) { return a.venueId === id; });
    var t = AMB.today();
    var upcoming = jobs.filter(function (a) { return a.date >= t && a.status !== 'ملغاة'; });

    if (upcoming.length) {
      UI.modal({
        title: 'مش هينفع تحذف « ' + v.name + ' » دلوقتي', size: 'narrow',
        body: '<div class="note bad">النادي ده عليه <strong>' + upcoming.length + ' مهمة جاية</strong> لسه ما اتنفذتش:</div>' +
          '<ul class="list" style="border:1px solid var(--line);border-radius:9px">' +
          upcoming.slice(0, 6).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); })
            .map(function (a) {
              return '<li><div style="flex:1"><div class="ttl">' + esc(AMB.fmtDayShort(a.date)) + ' — ' + esc(AMB.fmtTime(a.time)) + '</div>' +
                     '<div class="sub">' + esc(M.vehicleName(a.vehicleId)) + '</div></div>' + statusTag(a.status) + '</li>';
            }).join('') +
          (upcoming.length > 6 ? '<li class="muted small">و ' + (upcoming.length - 6) + ' مهمة أخرى</li>' : '') +
          '</ul>' +
          '<p class="small muted">امسح المهام دي أو الغيها الأول من شاشة «جدول المباريات»، وبعدين احذف النادي.</p>',
        buttons: [
          { text: 'روح للجدول', cls: 'pri', onClick: function () { go('schedule'); } },
          { spacer: true }, { text: 'إغلاق' }
        ]
      });
      return;
    }

    var detail = jobs.length
      ? 'النادي ده عليه ' + jobs.length + ' مهمة قديمة في السجل. المهام مش هتتمسح، بس هتظهر من غير اسم ملعب — ' +
        'وده هيأثر على تقارير الشهور اللي فاتت.'
      : 'مفيش أي مهام مرتبطة بيه، فالحذف نضيف.';

    UI.confirm('حذف نادي « ' + v.name + ' » نهائياً؟', {
      title: 'تأكيد الحذف', danger: true, yes: 'احذف النادي', detail: detail
    }).then(function (ok) {
      if (!ok) return;
      S.remove('venues', id);
      AMB.toast('تم حذف « ' + v.name + ' »', 'ok');
    });
  }

  function editVenue(id) {
    var rec = id ? Object.assign({}, S.byId('venues', id)) :
      { name: '', address: '', lat: null, lng: null, radius: 200, contact: '', phone: '', defaultFee: '', notes: '' };
    var ids = {};
    function F(o) { ids[o.key] = { id: AMB.uid('f'), type: o.type }; o.id = ids[o.key].id; return UI.field(o); }
    var feeSpec = { key: 'defaultFee', label: 'مبلغ المباراة الافتراضي (ج)', type: 'number', value: rec.defaultFee, min: 0,
                    hint: 'هيتحط تلقائياً في المهام الجديدة' };

    var body =
      F({ key: 'name', label: 'اسم الملعب / النادي', value: rec.name, req: true }) +
      F({ key: 'address', label: 'العنوان', value: rec.address, placeholder: 'مصر الجديدة — شارع...' }) +
      '<div class="row">' +
        F({ key: 'contact', label: 'مسؤول التواصل', value: rec.contact }) +
        F({ key: 'phone', label: 'موبايله', type: 'tel', value: rec.phone }) +
        moneyField(F, feeSpec) +
      '</div>' +
      F({ key: 'notes', label: 'ملاحظات', type: 'textarea', value: rec.notes, rows: 2,
          placeholder: 'بوابة الدخول، مكان وقوف الإسعاف، إلخ' }) +
      '<div class="field"><label>الموقع على الخريطة</label>' +
        '<div id="_locbox" class="small" style="padding:10px 12px;background:var(--panel2);border:1px solid var(--line);border-radius:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"></div>' +
      '</div>';

    var loc = { lat: rec.lat, lng: rec.lng, radius: rec.radius || 200 };

    var btns = [{ text: id ? 'حفظ' : 'إضافة', cls: 'pri', keepOpen: true, onClick: function (api) {
      var d = UI.readForm(api.body, ids);
      if (!d.name) { AMB.toast('الاسم مطلوب', 'error'); return false; }
      /* مقفول = الخانة مش في النموذج، فالمبلغ المحفوظ بيفضل زي ما هو */
      d.defaultFee = Number(ids.defaultFee ? d.defaultFee : rec.defaultFee) || 0;
      Object.assign(rec, d, { lat: loc.lat, lng: loc.lng, radius: loc.radius });
      S.put('venues', rec); api.close(); AMB.toast('تم الحفظ', 'ok'); return true;
    } }];
    if (id) btns.push({ text: '🗑 حذف النادي', cls: 'danger', onClick: function () {
      setTimeout(function () { deleteVenue(id); }, 120);
    } });
    btns.push({ spacer: true }, { text: 'إغلاق' });

    var m = UI.modal({ title: id ? 'تعديل ملعب' : 'ملعب جديد', body: body, buttons: btns });
    bindMoneyFields(m.body, F, { defaultFee: feeSpec });

    function drawLoc() {
      var box = m.body.querySelector('#_locbox');
      box.innerHTML = loc.lat != null
        ? '<span class="tag ok dot">محدد</span><span class="mono">' + loc.lat.toFixed(6) + ', ' + loc.lng.toFixed(6) + '</span>' +
          '<span class="muted">نطاق ' + loc.radius + ' م</span><span style="flex:1"></span>' +
          '<button class="btn sm" id="_pick">تعديل الموقع</button>'
        : '<span class="tag bad">غير محدد</span><span class="muted">من غير موقع، تسجيل الحضور مش هيشتغل</span>' +
          '<span style="flex:1"></span><button class="btn sm acc" id="_pick">حدد الموقع</button>';
      box.querySelector('#_pick').onclick = function () {
        UI.pickLocation({
          title: 'موقع الملعب', lat: loc.lat, lng: loc.lng, radius: loc.radius,
          label: m.body.querySelector('#' + ids.name.id).value || 'الملعب',
          others: S.all('venues').filter(function (x) { return x._id !== id && x.lat != null; })
        }).then(function (r) { if (r) { loc = r; drawLoc(); } });
      };
    }
    drawLoc();
  }

  /* ============================================================
     10) التقارير
     ============================================================ */

  var repFrom = null, repTo = null;


  /* ============================================================
     الحسابات الشاملة — للمالك بس
     الربح يا إما على المحصّل فعلاً، يا إما شامل اللي لسه ما اتحصّلش.
     المصروفات (مكافآت، مصاريف مباريات، بنزين، صيانة، مصروفات) في الحالتين نفس الأرقام.
     ============================================================ */
  var acctFrom = null, acctTo = null, acctBasis = 'paid';

  function isOwnerUser() {
    var me = AMB.Login && AMB.Login.current && AMB.Login.current();
    return !!(me && me.owner);
  }

  function acctData(from, to, basis) {
    var D = {
      from: from, to: to, basis: basis,
      matches: [], expenses: [],
      revenue: 0, feeAll: 0, collected: 0, uncollected: 0, nUncollected: 0,
      otherIn: 0, crew: 0, extra: 0, fuel: 0, maint: 0, otherOut: 0, withdrawn: 0,
      byVenue: {}, bySport: {}, byVehicle: {}, byStaff: {}, byMonth: {}, byCat: {}
    };
    function grp(map, k, name) { if (!map[k]) map[k] = { name: name, n: 0, rev: 0, cost: 0, unpaid: 0 }; return map[k]; }
    function mon(iso) { var k = iso.slice(0, 7); if (!D.byMonth[k]) D.byMonth[k] = { k: k, n: 0, rev: 0, cost: 0, opex: 0 }; return D.byMonth[k]; }
    function cat(name, amt) { D.byCat[name] = (D.byCat[name] || 0) + amt; }

    M.assignmentsBetween(from, to).forEach(function (a) {
      if (a.status === 'ملغاة') return;
      var fee = Number(a.fee) || 0;
      var paid = a.payStatus === 'محصّل';
      var got = paid ? M.paidOf(a) : 0;
      var rev = basis === 'paid' ? got : (paid ? got : fee);
      var c = M.jobCost(a);
      D.revenue += rev; D.feeAll += fee; D.collected += got;
      if (!paid && fee > 0) { D.uncollected += fee; D.nUncollected++; }
      D.crew += c.crew; D.extra += c.extra;
      var sd = sportDef(a.sport);
      var row = {
        date: a.date, time: a.time || '', venue: M.venueName(a.venueId), sport: sd ? sd.label : '', sportIc: sd ? sd.icon : '',
        vehicle: a.vehicleId ? M.vehicleName(a.vehicleId) : '',
        crewNames: (a.crew || []).map(function (s) { return M.staffName(s); }).join('، '),
        fee: fee, got: got, pay: a.payStatus || 'لم يُحصّل', rev: rev, crew: c.crew, extra: c.extra,
        net: rev - c.crew - c.extra, id: a._id
      };
      D.matches.push(row);
      [[D.byVenue, a.venueId || '_', row.venue], [D.bySport, a.sport || '_', row.sport || 'غير محدد'],
       [D.byVehicle, a.vehicleId || '_', row.vehicle || 'من غير عربية']].forEach(function (g) {
        var x = grp(g[0], g[1], g[2]);
        x.n++; x.rev += rev; x.cost += c.total; if (!paid) x.unpaid += fee;
      });
      (a.crew || []).forEach(function (sid) {
        var s = D.byStaff[sid] || (D.byStaff[sid] = { name: M.staffName(sid), n: 0, pay: 0 });
        s.n++; s.pay += M.payOf(a, sid);
      });
      var m = mon(a.date); m.n++; m.rev += rev; m.cost += c.total;
      if (c.crew) cat('مكافآت الطاقم', c.crew);
      if (c.extra) cat('مصاريف المباريات', c.extra);
    });

    S.all('fuel').forEach(function (f) {
      var v = Number(f.total) || 0;
      if (!v || !f.date || f.date < from || f.date > to) return;
      D.fuel += v; cat('بنزين', v); mon(f.date).opex += v;
      if (f.vehicleId) grp(D.byVehicle, f.vehicleId, M.vehicleName(f.vehicleId)).cost += v;
      D.expenses.push({ date: f.date, kind: 'بنزين', what: M.vehicleName(f.vehicleId) + (f.station ? ' — ' + f.station : ''), amount: v });
    });
    S.all('maintenance').forEach(function (r) {
      var v = Number(r.cost) || 0;
      if (!v || !r.date || r.date < from || r.date > to) return;
      D.maint += v; cat('صيانة', v); mon(r.date).opex += v;
      if (r.vehicleId) grp(D.byVehicle, r.vehicleId, M.vehicleName(r.vehicleId)).cost += v;
      D.expenses.push({ date: r.date, kind: 'صيانة', what: M.vehicleName(r.vehicleId) + (r.type ? ' — ' + r.type : ''), amount: v });
    });
    S.all('cash').forEach(function (c) {
      var v = Number(c.amount) || 0;
      if (!v || !c.date || c.date < from || c.date > to) return;
      if (c.type === 'income') { D.otherIn += v; mon(c.date).rev += v; return; }
      if (c.type === 'withdraw') { D.withdrawn += v; return; }
      if (c.type !== 'expense') return;   /* إيداع وتسوية وافتتاحي وتصفية مش مصروفات */
      var k = c.category || 'مصروفات تانية';
      D.otherOut += v; cat(k, v); mon(c.date).opex += v;
      D.expenses.push({ date: c.date, kind: c.daily ? 'مصروف يومي' : 'مصروف', what: k + (c.note ? ' (' + c.note + ')' : ''), amount: v });
    });
    D.expenses.sort(function (a, b) { return a.date.localeCompare(b.date); });

    D.costs = D.crew + D.extra + D.fuel + D.maint + D.otherOut;
    D.net = D.revenue + D.otherIn - D.costs;
    D.netPaid = D.collected + D.otherIn - D.costs;
    D.netAll = (D.collected + D.uncollected) + D.otherIn - D.costs;
    D.balance = M.cashBalance(to);
    return D;
  }

  /* تفاصيل صافي الربح: كل مباراة بإيرادها ومكافآتها، وكل مصروف بتاريخه — والمجموع
     بيطلع نفس رقم «للمقارنة» بالظبط. basis: 'paid' بالمحصّل بس، 'all' لو كله اتحصّل */
  function profitDetail(from, to, basis) {
    var D = acctData(from, to, basis === 'paid' ? 'paid' : 'all');
    var isPaid = basis === 'paid';
    var net = isPaid ? D.netPaid : D.netAll;
    var mny = function (n) { return money(Math.round(n)); };
    var dash = '<span class="muted">—</span>';
    var inc = S.all('cash').filter(function (c) {
      return c.type === 'income' && c.date && c.date >= from && c.date <= to && Number(c.amount) > 0;
    }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    var rows = D.matches.slice().sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    var counted = function (r) { return isPaid || r.pay === 'محصّل' ? r.got : r.fee; };
    var revM = rows.reduce(function (a, r) { return a + counted(r); }, 0);
    var revT = revM + D.otherIn;
    var crewT = D.crew + D.extra;
    var title = isPaid ? 'صافي الربح بالمحصّل' : 'صافي الربح لو كله اتحصّل';

    function build() {
      var h = '<div class="print-head"><h2>' + esc(S.settings().company) + ' — ' + title + '</h2>' +
        '<p>من ' + esc(AMB.fmtDay(from)) + ' إلى ' + esc(AMB.fmtDay(to)) + '</p></div>';
      h += '<div class="note" style="margin-bottom:12px">' + (isPaid
        ? 'الإيراد هنا = <strong>الفلوس اللي اتحصّلت فعلاً</strong> من مباريات الفترة. المباريات اللي لسه ما اتحصّلتش مكتوب قدامها «مش داخلة».'
        : 'الإيراد هنا = <strong>مبلغ كل مباريات الفترة</strong> كأنها كلها اتحصّلت. اللي لسه ما اتحصّلش معلّم بـ ⏳.') + '</div>';
      /* الملخص */
      h += '<div class="stmt" style="margin-bottom:14px">' +
        '<div class="stmt-sec">➕ الإيراد</div>' +
        kvLine('المباريات (' + rows.length + ')', revM, '+') +
        (D.otherIn ? kvLine('إيرادات تانية (' + inc.length + ')', D.otherIn, '+') : '') +
        '<div class="kv sub"><span class="k">إجمالي الإيراد</span><span class="v" style="color:var(--ok)">' + esc(mny(revT)) + '</span></div>' +
        '<div class="stmt-sec">➖ المصروفات</div>' +
        kvLine('مكافآت الطاقم', D.crew, '−') +
        (D.extra ? kvLine('مصاريف المباريات', D.extra, '−') : '') +
        (D.fuel ? kvLine('بنزين', D.fuel, '−') : '') +
        (D.maint ? kvLine('صيانة', D.maint, '−') : '') +
        (D.otherOut ? kvLine('مصروفات تانية', D.otherOut, '−') : '') +
        '<div class="kv sub"><span class="k">إجمالي المصروفات</span><span class="v" style="color:var(--bad)">' + esc(mny(D.costs)) + '</span></div>' +
        '<div class="kv total"><span class="k">✅ ' + title + '</span><span class="v" style="color:' + (net >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + esc(mny(net)) + '</span></div>' +
        '</div>';
      /* المباريات */
      h += '<h4 style="margin:6px 0">⚽ المباريات (' + rows.length + ')</h4><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>اليوم</th><th>الملعب</th><th>اللعبة</th><th>المبلغ</th><th>الحالة</th><th>داخل الإيراد</th><th>مكافآت</th><th>مصاريف</th><th>صافيها</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var c = counted(r), unpaid = r.pay !== 'محصّل';
          var nn = c - r.crew - r.extra;
          return '<tr data-pj="' + r.id + '" style="cursor:pointer"><td class="nowrap">' + esc(AMB.fmtDayShort(r.date)) + '</td>' +
            '<td>' + esc(r.venue) + '</td><td class="small">' + esc(r.sport || '—') + '</td>' +
            '<td class="num nowrap">' + esc(mny(r.fee)) + '</td>' +
            '<td class="small nowrap">' + (unpaid ? '⏳ ' : '✓ ') + esc(r.pay) + '</td>' +
            '<td class="num nowrap">' + (c ? '<strong>' + esc(mny(c)) + '</strong>' : '<span class="muted small">مش داخلة</span>') + '</td>' +
            '<td class="num nowrap">' + (r.crew ? '− ' + esc(mny(r.crew)) : dash) + '</td>' +
            '<td class="num nowrap">' + (r.extra ? '− ' + esc(mny(r.extra)) : dash) + '</td>' +
            '<td class="num nowrap" style="color:' + (nn >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + esc(mny(nn)) + '</td></tr>';
        }).join('') +
        '</tbody><tfoot><tr><td colspan="5"><strong>الإجمالي</strong></td><td class="num nowrap"><strong>' + esc(mny(revM)) + '</strong></td>' +
        '<td class="num nowrap"><strong>− ' + esc(mny(D.crew)) + '</strong></td><td class="num nowrap"><strong>' + (D.extra ? '− ' + esc(mny(D.extra)) : '—') + '</strong></td>' +
        '<td class="num nowrap"><strong>' + esc(mny(revM - crewT)) + '</strong></td></tr></tfoot></table></div>';
      /* الإيرادات التانية */
      if (inc.length) {
        h += '<h4 style="margin:14px 0 6px">➕ إيرادات تانية</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>اليوم</th><th>البند</th><th>المبلغ</th></tr></thead><tbody>' +
          inc.map(function (c) {
            return '<tr><td class="nowrap">' + esc(AMB.fmtDayShort(c.date)) + '</td><td>' + esc((c.category || 'إيراد') + (c.note ? ' — ' + c.note : '')) + '</td>' +
              '<td class="num nowrap">+ ' + esc(mny(c.amount)) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }
      /* المصروفات التشغيلية */
      var opex = D.fuel + D.maint + D.otherOut;
      h += '<h4 style="margin:14px 0 6px">➖ بنزين وصيانة ومصروفات (' + D.expenses.length + ')</h4>';
      h += !D.expenses.length ? '<div class="small muted">مفيش مصروفات تانية في الفترة.</div>' :
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>اليوم</th><th>النوع</th><th>البيان</th><th>المبلغ</th></tr></thead><tbody>' +
        D.expenses.map(function (e) {
          return '<tr><td class="nowrap">' + esc(AMB.fmtDayShort(e.date)) + '</td><td class="nowrap">' + esc(e.kind) + '</td>' +
            '<td>' + esc(e.what || '') + '</td><td class="num nowrap">− ' + esc(mny(e.amount)) + '</td></tr>';
        }).join('') +
        '</tbody><tfoot><tr><td colspan="3"><strong>الإجمالي</strong></td><td class="num nowrap"><strong>− ' + esc(mny(opex)) + '</strong></td></tr></tfoot></table></div>';
      h += '<div class="kv total" style="margin-top:14px"><span class="k">' + esc(mny(revT)) + ' − ' + esc(mny(D.costs)) + ' =</span>' +
        '<span class="v" style="color:' + (net >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + esc(mny(net)) + '</span></div>';
      return h;
    }

    var m = UI.modal({ title: '🔍 ' + title, size: 'wide', body: build(),
      buttons: [
        { text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () { window.print(); return false; } },
        { text: '⤓ Excel', keepOpen: true, onClick: function () {
            var out = [[title], ['من', from, 'إلى', to], [],
              ['اليوم', 'الملعب', 'اللعبة', 'المبلغ', 'الحالة', 'داخل الإيراد', 'مكافآت', 'مصاريف', 'صافيها']];
            rows.forEach(function (r) {
              var c = counted(r);
              out.push([r.date, r.venue, r.sport, r.fee, r.pay, c, r.crew, r.extra, c - r.crew - r.extra]);
            });
            out.push([], ['إيرادات تانية']);
            inc.forEach(function (c) { out.push([c.date, (c.category || 'إيراد') + (c.note ? ' — ' + c.note : ''), Number(c.amount) || 0]); });
            out.push([], ['المصروفات', 'النوع', 'البيان', 'المبلغ']);
            D.expenses.forEach(function (e) { out.push([e.date, e.kind, e.what || '', e.amount]); });
            out.push([], ['إجمالي الإيراد', revT], ['إجمالي المصروفات', D.costs], [title, net]);
            UI.downloadCSV((isPaid ? 'صافي-الربح-بالمحصل_' : 'صافي-الربح-الكلي_') + from + '_' + to + '.csv', out);
            AMB.toast('تم التصدير', 'ok');
            return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ] });
    m.body.querySelectorAll('[data-pj]').forEach(function (tr) {
      tr.onclick = function () { m.close(); setTimeout(function () { editAssignment(tr.dataset.pj); }, 140); };
    });
  }

  /* كشف حساب الخزنة: كل حركة دخلت أو خرجت من يوم الرصيد الافتتاحي (أو من أول الفترة)
     لحد اليوم المطلوب، بالرصيد بعد كل حركة — آخر رقم هو رصيد الخزنة بالظبط */
  function cashLedger(from, to) {
    var op = M.cashOpening();
    var mny = function (n) { return money(Math.round(n)); };
    var SRC = { match: 'تحصيل مباريات', income: 'إيرادات تانية', crew: 'مكافآت الطاقم', extra: 'مصاريف المباريات',
                fuel: 'بنزين', maint: 'صيانة', expense: 'مصروفات', withdraw: 'سحب المالك', deposit: 'إيداع', adjust: 'تسوية جرد' };
    var mode = 'all';   /* all = من بداية الخزنة، period = فترة الحسابات بس */

    function calc() {
      var start, startLbl, f;
      if (mode === 'period' && (!op || from > op.date)) {
        f = from;
        start = M.cashBalance(AMB.toISODay(new Date(AMB.parseDay(from).getTime() - 86400000))) || 0;
        startLbl = 'رصيد آخر يوم قبل ' + AMB.fmtDayShort(from);
      } else {
        f = op ? op.date : '0000-00-00';
        start = op ? Number(op.amount) || 0 : 0;
        startLbl = op ? 'الرصيد الافتتاحي يوم ' + AMB.fmtDayShort(op.date) : 'من غير رصيد افتتاحي — من أول السيستم';
      }
      var bal = start, tin = 0, tout = 0, by = {};
      var moves = M.cashMoves(f, to).map(function (mv) {
        var signed = mv.dir === 'in' ? mv.amount : -mv.amount;
        bal += signed;
        if (mv.dir === 'in') tin += mv.amount; else tout += mv.amount;
        var k = SRC[mv.src] ? mv.src : 'expense';
        if (!by[k]) by[k] = { in: 0, out: 0, n: 0 };
        by[k][mv.dir === 'in' ? 'in' : 'out'] += mv.amount; by[k].n++;
        return { mv: mv, bal: bal };
      });
      return { start: start, startLbl: startLbl, moves: moves, end: bal, tin: tin, tout: tout, by: by };
    }

    var m = UI.modal({ title: '🏦 كشف حساب الخزنة', size: 'wide', body: '',
      buttons: [
        { text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () { window.print(); return false; } },
        { text: '⤓ Excel', keepOpen: true, onClick: function () {
            var C = calc();
            var out = [['كشف حساب الخزنة'], ['حتى', to], [], ['', C.startLbl, '', '', C.start],
              ['اليوم', 'البيان', 'داخل', 'خارج', 'الرصيد بعدها']];
            C.moves.forEach(function (x) {
              out.push([x.mv.date, x.mv.label, x.mv.dir === 'in' ? x.mv.amount : '', x.mv.dir === 'in' ? '' : x.mv.amount, x.bal]);
            });
            out.push([], ['الإجمالي', '', C.tin, C.tout, C.end]);
            UI.downloadCSV('كشف-الخزنة_' + to + '.csv', out);
            AMB.toast('تم التصدير', 'ok');
            return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ] });

    function draw() {
      var C = calc();
      var h = '<div class="print-head"><h2>' + esc(S.settings().company) + ' — كشف حساب الخزنة</h2>' +
        '<p>حتى ' + esc(AMB.fmtDay(to)) + '</p></div>' +
        '<div class="filters no-print">' +
          '<button class="btn sm' + (mode === 'all' ? ' pri' : '') + '" data-lm="all">من بداية الخزنة</button>' +
          '<button class="btn sm' + (mode === 'period' ? ' pri' : '') + '" data-lm="period">من ' + esc(AMB.fmtDayShort(from)) + ' بس</button>' +
        '</div>';
      /* الملخص حسب النوع */
      h += '<div class="stmt" style="margin-bottom:14px">' + kvLine(C.startLbl, C.start);
      var order = ['match', 'income', 'deposit', 'crew', 'extra', 'fuel', 'maint', 'expense', 'withdraw', 'adjust'];
      order.forEach(function (k) {
        var b = C.by[k]; if (!b) return;
        if (b.in) h += kvLine(SRC[k] + ' (' + b.n + ')', b.in, '+', 'var(--ok)');
        if (b.out) h += kvLine(SRC[k] + ' (' + b.n + ')', b.out, '−', 'var(--bad)');
      });
      h += '<div class="kv total"><span class="k">🏦 رصيد الخزنة يوم ' + esc(AMB.fmtDayShort(to)) + '</span>' +
        '<span class="v" style="color:' + (C.end >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + esc(mny(C.end)) + '</span></div></div>';
      /* كل حركة */
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>اليوم</th><th>البيان</th><th>داخل</th><th>خارج</th><th>الرصيد بعدها</th></tr></thead><tbody>' +
        '<tr><td colspan="4"><strong>' + esc(C.startLbl) + '</strong></td><td class="num nowrap"><strong>' + esc(mny(C.start)) + '</strong></td></tr>';
      var lastDay = '';
      C.moves.forEach(function (x) {
        var mv = x.mv, newDay = mv.date !== lastDay; lastDay = mv.date;
        h += '<tr' + (newDay ? ' style="border-top:2px solid var(--line)"' : '') + '>' +
          '<td class="nowrap">' + (newDay ? esc(AMB.fmtDayShort(mv.date)) : '') + '</td>' +
          '<td>' + esc(mv.label) + '</td>' +
          '<td class="num nowrap" style="color:var(--ok)">' + (mv.dir === 'in' ? '+ ' + esc(mny(mv.amount)) : '') + '</td>' +
          '<td class="num nowrap" style="color:var(--bad)">' + (mv.dir === 'in' ? '' : '− ' + esc(mny(mv.amount))) + '</td>' +
          '<td class="num nowrap">' + esc(mny(x.bal)) + '</td></tr>';
      });
      h += '</tbody><tfoot><tr><td colspan="2"><strong>الإجمالي (' + C.moves.length + ' حركة)</strong></td>' +
        '<td class="num nowrap" style="color:var(--ok)"><strong>+ ' + esc(mny(C.tin)) + '</strong></td>' +
        '<td class="num nowrap" style="color:var(--bad)"><strong>− ' + esc(mny(C.tout)) + '</strong></td>' +
        '<td class="num nowrap"><strong>' + esc(mny(C.end)) + '</strong></td></tr></tfoot></table></div>' +
        '<div class="hint no-print" style="margin-top:8px">كل بند بيتحسب يوم ما الفلوس دخلت أو خرجت فعلاً: المباراة يوم تحصيلها، ' +
        'ومكافآت الطاقم يوم المباراة. المباريات اللي لسه ما اتحصّلتش مش هنا.</div>';
      m.setBody(h);
      m.body.querySelectorAll('[data-lm]').forEach(function (b) { b.onclick = function () { mode = b.dataset.lm; draw(); }; });
    }
    draw();
  }

  function sortedVals(map, key) {
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return (b[key] || 0) - (a[key] || 0); });
  }

  function viewAcct(host) {
    if (!isOwnerUser()) {
      host.innerHTML = '<div class="note bad">الشاشة دي لصاحب الحساب الرئيسي (المالك) بس.</div>';
      return;
    }
    var t = AMB.today();
    var from = acctFrom || t.slice(0, 8) + '01', to = acctTo || t;
    var D = acctData(from, to, acctBasis);
    var basisTxt = acctBasis === 'paid' ? 'الربح على المحصّل فعلاً' : 'الربح شامل اللي لسه ما اتحصّلش';
    function mny(n) { return money(Math.round(n)); }
    function col(n) { return n >= 0 ? 'var(--ok)' : 'var(--bad)'; }

    var op = M.cashOpening();
    var h = '<div class="filters no-print acct-f">' +
      '<label>من</label><input type="date" id="acF" value="' + from + '">' +
      '<label>إلى</label><input type="date" id="acT" value="' + to + '">' +
      '<button class="btn sm" data-q="m">الشهر ده</button>' +
      '<button class="btn sm" data-q="pm">الشهر اللي فات</button>' +
      '<button class="btn sm" data-q="y">السنة</button>' +
      (op ? '<button class="btn sm" data-q="op">من بداية الخزنة</button>' : '') +
      '</div>' +
      '<div class="filters no-print acct-f">' +
      '<div class="seg" id="acBasis">' +
        '<button class="btn sm' + (acctBasis === 'paid' ? ' pri' : '') + '" data-b="paid">💵 الربح بالمحصّل</button>' +
        '<button class="btn sm' + (acctBasis === 'all' ? ' pri' : '') + '" data-b="all">📋 شامل غير المحصّل</button>' +
      '</div><span class="spacer"></span>' +
      '<button class="btn sm pri" id="acDaily">📅 كشف يومي (ملف واحد)</button>' +
      '<button class="btn sm ok" id="acXls">⤓ Excel</button>' +
      '<button class="btn sm acc" id="acPdf">🖨 PDF / طباعة</button></div>';

    h += '<div class="print-head"><h2>' + esc((S.settings().companyName || 'إسعاف المعهد الأوليمبي')) + ' — الحسابات الشاملة</h2>' +
      '<p>من ' + esc(AMB.fmtDay(from)) + ' إلى ' + esc(AMB.fmtDay(to)) + ' · ' + esc(basisTxt) + '</p></div>';

    h += '<div class="note info no-print" style="margin-bottom:12px">' + esc(basisTxt) +
      (acctBasis === 'paid'
        ? ' — المباريات اللي لسه ما اتحصّلتش (' + esc(mny(D.uncollected)) + ') مش داخلة في الإيراد.'
        : ' — الإيراد فيه ' + esc(mny(D.uncollected)) + ' لسه ما اتحصّلوش.') + '</div>';

    h += '<div class="grid g4" style="margin-bottom:16px">' +
      stat('إيراد المباريات', mny(D.revenue), D.matches.length + ' مباراة' + (acctBasis === 'all' ? ' · منها محصّل ' + mny(D.collected) : ''), '#17864a') +
      stat('إجمالي المصروفات', mny(D.costs), 'مكافآت ' + mny(D.crew) + ' · تشغيل ' + mny(D.fuel + D.maint + D.otherOut + D.extra), '#a86300') +
      stat('صافي الربح', mny(D.net), D.revenue ? Math.round(D.net / (D.revenue + D.otherIn || 1) * 100) + '% من الإيراد' : '', D.net >= 0 ? '#17864a' : '#c1121f') +
      stat('لم يُحصّل', mny(D.uncollected), D.nUncollected + ' مباراة', D.uncollected ? '#c1121f' : '#17864a') +
      '</div>';

    /* بنود الحساب */
    var lines = [
      ['إيراد المباريات' + (acctBasis === 'paid' ? ' (المحصّل)' : ' (شامل غير المحصّل)'), D.revenue, 'in'],
      ['إيرادات تانية', D.otherIn, 'in'],
      ['مكافآت الطاقم', D.crew, 'out'],
      ['مصاريف المباريات', D.extra, 'out'],
      ['بنزين', D.fuel, 'out'],
      ['صيانة', D.maint, 'out'],
      ['مصروفات تانية ويومية', D.otherOut, 'out']
    ];
    h += '<div class="grid g2" style="margin-bottom:16px"><div class="card"><div class="card-h"><h3>🧮 الحساب</h3></div>' +
      '<div class="tbl-wrap"><table class="tbl"><tbody>' + lines.map(function (l) {
        return '<tr><td>' + esc(l[0]) + '</td><td class="num nowrap" style="color:' + (l[2] === 'in' ? 'var(--ok)' : 'var(--bad)') + '">' +
          (l[2] === 'in' ? '+ ' : '− ') + esc(mny(l[1])) + '</td></tr>';
      }).join('') +
      '</tbody><tfoot><tr><td><strong>صافي الربح</strong></td><td class="num nowrap" style="color:' + col(D.net) + '"><strong>' + esc(mny(D.net)) + '</strong></td></tr></tfoot></table></div></div>' +
      '<div class="card"><div class="card-h"><h3>📌 للمقارنة</h3></div><div class="tbl-wrap"><table class="tbl"><tbody>' +
        '<tr id="acNetP" style="cursor:pointer" title="اضغط تشوف الحسبة بالتفصيل"><td>صافي الربح بالمحصّل <span class="small" style="color:var(--accent)">🔍 التفاصيل ←</span></td>' +
          '<td class="num nowrap" style="color:' + col(D.netPaid) + '">' + esc(mny(D.netPaid)) + '</td></tr>' +
        '<tr id="acNetA" style="cursor:pointer" title="اضغط تشوف الحسبة بالتفصيل"><td>صافي الربح لو كله اتحصّل <span class="small" style="color:var(--accent)">🔍 التفاصيل ←</span></td>' +
          '<td class="num nowrap" style="color:' + col(D.netAll) + '">' + esc(mny(D.netAll)) + '</td></tr>' +
        '<tr id="acWdr" class="clickable" style="cursor:pointer" title="اضغط تشوف كل سحب بتاريخه وسببه">' +
          '<td>مسحوبات المالك في الفترة <span class="small" style="color:var(--accent)">📤 التفاصيل ←</span></td>' +
          '<td class="num nowrap">' + esc(mny(D.withdrawn)) + '</td></tr>' +
        '<tr id="acBal" style="cursor:pointer" title="اضغط تشوف كل حركة دخلت أو خرجت من الخزنة"><td>رصيد الخزنة يوم ' + esc(AMB.fmtDayShort(to)) +
          ' <span class="small" style="color:var(--accent)">🏦 التفاصيل ←</span></td><td class="num nowrap">' + (D.balance == null ? '—' : esc(mny(D.balance))) + '</td></tr>' +
      '</tbody></table></div></div></div>';

    function table(title, heads, rows, foot) {
      return '<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>' + title + '</h3></div>' +
        (!rows.length ? '<div class="card-b tight">' + UI.empty('▥', 'مفيش بيانات في الفترة دي') + '</div>' :
        '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + heads.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
        rows.join('') + '</tbody>' + (foot || '') + '</table></div>') + '</div>';
    }
    function td(v, num) { return '<td' + (num ? ' class="num nowrap"' : '') + '>' + esc(v) + '</td>'; }
    function tdN(v) { return '<td class="num nowrap" style="color:' + col(v) + '"><strong>' + esc(mny(v)) + '</strong></td>'; }

    var months = Object.keys(D.byMonth).sort().map(function (k) { return D.byMonth[k]; });
    if (months.length > 1) {
      h += table('📅 شهر بشهر', ['الشهر', 'مباريات', 'الإيراد', 'مكافآت ومصاريف مباريات', 'تشغيل', 'الصافي'], months.map(function (m) {
        var p = m.k.split('-');
        return '<tr>' + td(AMB.AR_MONTHS[+p[1] - 1] + ' ' + p[0]) + td(m.n, 1) + td(mny(m.rev), 1) + td(mny(m.cost), 1) + td(mny(m.opex), 1) + tdN(m.rev - m.cost - m.opex) + '</tr>';
      }));
    }

    h += '<div class="grid g2">';
    h += table('🏟 حسب الملعب / النادي', ['الملعب', 'مباريات', 'الإيراد', 'التكلفة', 'الصافي', 'لم يُحصّل'], sortedVals(D.byVenue, 'rev').map(function (x) {
      return '<tr>' + td(x.name) + td(x.n, 1) + td(mny(x.rev), 1) + td(mny(x.cost), 1) + tdN(x.rev - x.cost) + td(x.unpaid ? mny(x.unpaid) : '—', 1) + '</tr>';
    }));
    h += table('🏅 حسب اللعبة', ['اللعبة', 'مباريات', 'الإيراد', 'التكلفة', 'الصافي'], sortedVals(D.bySport, 'rev').map(function (x) {
      return '<tr>' + td(x.name) + td(x.n, 1) + td(mny(x.rev), 1) + td(mny(x.cost), 1) + tdN(x.rev - x.cost) + '</tr>';
    }));
    h += table('🚑 حسب العربية', ['العربية', 'مباريات', 'الإيراد', 'التكلفة (مع البنزين والصيانة)', 'الصافي'], sortedVals(D.byVehicle, 'rev').map(function (x) {
      return '<tr>' + td(x.name) + td(x.n, 1) + td(mny(x.rev), 1) + td(mny(x.cost), 1) + tdN(x.rev - x.cost) + '</tr>';
    }));
    h += table('👥 حسب الأفراد', ['الاسم', 'مباريات', 'المكافآت'], sortedVals(D.byStaff, 'pay').map(function (x) {
      return '<tr>' + td(x.name) + td(x.n, 1) + td(mny(x.pay), 1) + '</tr>';
    }));
    h += '</div>';

    h += table('⚽ المباريات (' + D.matches.length + ')', ['التاريخ', 'الملعب', 'اللعبة', 'العربية', 'المبلغ', 'التحصيل', 'المكافآت', 'مصاريف', 'الصافي'],
      D.matches.map(function (r) {
        return '<tr>' + td(AMB.fmtDayShort(r.date) + (r.time ? ' ' + r.time : '')) + td(r.venue) + td(r.sport) + td(r.vehicle) +
          td(mny(r.fee), 1) + '<td><span class="tag ' + (r.pay === 'محصّل' ? 'ok' : 'warn') + '">' + esc(r.pay) + '</span></td>' +
          td(mny(r.crew), 1) + td(r.extra ? mny(r.extra) : '—', 1) + tdN(r.net) + '</tr>';
      }),
      '<tfoot><tr><td colspan="4"><strong>الإجمالي</strong></td>' + td(mny(D.feeAll), 1) + td('محصّل ' + mny(D.collected)) +
      td(mny(D.crew), 1) + td(mny(D.extra), 1) + tdN(D.revenue - D.crew - D.extra) + '</tr></tfoot>');

    h += table('🧾 المصروفات (' + D.expenses.length + ')', ['التاريخ', 'النوع', 'البيان', 'المبلغ'],
      D.expenses.map(function (e) { return '<tr>' + td(AMB.fmtDayShort(e.date)) + td(e.kind) + td(e.what) + td(mny(e.amount), 1) + '</tr>'; }),
      '<tfoot><tr><td colspan="3"><strong>الإجمالي (من غير المكافآت)</strong></td>' + td(mny(D.fuel + D.maint + D.otherOut), 1) + '</tr></tfoot>');

    host.innerHTML = h;
    document.getElementById('viewSub').textContent = AMB.fmtDay(from) + ' ← ' + AMB.fmtDay(to);

    var wr = host.querySelector('#acWdr');
    if (wr) wr.onclick = function () { withdrawSheet(from, to); };
    var np = host.querySelector('#acNetP'); if (np) np.onclick = function () { profitDetail(from, to, 'paid'); };
    var na = host.querySelector('#acNetA'); if (na) na.onclick = function () { profitDetail(from, to, 'all'); };
    var bl = host.querySelector('#acBal'); if (bl) bl.onclick = function () { cashLedger(from, to); };

    function set(f, tt) { acctFrom = f; acctTo = tt; render(); }
    host.querySelector('#acF').onchange = function () { if (this.value) set(this.value, to > this.value ? to : this.value); };
    host.querySelector('#acT').onchange = function () { if (this.value) set(from < this.value ? from : this.value, this.value); };
    host.querySelectorAll('[data-q]').forEach(function (b) {
      b.onclick = function () {
        var q = b.dataset.q, d = new Date();
        if (q === 'm') set(t.slice(0, 8) + '01', t);
        else if (q === 'pm') {
          var a = new Date(d.getFullYear(), d.getMonth() - 1, 1), z = new Date(d.getFullYear(), d.getMonth(), 0);
          set(AMB.toISODay(a), AMB.toISODay(z));
        } else if (q === 'y') set(t.slice(0, 4) + '-01-01', t);
        else if (q === 'op' && op) set(op.date, t);
      };
    });
    host.querySelectorAll('[data-b]').forEach(function (b) {
      b.onclick = function () { acctBasis = b.dataset.b; render(); };
    });
    host.querySelector('#acPdf').onclick = function () {
      var old = document.title;
      document.title = 'الحسابات-' + from + '_' + to;
      window.print();
      setTimeout(function () { document.title = old; }, 1500);
    };
    host.querySelector('#acXls').onclick = function () { acctExcel(D); };
    host.querySelector('#acDaily').onclick = function () { acctDaily(D); };
  }

  /* كشف يومي: كل يوم في سطر — مبارياته وإيرادها، والمكافآت والمصاريف والتفويل والصيانة
     والمصروفات التانية، وصافي ربحه — وآخر المدة مجموع كل عمود. مبني على نفس بيانات
     الحسابات الشاملة (بالمحصّل أو شامل غير المحصّل)، فالإجمالي بيطابق الشاشة بالظبط. */
  function acctDaily(D) {
    var from = D.from, to = D.to, isPaid = D.basis === 'paid';
    var mny = function (n) { return money(Math.round(n)); };
    var COLS = [['n', 'مباريات'], ['rev', 'إيراد المباريات'], ['inc', 'إيرادات تانية'], ['crew', 'مكافآت الطاقم'],
                ['extra', 'مصاريف المباريات'], ['fuel', 'تفويل'], ['maint', 'صيانة'], ['other', 'مصروفات تانية'],
                ['exp', 'إجمالي المصروفات'], ['net', 'صافي الربح']];
    var days = {};
    function day(iso) {
      return days[iso] || (days[iso] = { day: iso, n: 0, rev: 0, inc: 0, crew: 0, extra: 0, fuel: 0, maint: 0, other: 0,
                                         matches: [], items: [] });
    }
    D.matches.forEach(function (r) {
      var d = day(r.date);
      d.n++; d.rev += r.rev; d.crew += r.crew; d.extra += r.extra;
      d.matches.push(r);
    });
    D.expenses.forEach(function (e) {
      var d = day(e.date);
      if (e.kind === 'بنزين') d.fuel += e.amount;
      else if (e.kind === 'صيانة') d.maint += e.amount;
      else d.other += e.amount;
      d.items.push(e);
    });
    S.all('cash').forEach(function (c) {
      var v = Number(c.amount) || 0;
      if (c.type !== 'income' || !v || !c.date || c.date < from || c.date > to) return;
      var d = day(c.date);
      d.inc += v;
      d.items.push({ date: c.date, kind: 'إيراد', what: (c.category || 'إيراد تاني') + (c.note ? ' (' + c.note + ')' : ''), amount: v, isIn: true });
    });
    var list = Object.keys(days).sort().map(function (k) {
      var d = days[k];
      d.exp = d.crew + d.extra + d.fuel + d.maint + d.other;
      d.net = d.rev + d.inc - d.exp;
      d.matches.sort(function (a, b) { return (a.time || '').localeCompare(b.time || ''); });
      return d;
    });
    var T = {};
    COLS.forEach(function (c) { T[c[0]] = list.reduce(function (a, d) { return a + d[c[0]]; }, 0); });
    var basisTxt = isPaid ? 'الإيراد بالمحصّل فعلاً' : 'الإيراد شامل اللي لسه ما اتحصّلش';
    var col = function (n) { return n >= 0 ? 'var(--ok)' : 'var(--bad)'; };
    var cell = function (k, v) {
      if (k === 'n') return '<td class="num">' + (v || '<span class="muted">—</span>') + '</td>';
      if (k === 'net') return '<td class="num nowrap" style="color:' + col(v) + '"><strong>' + esc(mny(v)) + '</strong></td>';
      return '<td class="num nowrap">' + (v ? esc(mny(v)) : '<span class="muted">—</span>') + '</td>';
    };

    var h = '<div class="print-head"><h2>' + esc(S.settings().company) + ' — الكشف اليومي</h2>' +
      '<p>من ' + esc(AMB.fmtDay(from)) + ' إلى ' + esc(AMB.fmtDay(to)) + ' · ' + basisTxt + '</p></div>' +
      '<div class="note no-print" style="margin-bottom:10px">' + basisTxt + '. دوس على أي يوم يفتحلك مبارياته ومصروفاته بالتفصيل.</div>' +
      '<div class="grid g4" style="margin-bottom:12px">' +
        stat('➕ الإيراد', fmoney(T.rev + T.inc), T.n + ' مباراة', '#1d75d8') +
        stat('➖ المصروفات', fmoney(T.exp), 'مكافآت ' + fmoney(T.crew) + ' · تفويل ' + fmoney(T.fuel) + ' · صيانة ' + fmoney(T.maint), '#c1121f') +
        stat('✅ صافي الربح', fmoney(T.net), list.length + ' يوم', T.net >= 0 ? '#17864a' : '#c1121f') +
        stat('متوسط ربح اليوم', fmoney(list.length ? Math.round(T.net / list.length) : 0), 'على أيام الشغل', '#7b61ff') +
      '</div>';
    if (!list.length) {
      h += '<div class="note">مفيش مباريات ولا مصروفات في الفترة دي.</div>';
    } else {
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>اليوم</th>' +
        COLS.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>';
      list.forEach(function (d) {
        h += '<tr data-dd="' + d.day + '" style="cursor:pointer"><td class="nowrap">' + esc(AMB.fmtDay(d.day)) +
          (d.matches.length ? '<div class="dd-sp" title="ألعاب اليوم">' + d.matches.map(function (r) { return r.sportIc || '▫'; }).join(' ') + '</div>' : '') + '</td>' +
          COLS.map(function (c) { return cell(c[0], d[c[0]]); }).join('') + '</tr>' +
          '<tr class="dd-x" data-ddx="' + d.day + '" style="display:none"><td colspan="' + (COLS.length + 1) + '" style="background:var(--panel2)">' +
          dayDetail(d) + '</td></tr>';
      });
      h += '</tbody><tfoot><tr><td><strong>الإجمالي آخر المدة</strong></td>' +
        COLS.map(function (c) { return cell(c[0], T[c[0]]).replace('<td', '<td style="font-weight:800"'); }).join('') +
        '</tr></tfoot></table></div>';
    }

    function dayDetail(d) {
      var x = '';
      if (d.matches.length) {
        x += '<div class="small" style="font-weight:700;margin:2px 0 4px">⚽ المباريات</div><ul class="small" style="margin:0 0 6px;padding-inline-start:18px">' +
          d.matches.map(function (r) {
            return '<li>' + (r.sportIc ? '<span class="sport-ic">' + r.sportIc + '</span> ' : '') + esc((r.time ? AMB.fmtTime(r.time) + ' — ' : '') + r.venue + (r.sport ? ' (' + r.sport + ')' : '')) +
              ': ' + esc(mny(r.rev)) + (r.pay !== 'محصّل' ? ' <span class="muted">⏳ ' + esc(r.pay) + (isPaid ? ' — مش داخلة' : '') + '</span>' : '') +
              ' · مكافآت ' + esc(mny(r.crew)) + (r.extra ? ' · مصاريف ' + esc(mny(r.extra)) : '') +
              (r.crewNames ? ' <span class="muted">(' + esc(r.crewNames) + ')</span>' : '') + '</li>';
          }).join('') + '</ul>';
      }
      if (d.items.length) {
        x += '<div class="small" style="font-weight:700;margin:2px 0 4px">🧾 التفويل والصيانة والمصروفات</div><ul class="small" style="margin:0;padding-inline-start:18px">' +
          d.items.map(function (e) {
            return '<li>' + esc(e.kind) + ': ' + esc(e.what || '') + ' — ' + (e.isIn ? '+ ' : '− ') + esc(mny(e.amount)) + '</li>';
          }).join('') + '</ul>';
      }
      return x || '<span class="small muted">مفيش تفاصيل</span>';
    }

    var m = UI.modal({ title: '📅 الكشف اليومي', size: 'wide', body: h,
      buttons: [
        { text: '⤓ Excel (ملف واحد)', cls: 'ok', keepOpen: true, onClick: function () { exportFile(); return false; } },
        { text: '🖨 طباعة', cls: 'acc', keepOpen: true, onClick: function () {
            /* في الطباعة بنفتح تفاصيل كل يوم */
            m.body.querySelectorAll('[data-ddx]').forEach(function (r) { r.style.display = ''; });
            window.print(); return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ] });
    m.body.querySelectorAll('[data-dd]').forEach(function (tr) {
      tr.onclick = function () {
        var x = m.body.querySelector('[data-ddx="' + tr.dataset.dd + '"]');
        if (x) x.style.display = x.style.display === 'none' ? '' : 'none';
      };
    });

    function exportFile() {
      var out = [['الكشف اليومي — ' + (S.settings().company || '')], ['من', from, 'إلى', to], [basisTxt], [],
        ['ملخص الأيام'], ['اليوم'].concat(COLS.map(function (c) { return c[1]; }))];
      list.forEach(function (d) { out.push([d.day].concat(COLS.map(function (c) { return Math.round(d[c[0]]); }))); });
      out.push(['الإجمالي آخر المدة'].concat(COLS.map(function (c) { return Math.round(T[c[0]]); })));
      out.push([], ['التفاصيل يوم بيوم'], ['اليوم', 'النوع', 'البيان', 'الطاقم', 'الحالة', 'داخل', 'خارج', 'صافي اليوم']);
      list.forEach(function (d) {
        d.matches.forEach(function (r) {
          out.push([d.day, 'مباراة', (r.time ? r.time + ' ' : '') + r.venue + (r.sport ? ' — ' + r.sport : ''), r.crewNames, r.pay, Math.round(r.rev), '']);
          if (r.crew) out.push([d.day, 'مكافآت الطاقم', r.venue, r.crewNames, '', '', Math.round(r.crew)]);
          if (r.extra) out.push([d.day, 'مصاريف مباراة', r.venue, '', '', '', Math.round(r.extra)]);
        });
        d.items.forEach(function (e) {
          out.push([d.day, e.kind, e.what || '', '', '', e.isIn ? Math.round(e.amount) : '', e.isIn ? '' : Math.round(e.amount)]);
        });
        out.push([d.day, 'صافي اليوم', '', '', '', '', '', Math.round(d.net)]);
        out.push([]);
      });
      out.push(['الإجمالي آخر المدة', '', '', '', '', Math.round(T.rev + T.inc), Math.round(T.exp), Math.round(T.net)]);
      UI.downloadCSV('الكشف-اليومي_' + from + '_' + to + '.csv', out);
      AMB.toast('تم تنزيل الملف', 'ok');
    }
  }

  /* Excel حقيقي (.xlsx) بصفحات منفصلة — المكتبة بتتحمّل أول ما تدوس بس */
  var xlsxLoading = null;
  function loadXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (xlsxLoading) return xlsxLoading;
    xlsxLoading = new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s.onload = function () { ok(window.XLSX); };
      s.onerror = function () { xlsxLoading = null; bad(new Error('محتاج نت عشان ملف الإكسل')); };
      document.head.appendChild(s);
    });
    return xlsxLoading;
  }

  function acctExcel(D) {
    AMB.toast('بجهّز ملف الإكسل...');
    loadXLSX().then(function (X) {
      var R = Math.round;
      var basisTxt = D.basis === 'paid' ? 'الربح على المحصّل فعلاً' : 'الربح شامل غير المحصّل';
      var wb = X.utils.book_new();
      wb.Workbook = { Views: [{ RTL: true }] };
      function add(name, rows, widths) {
        var ws = X.utils.aoa_to_sheet(rows);
        ws['!cols'] = (widths || []).map(function (w) { return { wch: w }; });
        X.utils.book_append_sheet(wb, ws, name);
      }
      add('الملخص', [
        ['الحسابات الشاملة — ' + (S.settings().companyName || 'إسعاف المعهد الأوليمبي')],
        ['من', D.from, 'إلى', D.to],
        ['طريقة الحساب', basisTxt],
        [],
        ['البند', 'المبلغ'],
        ['إيراد المباريات', R(D.revenue)],
        ['إيرادات تانية', R(D.otherIn)],
        ['مكافآت الطاقم', -R(D.crew)],
        ['مصاريف المباريات', -R(D.extra)],
        ['بنزين', -R(D.fuel)],
        ['صيانة', -R(D.maint)],
        ['مصروفات تانية ويومية', -R(D.otherOut)],
        ['صافي الربح', R(D.net)],
        [],
        ['عدد المباريات', D.matches.length],
        ['محصّل فعلاً', R(D.collected)],
        ['لم يُحصّل', R(D.uncollected)],
        ['صافي الربح بالمحصّل', R(D.netPaid)],
        ['صافي الربح لو كله اتحصّل', R(D.netAll)],
        ['مسحوبات المالك', R(D.withdrawn)],
        ['رصيد الخزنة آخر الفترة', D.balance == null ? '' : R(D.balance)]
      ], [30, 16, 8, 14]);
      add('المباريات', [['التاريخ', 'الوقت', 'الملعب', 'اللعبة', 'العربية', 'الطاقم', 'مبلغ المباراة', 'التحصيل', 'المحصّل', 'المكافآت', 'مصاريف', 'الصافي']]
        .concat(D.matches.map(function (r) {
          return [r.date, r.time, r.venue, r.sport, r.vehicle, r.crewNames, r.fee, r.pay, r.got, r.crew, r.extra, r.net];
        })), [11, 7, 22, 12, 12, 30, 12, 10, 10, 10, 9, 10]);
      add('المصروفات', [['التاريخ', 'النوع', 'البيان', 'المبلغ']]
        .concat(D.expenses.map(function (e) { return [e.date, e.kind, e.what, e.amount]; }))
        .concat([[], ['مكافآت الطاقم (من المباريات)', '', '', R(D.crew)], ['مصاريف المباريات', '', '', R(D.extra)]]), [11, 12, 36, 12]);
      add('حسب الملعب', [['الملعب', 'مباريات', 'الإيراد', 'التكلفة', 'الصافي', 'لم يُحصّل']]
        .concat(sortedVals(D.byVenue, 'rev').map(function (x) { return [x.name, x.n, R(x.rev), R(x.cost), R(x.rev - x.cost), R(x.unpaid)]; })), [24, 9, 12, 12, 12, 12]);
      add('حسب اللعبة', [['اللعبة', 'مباريات', 'الإيراد', 'التكلفة', 'الصافي']]
        .concat(sortedVals(D.bySport, 'rev').map(function (x) { return [x.name, x.n, R(x.rev), R(x.cost), R(x.rev - x.cost)]; })), [16, 9, 12, 12, 12]);
      add('حسب العربية', [['العربية', 'مباريات', 'الإيراد', 'التكلفة', 'الصافي']]
        .concat(sortedVals(D.byVehicle, 'rev').map(function (x) { return [x.name, x.n, R(x.rev), R(x.cost), R(x.rev - x.cost)]; })), [16, 9, 12, 12, 12]);
      add('حسب الأفراد', [['الاسم', 'مباريات', 'المكافآت']]
        .concat(sortedVals(D.byStaff, 'pay').map(function (x) { return [x.name, x.n, R(x.pay)]; })), [24, 9, 12]);
      add('شهر بشهر', [['الشهر', 'مباريات', 'الإيراد', 'مكافآت ومصاريف مباريات', 'تشغيل', 'الصافي']]
        .concat(Object.keys(D.byMonth).sort().map(function (k) {
          var m = D.byMonth[k]; return [k, m.n, R(m.rev), R(m.cost), R(m.opex), R(m.rev - m.cost - m.opex)];
        })), [10, 9, 12, 20, 12, 12]);
      var buf = X.write(wb, { bookType: 'xlsx', type: 'array' });
      UI.download('الحسابات-' + D.from + '_' + D.to + '.xlsx',
        new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      AMB.toast('✓ اتحفظ ملف الإكسل', 'ok');
    }).catch(function (e) { AMB.toast('ما اتعملش الملف: ' + e.message, 'error', 6000); });
  }
  function viewReports(host) {
    var d = new Date(); d.setDate(1);
    var from = repFrom || AMB.toISODay(d);
    var to = repTo || AMB.today();

    var fin = M.finance(from, to);
    var jobs = M.assignmentsBetween(from, to).filter(function (j) { return j.status !== 'ملغاة'; });

    var h = '<div class="filters no-print">' +
      '<label>من</label><input type="date" id="rpFrom" value="' + from + '">' +
      '<label>إلى</label><input type="date" id="rpTo" value="' + to + '">' +
      '<button class="btn sm" id="rpMonth">الشهر الحالي</button>' +
      '<span class="spacer"></span>' +
      '<button class="btn sm" id="rpPrint">🖨 طباعة</button>' +
      '<button class="btn sm" id="rpExp">⤓ تصدير</button></div>';

    h += '<div class="print-head"><h2>تقرير الفترة من ' + esc(AMB.fmtDay(from)) + ' إلى ' + esc(AMB.fmtDay(to)) + '</h2></div>';

    var pt = payTotals(jobs);

    h += '<div class="grid g4" style="margin-bottom:16px">' +
      stat('الإيراد', fmoney(fin.revenue + fin.otherIn), fin.jobs + ' مهمة' + (fin.otherIn ? ' + إيرادات تانية ' + fmoney(fin.otherIn) : ''), '#17864a') +
      stat('مكافآت الطاقم', fmoney(fin.crewCost + fin.extraCost),
           fin.extraCost ? 'منها ' + fmoney(fin.extraCost) + ' مصاريف مباريات' : 'المسعفين والسواقين', '#7b61ff') +
      stat('مصروفات التشغيل', fmoney(fin.fuelCost + fin.maintCost + fin.otherOut),
           'وقود ' + fmoney(fin.fuelCost) + ' · صيانة ' + fmoney(fin.maintCost) +
           (fin.otherOut ? ' · تانية ' + fmoney(fin.otherOut) : ''), '#a86300') +
      stat('الصافي', fmoney(fin.net), fin.revenue ? fnum(fin.net / fin.revenue * 100, 0) + '% هامش' : '', fin.net >= 0 ? '#17864a' : '#c1121f') +
      '</div>';

    h += '<div class="grid g3" style="margin-bottom:16px">' +
      stat('محصّل فعلياً', fmoney(pt.collected), pt.nIn + ' مباراة', '#17864a') +
      stat('مع السواقين', fmoney(pt.withDriver), pt.nDriver + ' مباراة', pt.withDriver ? '#a86300' : '#17864a') +
      stat('متأخر على الأندية', fmoney(pt.due), pt.nDue + ' مباراة', pt.due ? '#c1121f' : '#17864a') +
      '</div>';
    if (pt.due) {
      h += '<div class="note warn no-print">الإيراد فوق هو المتفق عليه — لكن <strong>' + esc(fmoney(pt.due)) +
        '</strong> منه فات موعده ولسه ما دخلش. <button class="btn sm" data-go="pay" style="margin-inline-start:6px">شوف التحصيل</button></div>';
    }

    h += '<div class="grid g2">';

    /* ربح كل ملعب: الإيراد ناقص تكلفة مبارياته (الطاقم والمصاريف) */
    var byVenue = {};
    jobs.forEach(function (j) {
      var k = j.venueId || '_';
      if (!byVenue[k]) byVenue[k] = { n: 0, fee: 0, cost: 0 };
      byVenue[k].n++; byVenue[k].fee += Number(j.fee) || 0;
      byVenue[k].cost += M.jobCost(j).total;
    });
    var venueRows = Object.keys(byVenue).map(function (k) {
      var x = byVenue[k];
      return { name: M.venueName(k), n: x.n, fee: x.fee, cost: x.cost, profit: x.fee - x.cost };
    }).sort(function (a, b) { return b.profit - a.profit; });

    h += '<div class="card"><div class="card-h"><h3>الصافي حسب الملعب</h3></div>';
    if (!venueRows.length) h += '<div class="card-b tight">' + UI.empty('▥', 'لا توجد بيانات') + '</div>';
    else {
      h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الملعب</th><th>المهام</th><th>الإيراد</th><th>الطاقم</th><th>الصافي</th></tr></thead><tbody>';
      venueRows.forEach(function (r) {
        h += '<tr><td>' + esc(r.name) + '</td><td class="num">' + r.n + '</td>' +
             '<td class="num nowrap">' + esc(fmoney(r.fee)) + '</td>' +
             '<td class="num nowrap">' + esc(fmoney(r.cost)) + '</td>' +
             '<td class="num nowrap" style="color:' + (r.profit >= 0 ? 'var(--ok)' : 'var(--bad)') + '"><strong>' +
               esc(fmoney(r.profit)) + '</strong></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div>';

    /* أداء كل سيارة */
    h += '<div class="card"><div class="card-h"><h3>أداء السيارات</h3></div>' +
         '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>السيارة</th><th>مهام</th><th>إيراد</th><th>طاقم</th><th>وقود</th><th>صيانة</th><th>صافي</th></tr></thead><tbody>';
    S.all('vehicles').forEach(function (v) {
      var vj = jobs.filter(function (j) { return j.vehicleId === v._id; });
      var rev = vj.reduce(function (a, j) { return a + (Number(j.fee) || 0); }, 0);
      var crew = vj.reduce(function (a, j) { return a + M.jobCost(j).total; }, 0);
      var fu = S.all('fuel').filter(function (f) { return f.vehicleId === v._id && f.date >= from && f.date <= to; })
                .reduce(function (a, f) { return a + (Number(f.total) || 0); }, 0);
      var ma = S.all('maintenance').filter(function (r) { return r.vehicleId === v._id && r.date >= from && r.date <= to; })
                .reduce(function (a, r) { return a + (Number(r.cost) || 0); }, 0);
      var net = rev - crew - fu - ma;
      h += '<tr><td class="nowrap"><span class="swatch" style="background:' + esc(v.color) + '"></span>' + esc(v.name) + '</td>' +
        '<td class="num">' + vj.length + '</td>' +
        '<td class="num nowrap">' + esc(fmoney(rev)) + '</td>' +
        '<td class="num nowrap">' + esc(fmoney(crew)) + '</td>' +
        '<td class="num nowrap">' + esc(fmoney(fu)) + '</td>' +
        '<td class="num nowrap">' + esc(fmoney(ma)) + '</td>' +
        '<td class="num nowrap" style="color:' + (net >= 0 ? 'var(--ok)' : 'var(--bad)') + '"><strong>' + esc(fmoney(net)) + '</strong></td></tr>';
    });
    h += '</tbody></table></div></div>';

    h += '</div>';

    /* انضباط الطاقم */
    var st = S.settings();
    var staffStats = {};
    jobs.forEach(function (j) {
      var target = AMB.parseDay(j.date); var tp = (j.time || '00:00').split(':');
      target.setHours(+tp[0], +tp[1] || 0, 0, 0);
      var mustBy = target.getTime() - (st.arriveBeforeMin || 30) * 60000;
      (j.crew || []).forEach(function (sid) {
        if (!M.countsAttendance(sid)) return;    // السواقين والممرضين مش داخلين تقرير الانضباط
        if (!staffStats[sid]) staffStats[sid] = { assigned: 0, checked: 0, late: 0, outside: 0, totalLate: 0 };
        staffStats[sid].assigned++;
        var a = S.all('attendance').filter(function (r) {
          return r.assignmentId === j._id && r.staffId === sid && r.kind === 'arrive_venue';
        })[0];
        if (a) {
          staffStats[sid].checked++;
          var lateMin = Math.round((a.ts - mustBy) / 60000);
          if (lateMin > (st.lateGraceMin || 15)) { staffStats[sid].late++; staffStats[sid].totalLate += lateMin; }
          if (a.valid === false) staffStats[sid].outside++;
        }
      });
    });

    var sKeys = Object.keys(staffStats);
    if (sKeys.length) {
      h += '<div class="card"><div class="card-h"><h3>انضباط المسعفين</h3><span class="spacer"></span>' +
        '<span class="small muted">السواقين والممرضين مش داخلين · المطلوب الوصول قبل المباراة بـ ' +
        (st.arriveBeforeMin || 30) + ' دقيقة · فترة سماح ' + (st.lateGraceMin || 15) + ' دقيقة</span></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الفرد</th><th>مكلَّف بـ</th><th>سجّل وصول</th><th>نسبة التسجيل</th><th>مرات التأخير</th><th>متوسط التأخير</th><th>خارج النطاق</th></tr></thead><tbody>';
      sKeys.sort(function (a, b) { return staffStats[b].assigned - staffStats[a].assigned; }).forEach(function (sid) {
        var x = staffStats[sid];
        var pct = x.assigned ? Math.round(x.checked / x.assigned * 100) : 0;
        h += '<tr><td><strong>' + esc(M.staffName(sid)) + '</strong></td>' +
          '<td class="num">' + x.assigned + '</td><td class="num">' + x.checked + '</td>' +
          '<td><span class="tag ' + (pct >= 90 ? 'ok' : pct >= 60 ? 'warn' : 'bad') + '">' + pct + '%</span></td>' +
          '<td class="num">' + (x.late ? '<span style="color:var(--bad)">' + x.late + '</span>' : '0') + '</td>' +
          '<td class="num nowrap">' + (x.late ? esc(AMB.fmtMins(x.totalLate / x.late)) : '—') + '</td>' +
          '<td class="num">' + (x.outside ? '<span style="color:var(--bad)">' + x.outside + '</span>' : '0') + '</td></tr>';
      });
      h += '</tbody></table></div></div>';
    }

    host.innerHTML = h;
    host.querySelector('#rpFrom').onchange = function () { repFrom = this.value; render(); };
    host.querySelector('#rpTo').onchange = function () { repTo = this.value; render(); };
    host.querySelector('#rpMonth').onclick = function () {
      var n = new Date(); n.setDate(1);
      repFrom = AMB.toISODay(n); repTo = AMB.today(); render();
    };
    host.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });
    host.querySelector('#rpPrint').onclick = function () { window.print(); };
    host.querySelector('#rpExp').onclick = function () {
      var rows = [['تقرير من', from, 'إلى', to], [],
        ['الإيراد', fin.revenue], ['مكافآت الطاقم', fin.crewCost], ['مصاريف المباريات', fin.extraCost],
        ['الوقود', fin.fuelCost], ['الصيانة', fin.maintCost], ['مصروفات تانية', fin.otherOut], ['إيرادات تانية', fin.otherIn], ['الصافي', fin.net], [],
        ['الملعب', 'عدد المهام', 'الإيراد', 'مكافآت الطاقم', 'الصافي']];
      venueRows.forEach(function (r) { rows.push([r.name, r.n, r.fee, r.cost, r.profit]); });
      rows.push([], ['المهام التفصيلية'], ['التاريخ', 'الوقت', 'الملعب', 'السيارة', 'الطاقم', 'المبلغ',
                                          'مكافآت الطاقم', 'مصاريف تانية', 'الصافي', 'الحالة']);
      jobs.forEach(function (j) {
        var c = M.jobCost(j);
        rows.push([j.date, j.time, M.venueName(j.venueId), M.vehicleName(j.vehicleId),
          (j.crew || []).map(function (i) { return M.staffName(i) + ' (' + M.payOf(j, i) + ')'; }).join(' / '),
          j.fee || 0, c.crew, c.extra, c.profit, j.status]);
      });
      UI.downloadCSV('تقرير-' + from + '_' + to + '.csv', rows);
      AMB.toast('تم التصدير', 'ok');
    };
  }

  /* ============================================================
     11) الإعدادات
     ============================================================ */

  function viewSettings(host) {
    var st = S.settings();
    var fb = Sync.config();

    var h = '';

    /* حسابات المديرين — الكارت بيترسم من login.js */
    h += '<div id="adminsCard"></div>';

    /* الشركة والجراج */
    h += '<div class="card"><div class="card-h"><h3>بيانات أساسية</h3></div><div class="card-b">' +
      '<div class="row">' +
        '<div class="field"><label>اسم الشركة</label><input type="text" id="stCo" value="' + esc(st.company) + '"></div>' +
        '<div class="field"><label>اسم الجراج / المقر</label><input type="text" id="stGName" value="' + esc(st.garage.name || 'الجراج') + '"></div>' +
      '</div>' +
      '<div class="field"><label>موقع الجراج على الخريطة</label>' +
        '<div id="gBox" class="small" style="padding:10px 12px;background:var(--panel2);border:1px solid var(--line);border-radius:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"></div>' +
        '<div class="hint">من هنا بيتحسب «وقت الخروج من الجراج» و«العودة». وأنت واقف في الجراج اضغط «خذ موقعي الآن».</div>' +
      '</div>' +
      '<div class="row">' +
        '<div class="field"><label>الوصول للملعب مطلوب قبل المباراة بـ (دقيقة)</label>' +
          '<input type="number" id="stBefore" value="' + (st.arriveBeforeMin) + '" min="0" max="180" step="5"></div>' +
        '<div class="field"><label>فترة السماح قبل احتساب تأخير (دقيقة)</label>' +
          '<input type="number" id="stGrace" value="' + (st.lateGraceMin) + '" min="0" max="60" step="5"></div>' +
        '<div class="field"><label>تردد إرسال الموقع من الموبايل (ثانية)</label>' +
          '<input type="number" id="stPing" value="' + (st.pingSeconds) + '" min="10" max="300" step="5">' +
          '<div class="hint">كل ما قلّ الرقم، التتبع أدق — وبطارية الموبايل بتخلص أسرع. 20–30 ثانية معقولة.</div></div>' +
      '</div>' +
      '<button class="btn pri" id="stSave">حفظ الإعدادات</button>' +
    '</div></div>';

    /* الأجور والبونص أرقام مالية — لو القفل شغّال بيظهر كارت مقفول بدل الكارتين */
    var finLocked = Owner.locked();
    if (finLocked) {
      h += '<div class="card"><div class="card-h"><h3>المكافآت والبونص التلقائي</h3><span class="spacer"></span>' +
        '<span class="tag">🔒 مقفول</span></div><div class="card-b">' +
        '<p class="small muted">مكافآت الفريق والبونص من البيانات المالية — افتح القفل عشان تشوفها أو تعدّلها.</p>' +
        '<button class="btn acc" id="finOpen">🔓 افتح القفل</button></div></div>';
    }

    /* أجور الفريق */
    if (!finLocked) h += '<div class="card"><div class="card-h"><h3>مكافأة المباراة لكل وظيفة</h3></div><div class="card-b">' +
      '<p class="small muted">الأرقام دي بتتكتب تلقائي في كل مهمة جديدة لأي فرد مالوش مكافأة خاصة في بياناته — ' +
      'وتقدر تعدّلها من المهمة نفسها. ومنها بيتحسب صافي المباراة.</p>' +
      '<div class="grid g3">' +
      ROLES.map(function (r) {
        var c = roleColor(r);
        return '<div class="field role-box" style="margin:0;border-inline-start-color:' + c + '">' +
          '<label style="color:' + c + '">' + esc(r) + '</label>' +
          '<input type="number" min="0" step="10" data-rate="' + esc(r) + '" value="' +
          esc((st.defaultRates && st.defaultRates[r]) || '') + '" placeholder="0"></div>';
      }).join('') +
      '</div>' +
      /* أجر مختلف لوظيفة في رياضة معيّنة — مثلاً المسعف في الكرة الطائرة */
      '<p class="small muted" style="margin:14px 0 6px"><strong>مكافأة مختلفة حسب الرياضة</strong> — ' +
      'اللي تسيبه فاضي بياخد المكافأة العامة اللي فوق:</p>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الوظيفة</th>' +
        SPORTS.map(function (sp) { return '<th class="nowrap">' + sp.icon + ' ' + esc(sp.label) + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      ROLES.map(function (r) {
        return '<tr><td class="nowrap" style="color:' + roleColor(r) + ';font-weight:700">' + esc(r) + '</td>' +
          SPORTS.map(function (sp) {
            var v = st.sportRates && st.sportRates[sp.key] && st.sportRates[sp.key][r];
            return '<td><input type="number" min="0" step="10" data-srate="' + sp.key + '|' + esc(r) + '" value="' +
                   esc(v || '') + '" placeholder="—" style="width:84px;min-width:0"></td>';
          }).join('') + '</tr>';
      }).join('') +
      '</tbody></table></div>' +
      '<div class="row" style="margin-top:4px">' +
        '<div class="field" style="margin:0"><label>الأسبوع يبدأ يوم</label><select id="stWeek">' +
          AMB.AR_DAYS.map(function (d, i) {
            return '<option value="' + i + '"' + (Number(st.weekStart) === i ? ' selected' : '') + '>' + d + '</option>';
          }).join('') + '</select>' +
          '<div class="hint">بيحدد بداية ونهاية الأسبوع في تقارير المستحقات.</div></div>' +
      '</div>' +
      '<button class="btn pri" id="ratesSave" style="margin-top:8px">حفظ المكافآت</button>' +
    '</div></div>';

    /* البونص التلقائي */
    if (!finLocked) h += '<div class="card"><div class="card-h"><h3>🎁 البونص التلقائي</h3><span class="spacer"></span>' +
      (st.autoBonus ? '<span class="tag ok dot">شغّال</span>' : '<span class="tag">مقفول</span>') +
      '</div><div class="card-b">' +
      '<p class="small muted">بونص بينزل لوحده في حساب الفرد عن كل مباراة، فوق مكافأته العادية. ' +
      'بيظهر في مستحقات الأسبوع من غير ما تكتبه بإيدك.</p>' +
      '<label class="chk' + (st.autoBonus ? ' on' : '') + '" style="margin-bottom:12px">' +
        '<input type="checkbox" id="abOn"' + (st.autoBonus ? ' checked' : '') + '> شغّل البونص التلقائي</label>' +
      '<div id="abBox"' + (st.autoBonus ? '' : ' style="display:none"') + '>' +
        '<div class="field"><label>البونص يستحق عن</label><select id="abRule">' +
          [['done', 'كل مباراة انتهت'],
           ['attended', 'كل مباراة انتهت وسجّل فيها حضوره'],
           ['ontime', 'كل مباراة انتهت وسجّل حضوره في الميعاد']]
          .map(function (o) {
            return '<option value="' + o[0] + '"' + (st.bonusRule === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
          }).join('') + '</select>' +
          '<div class="hint" id="abHint"></div></div>' +
        '<div class="row">' +
          '<div class="field" style="margin:0"><label>البونص العام لكل مباراة (ج)</label>' +
            '<input type="number" id="abAmount" min="0" step="5" value="' + esc(st.bonusPerJob || '') + '" placeholder="50">' +
            '<div class="hint">بينطبق على أي فرد مالوش رقم خاص بوظيفته.</div></div>' +
        '</div>' +
        '<p class="small muted" style="margin:10px 0 4px">أو حدد لكل وظيفة على حدة (اللي تسيبه فاضي هياخد العام):</p>' +
        '<div class="grid g3">' +
        ROLES.map(function (r) {
          var c = roleColor(r);
          return '<div class="field role-box" style="margin:0;border-inline-start-color:' + c + '">' +
            '<label style="color:' + c + '">' + esc(r) + '</label>' +
            '<input type="number" min="0" step="5" data-bonus="' + esc(r) + '" value="' +
            esc((st.defaultBonuses && st.defaultBonuses[r]) || '') + '" placeholder="—"></div>';
        }).join('') +
        '</div>' +
        '<div class="note" style="margin-top:12px">تقدر تستثني فرد معيّن بإنك تكتب <strong>0</strong> ' +
        'في خانة «بونص المباراة» في بياناته.</div>' +
      '</div>' +
      '<button class="btn pri" id="abSave" style="margin-top:8px">حفظ البونص</button>' +
    '</div></div>';

    /* قفل البيانات المالية */
    h += '<div class="card"><div class="card-h"><h3>🔒 قفل البيانات المالية</h3><span class="spacer"></span>' +
      (Owner.hasPin() ? '<span class="tag ok dot">مفعّل</span>' : '<span class="tag">غير مفعّل</span>') +
      '</div><div class="card-b">' +
      '<p class="small muted">لما تفعّله، شاشات <strong>التحصيل</strong> و<strong>التقارير</strong> ' +
      'وكل المبالغ في النظام هتتخفي ورا رقم سري — يعني حد يبص على الشاشة مش هيشوف إيراداتك ولا صافي الشهر.</p>' +
      '<div class="note warn"><strong>اعرف حدوده:</strong> ده بيمنع اللي يبص على الشاشة، ' +
      'مش حماية تقنية كاملة. حد فاهم في الكمبيوتر يقدر يوصل للأرقام من أدوات المتصفح. ' +
      'الحماية الحقيقية إن جهازك يكون عليه باسورد ومحدش يستخدمه غيرك.</div>' +
      (Owner.hasPin()
        ? '<div class="btn-row">' +
            '<button class="btn" id="pinChange">تغيير الرقم السري</button>' +
            '<button class="btn danger" id="pinOff">إلغاء القفل</button>' +
            (Owner.locked() ? '' : '<button class="btn acc" id="pinNow">اقفل دلوقتي</button>') +
          '</div>'
        : '<div class="row" style="max-width:420px">' +
            '<div class="field" style="margin:0"><label>رقم سري (4 أرقام أو أكتر)</label>' +
              '<input type="password" id="pinA" inputmode="numeric" placeholder="••••"></div>' +
            '<div class="field" style="margin:0"><label>تأكيد الرقم</label>' +
              '<input type="password" id="pinB" inputmode="numeric" placeholder="••••"></div>' +
          '</div><button class="btn pri" id="pinSet" style="margin-top:8px">تفعيل القفل</button>') +
      '<div id="pinMsg"></div>' +
    '</div></div>';

    /* المزامنة */
    h += '<div class="card"><div class="card-h"><h3>المزامنة اللحظية (Firebase)</h3><span class="spacer"></span>' +
      (fb ? '<span class="tag ok dot" id="fbTag">مفعّلة</span>' : '<span class="tag bad">متوقفة</span>') + '</div><div class="card-b">';

    if (!fb) {
      h += '<div class="note"><strong>ليه محتاجها؟</strong> عشان موبايل المسعف يبعت الموقع لجهازك لحظة بلحظة، ' +
        'وعشان الجدول يبقى واحد على كل الأجهزة. من غيرها النظام شغال على الجهاز ده بس.<br><br>' +
        '<strong>مجانية تماماً</strong> للحجم بتاعك — 3 عربيات بتستهلك أقل من 1% من الحد المجاني.</div>' +
      '<button class="btn acc" id="fbGuide">📖 اعرض خطوات الإعداد (10 دقايق)</button>';
    } else {
      h += '<div class="row">' +
        '<div><div class="small muted">قاعدة البيانات</div><div class="mono small">' + esc(fb.databaseURL) + '</div></div>' +
        '<div><div class="small muted">الحالة</div><div id="fbState">' + esc(syncLabel(Sync.status)) + '</div></div>' +
      '</div><div class="btn-row" style="margin-top:12px">' +
        '<button class="btn" id="fbTest">اختبار الاتصال</button>' +
        '<button class="btn" id="fbEdit">تعديل البيانات</button>' +
        '<button class="btn danger" id="fbOff">إيقاف المزامنة</button>' +
      '</div>';
    }
    h += '</div></div>';

    h += devicesCardHTML();

    /* رابط المسعفين */
    h += '<div class="card"><div class="card-h"><h3>رابط صفحة المسعفين</h3></div><div class="card-b">' +
      '<p class="small muted">دي الصفحة اللي المسعف بيفتحها على موبايله عشان يسجل الحضور ويبعت الموقع.</p>' +
      '<button class="btn acc" id="stDrvLink">📱 اعرض الرابط ومشاركته</button></div></div>';

    /* النسخ السحابية التلقائية */
    var BK = AMB.Backup, lastEx = BK.lastExport();
    h += '<div class="card"><div class="card-h"><h3>☁ النسخ السحابية التلقائية</h3><span class="spacer"></span>' +
      (BK.error ? '<span class="tag bad">واقفة</span>' : BK.last ? '<span class="tag ok dot">شغّالة</span>' : '') +
      '</div><div class="card-b">' +
      '<p class="small muted">كل يوم، أي لوحة مدير مفتوحة بتاخد نسخة كاملة من السحابة وتحفظها في مكان ' +
      'محدش يقدر يعدّله ولا يمسحه. النسخة بتفضل ' + BK.KEEP_DAYS + ' يوم، وأول نسخة من كل شهر بتفضل على طول. ' +
      'نقاط مسار العربيات مش داخلة.</p>' +
      (BK.error ? '<div class="note bad"><strong>آخر محاولة فشلت:</strong> ' + esc(BK.error) + '<br>' +
        'لو لسه ما نشرتش القواعد الجديدة (ملف firebase-rules.json) في Firebase، انشرها وبعدين اضغط «خد نسخة دلوقتي».</div>' : '') +
      '<div id="bkCloud"><p class="small muted">جاري تحميل قايمة النسخ...</p></div>' +
      '<div class="btn-row" style="margin-top:12px"><button class="btn" id="bkNow">☁ خد نسخة دلوقتي</button></div>' +
    '</div></div>';

    /* النسخ الاحتياطي على الجهاز */
    h += '<div class="card"><div class="card-h"><h3>النسخ الاحتياطي والبيانات</h3></div><div class="card-b">' +
      '<div class="note warn">النسخ السحابية جوه Firebase نفسه، فلو حصل حاجة للحساب هتروح معاه. ' +
      '<strong>نزّل نسخة كل أسبوعين</strong> واحفظها برّاه (فلاشة أو درايف).<br>' +
      'آخر تنزيل على الجهاز ده: <strong>' + (lastEx ? esc(AMB.fmtStamp(lastEx)) + ' (' + esc(AMB.ago(lastEx)) + ')' : 'مفيش') + '</strong></div>' +
      '<div class="btn-row">' +
        '<button class="btn pri" id="bkExport">⤓ تنزيل نسخة احتياطية</button>' +
        '<button class="btn" id="bkImportMerge">⤒ استرجاع (دمج)</button>' +
        '<button class="btn" id="bkImportRepl">⤒ استرجاع (استبدال كامل)</button>' +
        '<button class="btn danger" id="bkWipe">🗑 مسح كل البيانات</button>' +
      '</div>' +
      '<div class="small muted" style="margin-top:12px">' +
        AMB.COLLECTIONS.map(function (c) { return colLabel(c) + ': <strong>' + S.all(c).length + '</strong>'; }).join(' · ') +
      '</div>' +
    '</div></div>';

    host.innerHTML = h;
    if (AMB.Login) AMB.Login.adminsCard(host.querySelector('#adminsCard'));

    /* الجراج */
    var gloc = { lat: st.garage.lat, lng: st.garage.lng, radius: st.garage.radius || 200 };
    function drawG() {
      var box = host.querySelector('#gBox');
      box.innerHTML = gloc.lat != null
        ? '<span class="tag ok dot">محدد</span><span class="mono">' + gloc.lat.toFixed(6) + ', ' + gloc.lng.toFixed(6) + '</span>' +
          '<span class="muted">نطاق ' + gloc.radius + ' م</span><span style="flex:1"></span><button class="btn sm" id="gPick">تعديل</button>'
        : '<span class="tag bad">غير محدد</span><span class="muted">مطلوب لحساب وقت الخروج والعودة</span>' +
          '<span style="flex:1"></span><button class="btn sm acc" id="gPick">حدد الجراج</button>';
      box.querySelector('#gPick').onclick = function () {
        UI.pickLocation({ title: 'موقع الجراج', label: 'الجراج', lat: gloc.lat, lng: gloc.lng, radius: gloc.radius,
          others: S.all('venues').filter(function (x) { return x.lat != null; })
        }).then(function (r) { if (r) { gloc = r; drawG(); AMB.toast('اضغط «حفظ الإعدادات» عشان يتثبّت', 'warn'); } });
      };
    }
    drawG();

    host.querySelector('#stSave').onclick = function () {
      st.company = host.querySelector('#stCo').value.trim() || 'شركة الإسعاف';
      st.garage = { name: host.querySelector('#stGName').value.trim() || 'الجراج',
                    lat: gloc.lat, lng: gloc.lng, radius: gloc.radius };
      st.arriveBeforeMin = Number(host.querySelector('#stBefore').value) || 0;
      st.lateGraceMin = Number(host.querySelector('#stGrace').value) || 0;
      st.pingSeconds = Math.max(10, Number(host.querySelector('#stPing').value) || 20);
      S.saveSettings(st);
      document.getElementById('coName').textContent = st.company;
      AMB.toast('تم حفظ الإعدادات', 'ok');
    };

    /* --- أجور الفريق والبونص: مش موجودين لو القفل شغّال، وبداله زرار فتح --- */
    var finOpen = host.querySelector('#finOpen');
    if (finOpen) finOpen.onclick = function () {
      Owner.unlock().then(function (ok) { if (ok) render(); });
    };

    var ratesSave = host.querySelector('#ratesSave');
    if (ratesSave) ratesSave.onclick = function () {
      var rates = {};
      host.querySelectorAll('[data-rate]').forEach(function (i) {
        var v = Number(i.value) || 0;
        if (v > 0) rates[i.dataset.rate] = v;
      });
      st.defaultRates = rates;
      var sr = {};
      host.querySelectorAll('[data-srate]').forEach(function (i) {
        var v = Number(i.value) || 0;
        if (v <= 0) return;
        var p = i.dataset.srate.split('|');
        (sr[p[0]] = sr[p[0]] || {})[p[1]] = v;
      });
      st.sportRates = sr;
      st.weekStart = Number(host.querySelector('#stWeek').value);
      S.saveSettings(st);
      rollWeek = null;
      AMB.toast('تم حفظ المكافآت', 'ok');
    };

    /* --- البونص التلقائي --- */
    var abOn = host.querySelector('#abOn');
    var abRule = host.querySelector('#abRule');
    function abHint() {
      var n = { done: 'أبسط شكل — أي مباراة اتقفلت بتديله بونص، حتى لو ما سجّلش حضور.',
                attended: 'البونص مربوط بإنه فعلاً كان هناك وسجّل بالـ GPS.',
                ontime: 'أقوى شكل — البونص بيروح منه لو اتأخر عن الميعاد.' }[abRule.value];
      host.querySelector('#abHint').textContent = n;
    }
    if (abOn) abOn.onchange = function () {
      host.querySelector('#abBox').style.display = this.checked ? '' : 'none';
      this.closest('.chk').classList.toggle('on', this.checked);
    };
    if (abRule) { abRule.onchange = abHint; abHint(); }

    var abSave = host.querySelector('#abSave');
    if (abSave) abSave.onclick = function () {
      st.autoBonus = abOn.checked;
      st.bonusRule = abRule.value;
      st.bonusPerJob = Number(host.querySelector('#abAmount').value) || 0;
      var bs = {};
      host.querySelectorAll('[data-bonus]').forEach(function (i) {
        var v = Number(i.value) || 0;
        if (v > 0) bs[i.dataset.bonus] = v;
      });
      st.defaultBonuses = bs;
      S.saveSettings(st);
      if (st.autoBonus && !st.bonusPerJob && !Object.keys(bs).length) {
        AMB.toast('شغّلت البونص بس ما حددتش قيمته — اكتب رقم', 'warn', 6000);
      } else {
        AMB.toast(st.autoBonus ? 'البونص التلقائي شغّال ✓' : 'تم إيقاف البونص التلقائي', 'ok');
      }
      render();
    };

    /* --- قفل البيانات المالية --- */
    var pinSet = host.querySelector('#pinSet');
    if (pinSet) pinSet.onclick = function () {
      var a = host.querySelector('#pinA').value.trim();
      var b = host.querySelector('#pinB').value.trim();
      var msg = host.querySelector('#pinMsg');
      if (a.length < 4) { msg.innerHTML = '<div class="note bad">الرقم لازم يكون 4 خانات على الأقل</div>'; return; }
      if (a !== b) { msg.innerHTML = '<div class="note bad">الرقمين مش زي بعض</div>'; return; }
      Owner.setPin(a);
      try { sessionStorage.setItem('amb_owner', '1'); } catch (e) { }   // إنت فاتح دلوقتي
      render();
      AMB.toast('تم تفعيل القفل — هيشتغل أول ما تقفل المتصفح وتفتحه تاني', 'ok', 6000);
    };
    var pinChange = host.querySelector('#pinChange');
    if (pinChange) pinChange.onclick = function () {
      Owner.unlock().then(function (ok) {
        if (!ok && Owner.locked()) return;
        UI.prompt('الرقم السري الجديد (4 خانات على الأقل)', { title: 'تغيير الرقم', type: 'password' })
          .then(function (v) {
            if (!v || v.trim().length < 4) { if (v !== null) AMB.toast('الرقم قصير', 'error'); return; }
            Owner.setPin(v.trim());
            AMB.toast('تم تغيير الرقم السري', 'ok');
          });
      });
    };
    var pinOff = host.querySelector('#pinOff');
    if (pinOff) pinOff.onclick = function () {
      Owner.unlock().then(function (ok) {
        if (!ok && Owner.locked()) return;
        UI.confirm('إلغاء قفل البيانات المالية؟', { danger: true, detail: 'كل الأرقام هتبقى ظاهرة لأي حد يفتح النظام.' })
          .then(function (yes) {
            if (!yes) return;
            Owner.setPin('');
            render(); AMB.toast('تم إلغاء القفل');
          });
      });
    };
    var pinNow = host.querySelector('#pinNow');
    if (pinNow) pinNow.onclick = function () { Owner.lock(); };

    var g = host.querySelector('#fbGuide'); if (g) g.onclick = firebaseWizard;
    var dsync = host.querySelector('#devSync');
    if (dsync) dsync.onclick = function () {
      dsync.disabled = true; dsync.textContent = '↻ بيطابق...';
      Sync.flush && Sync.flush();
      (Sync.hardResync ? Sync.hardResync() : Promise.resolve(null)).then(function (r) {
        if (r && !r.failed) AMB.toast('✓ الجهاز ده متطابق مع السحابة' + (r.fixed ? ' — اتصلّح ' + r.fixed + ' سجل' : '') +
          (r.pushed ? '، واترفع ' + r.pushed : ''), 'ok', 6000);
        else AMB.toast('ماقدرتش أوصل للسحابة — جرّب تاني', 'error');
        render();
      });
    };
    var dall = host.querySelector('#devSyncAll');
    if (dall) dall.onclick = function () {
      if (AMB.Sync.config() && !AMB.Sync.settingsReady) { AMB.toast('استنى ثواني لحد ما الاتصال يكمل', 'warn'); return; }
      UI.confirm('طابق كل الأجهزة مع السحابة؟', {
        detail: 'كل جهاز هيرفع أي حاجة عنده لسه ما اترفعتش، وبعدين ياخد نسخة السحابة بالظبط. ' +
          'الأجهزة المفتوحة دلوقتي خلال دقيقة، والمقفولة أول ما تتفتح. مفيش حاجة هتتمسح من السحابة.'
      }).then(function (ok) {
        if (!ok) return;
        var st = S.settings();
        st.resyncAt = Date.now();
        S.saveSettings(st);
        AMB.toast('اتبعت أمر المطابقة لكل الأجهزة', 'ok');
        setTimeout(function () { Sync.checkResyncOrder(); }, 300);
      });
    };
    var e = host.querySelector('#fbEdit'); if (e) e.onclick = firebaseWizard;
    var o = host.querySelector('#fbOff');
    if (o) o.onclick = function () {
      UI.confirm('إيقاف المزامنة؟', { danger: true, detail: 'البيانات المحلية هتفضل موجودة، بس مش هتتحدث من الأجهزة التانية.' })
        .then(function (ok) { if (ok) { Sync.disconnect(); Sync.setConfig(null); render(); AMB.toast('تم إيقاف المزامنة'); } });
    };
    var tst = host.querySelector('#fbTest');
    if (tst) tst.onclick = function () {
      var b = this; b.disabled = true; b.textContent = 'جاري الاختبار...';
      Sync.ensureToken().then(function () { return Sync.pullOnce('vehicles'); })
        .then(function () { AMB.toast('الاتصال شغال ✓', 'ok'); })
        .catch(function (err) { AMB.toast('فشل الاتصال: ' + err.message, 'error'); })
        .finally(function () { b.disabled = false; b.textContent = 'اختبار الاتصال'; });
    };

    host.querySelector('#stDrvLink').onclick = function () { showDriverLink(null); };

    host.querySelector('#bkExport').onclick = function () { downloadLocalBackup(); render(); };

    /* --- النسخ السحابية --- */
    function fillCloud() {
      var box = host.querySelector('#bkCloud');
      if (!box) return;
      if (!BK.ready()) {
        box.innerHTML = '<div class="note warn" style="margin:0">النسخ السحابية بتشتغل لما الجهاز يبقى متصل مباشر بـ Firebase.</div>';
        return;
      }
      BK.list().then(function (list) {
        if (!box.isConnected) return;
        if (list === null) {
          box.innerHTML = '<div class="note bad" style="margin:0">تعذر قراءة قايمة النسخ — غالباً القواعد الجديدة لسه ماتنشرتش في Firebase.</div>';
          return;
        }
        if (!list.length) {
          box.innerHTML = '<p class="small muted">لسه مفيش نسخ سحابية — أول نسخة هتتاخد تلقائي، أو اضغط «خد نسخة دلوقتي».</p>';
          return;
        }
        var rows = list.slice(0, 40).map(function (m) {
          var n = m.n || {};
          return '<tr><td class="nowrap">' + esc(AMB.fmtStamp(m.at)) + '<div class="small muted">' + esc(AMB.ago(m.at)) + '</div></td>' +
            '<td>' + esc(m.by || '—') + '</td>' +
            '<td class="small">' + (n.assignments || 0) + ' مهمة · ' + (n.attendance || 0) + ' حضور · ' + (n.staff || 0) + ' فرد</td>' +
            '<td class="nowrap small">' + Math.max(1, Math.round((m.size || 0) / 1024)) + ' ك.ب</td>' +
            '<td class="acts"><button class="btn sm" data-bkdl="' + esc(m.key) + '">⤓ تنزيل</button> ' +
              '<button class="btn sm" data-bkres="' + esc(m.key) + '">↺ استرجاع</button></td></tr>';
        }).join('');
        box.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>النسخة</th><th>من جهاز</th><th>فيها</th><th>الحجم</th><th></th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table></div>' +
          (list.length > 40 ? '<p class="small muted" style="margin:8px 0 0">ظاهر أحدث 40 نسخة من ' + list.length + '.</p>' : '');
        var byKey = {};
        list.forEach(function (m) { byKey[m.key] = m; });
        box.querySelectorAll('[data-bkdl]').forEach(function (b) {
          b.onclick = function () { downloadCloudBackup(byKey[b.dataset.bkdl], b); };
        });
        box.querySelectorAll('[data-bkres]').forEach(function (b) {
          b.onclick = function () { restoreCloudBackup(byKey[b.dataset.bkres], b); };
        });
      });
    }
    fillCloud();

    host.querySelector('#bkNow').onclick = function () {
      var b = this; b.disabled = true; b.textContent = '☁ بياخد نسخة...';
      BK.snapshot().then(function (ok) {
        if (ok) AMB.toast('✓ اتحفظت نسخة سحابية جديدة', 'ok');
        else AMB.toast('فشلت النسخة: ' + BK.error, 'error', 8000);
        render();
      });
    };
    host.querySelector('#bkImportMerge').onclick = function () { doImport('merge'); };
    host.querySelector('#bkImportRepl').onclick = function () { doImport('replace'); };
    host.querySelector('#bkWipe').onclick = function () {
      UI.confirm('مسح كل بيانات النظام من الجهاز ده؟', {
        danger: true, yes: 'نعم، امسح الكل',
        detail: 'كل المهام والحضور والصيانة والتفويل هتتمسح. لو معندكش نسخة احتياطية، مفيش رجوع.'
      }).then(function (ok) {
        if (!ok) return;
        UI.prompt('اكتب كلمة «مسح» للتأكيد', { title: 'تأكيد أخير' }).then(function (v) {
          if (v && v.trim() === 'مسح') { S.wipe(); AMB.seedIfEmpty(true); render(); AMB.toast('تم مسح البيانات'); }
          else AMB.toast('تم الإلغاء');
        });
      });
    };

    function doImport(mode) {
      UI.pickFile('.json,application/json').then(function (f) {
        if (!f) return;
        var fr = new FileReader();
        fr.onload = function () {
          try {
            var data = JSON.parse(fr.result);
            if (mode === 'replace') {
              UI.confirm('استبدال كل البيانات الحالية بمحتوى الملف؟', { danger: true }).then(function (ok) {
                if (!ok) return;
                var n = S.importAll(data, 'replace');
                render(); AMB.toast('تم استرجاع ' + n + ' سجل', 'ok');
              });
            } else {
              var n = S.importAll(data, 'merge');
              render(); AMB.toast('تم دمج ' + n + ' سجل جديد', 'ok');
            }
          } catch (err) { AMB.toast('الملف غير صالح: ' + err.message, 'error'); }
        };
        fr.readAsText(f);
      });
    }
  }

  /* ============================================================
     سجل التعديلات — مين عدّل إيه، من أنهي جهاز، وإمتى
     ============================================================ */

  var auditF = { dev: '', col: '', act: '', q: '', day: '', limit: 100 };
  var AUDIT_ACTS = {
    add:    ['إضافة', 'ok'],      edit:   ['تعديل', 'info'],   del:  ['حذف', 'bad'],
    auto:   ['تلقائي', ''],       bulk:   ['دفعة', 'info'],    import: ['استيراد', 'warn'],
    wipe:   ['مسح الجهاز', 'bad']
  };

  function auditStamp(ts) {
    var d = new Date(ts);
    var h = d.getHours(), h12 = h % 12 || 12;
    return { day: AMB.fmtDay(AMB.toISODay(d)),
             time: h12 + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0') + ' ' + (h < 12 ? 'ص' : 'م') };
  }

  function auditChangesHTML(e) {
    var ch = e.ch || [];
    if (!ch.length) return e.n ? '<span class="muted small">' + e.n + ' سجل</span>' : '<span class="muted">—</span>';
    return '<div class="small" style="line-height:1.7">' + ch.map(function (c) {
      var f = '<strong>' + esc(c[0]) + '</strong>: ';
      if (e.a === 'add') return f + esc(c[2]);
      if (e.a === 'del') return f + '<span class="muted">' + esc(c[1]) + '</span>';
      if (e.a === 'bulk') return f + esc(c[2]);
      if (!c[1] && !c[2]) return f + 'اتغيّر';
      return f + '<span class="muted" style="text-decoration:line-through">' + esc(c[1] || '—') + '</span> ← ' + esc(c[2] || '—');
    }).join('<br>') + '</div>';
  }

  function viewAudit(host) {
    var all = AMB.Audit.list();
    var me = AMB.Audit.Device.get();

    /* الأجهزة اللي ظهرت في السجل — بنستخدم أحدث اسم لكل جهاز */
    var devs = {};
    all.forEach(function (e) {
      var d = devs[e.dev] || (devs[e.dev] = { id: e.dev, name: e.dn, last: e.at, n: 0 });
      d.n++;
    });
    var devList = Object.keys(devs).map(function (k) { return devs[k]; }).sort(function (a, b) { return b.last - a.last; });

    var q = (auditF.q || '').trim();
    var rows = all.filter(function (e) {
      if (auditF.dev && e.dev !== auditF.dev) return false;
      if (auditF.col && e.c !== auditF.col) return false;
      if (auditF.act && e.a !== auditF.act) return false;
      if (auditF.day && AMB.toISODay(new Date(e.at)) !== auditF.day) return false;
      if (q) {
        var hay = (e.l + ' ' + (e.ch || []).map(function (c) { return c.join(' '); }).join(' ')).toLowerCase();
        if (hay.indexOf(q.toLowerCase()) < 0) return false;
      }
      return true;
    });
    var filtered = !!(auditF.dev || auditF.col || auditF.act || auditF.day || q);

    var h = '<div class="card no-print"><div class="card-h"><h3>الجهاز ده</h3><span class="spacer"></span>' +
      '<button class="btn sm" id="audRename">✎ تغيير الاسم</button></div><div class="card-b">' +
      '<strong>' + esc(AMB.Audit.Device.name()) + '</strong>' +
      '<div class="small muted">كل تعديل بتعمله من هنا بيتسجّل باسم الجهاز ده. سمّيه اسم تفتكره (مثلاً «لاب توب المكتب» أو «موبايل أحمد») ' +
      'عشان تعرف مين عمل إيه.</div></div></div>';

    h += '<div class="filters no-print">' +
      '<select id="audDev"><option value="">كل الأجهزة</option>' +
      devList.map(function (d) {
        return '<option value="' + esc(d.id) + '"' + (auditF.dev === d.id ? ' selected' : '') + '>' +
          esc(d.name) + (d.id === me.id ? ' (ده)' : '') + ' — ' + d.n + '</option>';
      }).join('') + '</select>' +
      '<select id="audCol"><option value="">كل الأقسام</option>' +
      Object.keys(AMB.Audit.colNames).map(function (c) {
        return '<option value="' + c + '"' + (auditF.col === c ? ' selected' : '') + '>' + esc(AMB.Audit.colNames[c]) + '</option>';
      }).join('') + '</select>' +
      '<select id="audAct"><option value="">كل العمليات</option>' +
      Object.keys(AUDIT_ACTS).map(function (a) {
        return '<option value="' + a + '"' + (auditF.act === a ? ' selected' : '') + '>' + esc(AUDIT_ACTS[a][0]) + '</option>';
      }).join('') + '</select>' +
      '<input type="date" id="audDay" value="' + esc(auditF.day) + '" title="يوم معيّن">' +
      '<input type="search" id="audQ" placeholder="🔍 ابحث في الاسم أو التفاصيل" value="' + esc(auditF.q) + '" style="min-width:200px">' +
      (filtered ? '<button class="btn sm" id="audClear">✕ مسح البحث</button>' : '') +
      '<span class="spacer"></span>' +
      '<button class="btn sm" id="audCsv">⤓ تصدير</button></div>';

    if (!rows.length) {
      h += '<div class="card"><div class="card-b tight">' +
        (all.length ? UI.empty('🔍', 'مفيش عمليات مطابقة', 'جرّب تغيّر شروط البحث')
                    : UI.empty('🕘', 'السجل فاضي', 'أي إضافة أو تعديل أو حذف من دلوقتي هتظهر هنا')) +
        '</div></div>';
    } else {
      h += '<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th>التاريخ والوقت</th><th>الجهاز</th><th>العملية</th><th>القسم</th><th>البند</th><th>التفاصيل</th>' +
        '</tr></thead><tbody>';
      rows.slice(0, auditF.limit).forEach(function (e) {
        var st = auditStamp(e.at), a = AUDIT_ACTS[e.a] || [e.a, ''];
        h += '<tr>' +
          '<td class="nowrap"><div>' + esc(st.day) + '</div><div class="small muted num">' + esc(st.time) + '</div></td>' +
          '<td class="nowrap">' + esc(e.dn) + (e.dev === me.id ? ' <span class="tag info">ده</span>' : '') +
            '<div class="small muted">' + (e.pg === 'driver' ? 'صفحة المسعف' : 'لوحة المدير') + '</div></td>' +
          '<td><span class="tag ' + a[1] + '">' + esc(a[0]) + '</span></td>' +
          '<td class="nowrap">' + esc(AMB.Audit.colNames[e.c] || e.c) + '</td>' +
          '<td>' + esc(e.l || '—') + '</td>' +
          '<td>' + auditChangesHTML(e) + '</td></tr>';
      });
      h += '</tbody></table></div><div class="card-b tight small muted no-print" style="padding:10px 16px">' +
        'عرض ' + Math.min(rows.length, auditF.limit) + ' من ' + rows.length + ' عملية (آخر ٩٠ يوم)' +
        (rows.length > auditF.limit ? ' <button class="btn sm" id="audMore" style="margin-inline-start:10px">عرض ١٠٠ كمان</button>' : '') +
        '</div></div>';
    }

    host.innerHTML = h;

    host.querySelector('#audDev').onchange = function () { auditF.dev = this.value; auditF.limit = 100; render(); };
    host.querySelector('#audCol').onchange = function () { auditF.col = this.value; auditF.limit = 100; render(); };
    host.querySelector('#audAct').onchange = function () { auditF.act = this.value; auditF.limit = 100; render(); };
    host.querySelector('#audDay').onchange = function () { auditF.day = this.value; auditF.limit = 100; render(); };
    var qi = host.querySelector('#audQ');
    qi.onchange = function () { auditF.q = this.value; auditF.limit = 100; render(); };
    var cl = host.querySelector('#audClear');
    if (cl) cl.onclick = function () { auditF = { dev: '', col: '', act: '', q: '', day: '', limit: 100 }; render(); };
    var mo = host.querySelector('#audMore');
    if (mo) mo.onclick = function () { auditF.limit += 100; render(); };
    host.querySelector('#audRename').onclick = function () {
      UI.prompt('اسم الجهاز ده', { title: 'اسم الجهاز', value: AMB.Audit.Device.get().name || '',
        placeholder: AMB.Audit.Device.name(), hint: 'فاضي = الاسم التلقائي. الاسم بيتسجّل مع كل عملية جديدة (القديمة بتفضل بالاسم اللي كانت بيه).' })
        .then(function (v) { if (v === null) return; AMB.Audit.Device.rename(v); render(); AMB.toast('تم حفظ الاسم', 'ok'); });
    };
    host.querySelector('#audCsv').onclick = function () {
      var out = [['التاريخ', 'الوقت', 'الجهاز', 'الصفحة', 'العملية', 'القسم', 'البند', 'التفاصيل']];
      rows.forEach(function (e) {
        var st = auditStamp(e.at), a = AUDIT_ACTS[e.a] || [e.a];
        out.push([st.day, st.time, e.dn, e.pg === 'driver' ? 'صفحة المسعف' : 'لوحة المدير', a[0],
          AMB.Audit.colNames[e.c] || e.c, e.l || '',
          (e.ch || []).map(function (c) {
            return e.a === 'add' ? c[0] + ': ' + c[2] : e.a === 'del' ? c[0] + ': ' + c[1] : c[0] + ': ' + (c[1] || '—') + ' ← ' + (c[2] || '—');
          }).join(' | ')]);
      });
      UI.downloadCSV('سجل-التعديلات.csv', out);
    };
  }

  /* ---------- الأجهزة المرتبطة: مين متصل ومين متطابق مع الجهاز ده ---------- */

  function devicesCardHTML() {
    var h = '<div class="card"><div class="card-h"><h3>الأجهزة المرتبطة</h3><span class="spacer"></span>' +
      (Sync.config() ? '<button class="btn sm" id="devSync">↻ طابق الجهاز ده</button>' +
                       '<button class="btn sm pri" id="devSyncAll">🔄 طابق كل الأجهزة مع السحابة</button>' : '') + '</div><div class="card-b">';
    var devs = Sync.devices || {};
    var me = AMB.Audit.Device.get();
    var list = Object.keys(devs).map(function (k) { return devs[k]; }).filter(function (d) {
      return d && d.at && Date.now() - d.at < 30 * 86400000;
    }).sort(function (a, b) { return b.at - a.at; });

    if (!Sync.config() || !list.length) {
      return h + '<p class="small muted">لسه مفيش أجهزة ظهرت. كل جهاز بيفتح النظام بيظهر هنا خلال دقيقة، ' +
        'وتقدر تشوف هل بياناته متطابقة مع الجهاز ده.</p></div></div>';
    }

    var mine = Sync.sums();
    var myV = Number(AMB.APP_VER) || 0;
    h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الجهاز</th><th>النوع</th><th>آخر ظهور</th><th>النسخة</th><th>التطابق مع الجهاز ده</th></tr></thead><tbody>';
    list.forEach(function (d) {
      var online = Date.now() - d.at < 150000;
      var recent = Date.now() - d.at < 15 * 60000;
      var dv = Number(d.v) || 0;
      var verCell = dv && dv >= myV ? '<span class="tag ok">v' + dv + '</span>'
        : '<span class="tag warn">' + (dv ? 'v' + dv + ' قديمة' : 'قديمة') + '</span>';
      var diffs = [];
      Object.keys(d.sums || {}).forEach(function (col) {
        var a = d.sums[col], b = mine[col];
        if (!b || !a) return;
        if (a[0] !== b[0]) diffs.push((AMB.Audit.colNames[col] || col) + ': عنده ' + a[0] + ' وعندك ' + b[0]);
        else if (a[1] !== b[1]) diffs.push((AMB.Audit.colNames[col] || col) + ': آخر تعديل مختلف');
      });
      var verdict = d._id === me.id ? '<span class="muted">الجهاز ده</span>'
        : !diffs.length ? '<span class="tag ok">✓ متطابق</span>' + (d.q ? ' <span class="tag warn">' + d.q + ' لسه بيترفع</span>' : '')
        : !recent ? '<span class="tag">⏸ مقفول</span><div class="small muted" style="margin-top:4px">بيانات آخر مرة اتفتح — هيتطابق لوحده أول ما يتفتح</div>'
        : '<span class="tag warn">⚠ مختلف</span><div class="small muted" style="margin-top:4px">' + diffs.map(esc).join('<br>') + '</div>';
      h += '<tr><td class="nowrap">' + esc(d.name || d._id) + (d._id === me.id ? ' <span class="tag info">ده</span>' : '') + '</td>' +
        '<td class="nowrap">' + (d.pg === 'driver' ? 'صفحة المسعف' : 'لوحة المدير') + '</td>' +
        '<td class="nowrap">' + (online ? '<span class="tag ok dot">متصل</span>' : '<span class="muted">' + esc(AMB.ago(d.at)) + '</span>') + '</td>' +
        '<td class="nowrap">' + verCell + '</td>' +
        '<td>' + verdict + '</td></tr>';
    });
    var order = Number(S.settings().resyncAt) || 0;
    h += '</tbody></table></div><p class="small muted" style="margin:10px 0 0">البصمة بتتحدث كل دقيقة. ' +
      '«🔄 طابق كل الأجهزة» بيخلي كل جهاز — المفتوح دلوقتي، والمقفول أول ما يتفتح — يرفع أي حاجة عنده لسه ما اترفعتش، ' +
      'وبعدين ياخد نسخة السحابة بالظبط. الأجهزة بتحدّث نفسها لوحدها لما نسخة جديدة تترفع.' +
      (order ? ' آخر أمر مطابقة: ' + esc(AMB.ago(order)) + '.' : '') +
      ' صفحة المسعف بتشوف جزء من البيانات بس، فبنقارن الأنواع اللي بتشوفها.</p>';
    return h + '</div></div>';
  }

  /* ============================================================
     النسخ الاحتياطي — ملف على الجهاز + نسخ سحابية يومية
     ============================================================ */

  /* ملف نسخة من بيانات الجهاز ده — النسخة اللي بتفضل برة Firebase */
  /* النسخة فيها كل الأرقام — لو القفل شغّال لازم الرقم السري الأول */
  function downloadLocalBackup() {
    Owner.unlock().then(function (ok) {
      if (!ok) return;
      UI.downloadJSON('نسخة-احتياطية-' + AMB.today() + '.json', S.exportAll());
      AMB.Backup.markExport();
      AMB.toast('تم تنزيل النسخة — احفظها في مكان آمن', 'ok');
      render();
    });
  }

  /* نسخة سحابية كملف — بنفس شكل النسخة العادية، فتنفع في «استرجاع» من ملف كمان */
  function downloadCloudBackup(m, btn) {
    if (!m) return;
    if (Owner.locked()) {
      Owner.unlock().then(function (ok) { if (ok) { render(); downloadCloudBackup(m, btn); } });
      return;
    }
    btn.disabled = true;
    AMB.Backup.get(m.key).then(function (data) {
      btn.disabled = false;
      if (!data) { AMB.toast('تعذر تحميل النسخة دي', 'error'); return; }
      UI.downloadJSON('نسخة-سحابية-' + AMB.toISODay(new Date(m.at)) + '.json', data);
      AMB.Backup.markExport();
      AMB.toast('تم تنزيل النسخة — احفظها في مكان آمن', 'ok');
      render();
    });
  }

  /* بيرجّع أي سجل اتمسح أو اتعدّل بعد النسخة، ومابيمسحش حاجة اتضافت بعدها */
  function restoreCloudBackup(m, btn) {
    if (!m) return;
    Owner.unlock().then(function (ok) {
      if (!ok) return;
      btn.disabled = true;
      AMB.Backup.get(m.key).then(function (data) {
        btn.disabled = false;
        if (!data) { AMB.toast('تعذر تحميل النسخة دي', 'error'); return; }
        var p = AMB.Backup.plan(data);
        if (!p.total && !p.settings) { AMB.toast('البيانات الحالية مطابقة للنسخة دي — مفيش حاجة ترجع', 'ok'); return; }
        var parts = Object.keys(p.cols).map(function (c) { return colLabel(c) + ': ' + p.cols[c].length; });
        if (p.settings) parts.push('الإعدادات');
        UI.confirm('ترجيع البيانات لنسخة ' + AMB.fmtStamp(m.at) + '؟', {
          danger: true, yes: 'رجّعها',
          detail: 'هيرجع: ' + parts.join(' · ') + '. أي سجل اتمسح أو اتعدّل بعد النسخة دي هيرجع زي ما كان، ' +
                  'واللي اتضاف بعدها هيفضل زي ما هو — مفيش حاجة هتتمسح. الرقم السري للقفل مش هيتغيّر.'
        }).then(function (yes) {
          if (!yes) return;
          var n = AMB.Backup.restore(data, AMB.fmtStamp(m.at));
          render();
          AMB.toast('✓ رجع ' + n + ' سجل' + (p.settings ? ' والإعدادات' : ''), 'ok', 6000);
        });
      });
    });
  }

  /* النسخة اليومية من أي لوحة مدير مفتوحة. بنعيد الرسم بس لو حاجة اتغيّرت
     تبان في الشاشة المفتوحة (نسخة جديدة، أو تنبيه الفشل ظهر أو اختفى). */
  function runBackup() {
    var errBefore = AMB.Backup.error;
    AMB.Backup.auto().then(function (took) {
      var errChanged = AMB.Backup.error !== errBefore;
      if ((errChanged && current === 'dash') || ((took || errChanged) && current === 'settings')) render();
    });
  }

  function colLabel(c) {
    return { vehicles: 'سيارات', staff: 'أفراد', venues: 'ملاعب', assignments: 'مهام',
             attendance: 'حضور', maintenance: 'صيانة', fuel: 'تفويل', incidents: 'بلاغات', tracks: 'نقاط مسار',
             payouts: 'صرف مستحقات', dayReports: 'تقارير يومية', cash: 'حركات خزنة' }[c] || c;
  }

  function syncLabel(s) {
    return { off: 'متوقفة', connecting: 'جاري الاتصال...', live: '◉ مباشر', error: 'خطأ في الاتصال' }[s] || s;
  }

  /* ---------- معالج إعداد Firebase ---------- */

  function firebaseWizard() {
    var cur = Sync.config() || {};
    var body =
      '<div class="note"><strong>هتعمل الخطوات دي مرة واحدة بس.</strong> كلها مجانية ومش محتاجة أي بطاقة بنكية.</div>' +
      '<ol style="padding-inline-start:20px;line-height:2;font-size:.9rem">' +
        '<li>افتح <a href="https://console.firebase.google.com" target="_blank" rel="noopener">console.firebase.google.com</a> وسجّل دخول بحساب جوجل.</li>' +
        '<li>اضغط <strong>Add project</strong> ← اكتب اسم (مثلاً <span class="mono">ambulance</span>) ← <strong>Continue</strong> ← اقفل Google Analytics ← <strong>Create</strong>.</li>' +
        '<li>من القايمة الجانبية: <strong>Build ← Realtime Database ← Create Database</strong>.<br>' +
            'اختار الموقع <span class="mono">europe-west1</span> ← <strong>Start in locked mode</strong> ← Enable.</li>' +
        '<li>في تبويب <strong>Rules</strong>، امسح اللي مكتوب والصق ده بالظبط ← <strong>Publish</strong>:' +
          '<pre class="mono" style="background:var(--panel2);padding:10px;border-radius:8px;font-size:.75rem;direction:ltr;text-align:left;overflow:auto;border:1px solid var(--line)">' +
'{\n  "rules": {\n    "fleet": {\n      ".read": "auth != null",\n      ".write": "auth != null",\n      "$col": {\n        "$id": {\n          ".validate": "newData.hasChild(\'_id\')"\n        }\n      }\n    }\n  }\n}</pre></li>' +
        '<li>من القايمة: <strong>Build ← Authentication ← Get started ← Sign-in method ← Anonymous ← Enable ← Save</strong>.</li>' +
        '<li>اضغط على ⚙ جنب <strong>Project Overview</strong> ← <strong>Project settings</strong>. تحت <strong>Your apps</strong> اضغط أيقونة الويب <span class="mono">&lt;/&gt;</span> ← اكتب أي اسم ← <strong>Register app</strong>.</li>' +
        '<li>هيظهرلك كود فيه <span class="mono">apiKey</span> و <span class="mono">databaseURL</span> — انسخهم والصقهم تحت.</li>' +
      '</ol>' +
      '<div class="field"><label>databaseURL</label>' +
        '<input type="text" id="fbUrl" class="mono" dir="ltr" value="' + esc(cur.databaseURL || '') + '" placeholder="https://xxxx-default-rtdb.europe-west1.firebasedatabase.app"></div>' +
      '<div class="field"><label>apiKey</label>' +
        '<input type="text" id="fbKey" class="mono" dir="ltr" value="' + esc(cur.apiKey || '') + '" placeholder="AIzaSy..."></div>' +
      '<div id="fbMsg"></div>';

    var m = UI.modal({
      title: 'إعداد المزامنة اللحظية', size: 'wide', body: body,
      buttons: [
        { text: 'حفظ وتفعيل', cls: 'pri', keepOpen: true, onClick: function (api) {
            var url = api.body.querySelector('#fbUrl').value.trim().replace(/\/+$/, '');
            var key = api.body.querySelector('#fbKey').value.trim();
            if (!/^https:\/\/.+firebase(io|database)/.test(url)) {
              api.body.querySelector('#fbMsg').innerHTML = '<div class="note bad">الرابط شكله مش صح — لازم يبدأ بـ https ويحتوي على firebasedatabase أو firebaseio</div>';
              return false;
            }
            if (!/^AIza/.test(key)) {
              api.body.querySelector('#fbMsg').innerHTML = '<div class="note bad">الـ apiKey شكله مش صح — عادةً بيبدأ بـ AIza</div>';
              return false;
            }
            api.body.querySelector('#fbMsg').innerHTML = '<div class="note">جاري الاختبار...</div>';
            Sync.disconnect();
            Sync.token = null; Sync.refreshToken = null;
            Sync.setConfig({ databaseURL: url, apiKey: key });
            Sync.connect().then(function (ok) {
              if (ok) {
                api.body.querySelector('#fbMsg').innerHTML = '<div class="note ok">✓ تم الاتصال بنجاح! جاري رفع البيانات الحالية...</div>';
                pushEverything();
                setTimeout(function () { api.close(); render(); AMB.toast('المزامنة اشتغلت ✓', 'ok'); }, 1400);
              } else {
                api.body.querySelector('#fbMsg').innerHTML = '<div class="note bad">فشل الاتصال: ' + esc(Sync.statusMsg || 'راجع الخطوات') +
                  '<br><span class="small">أشهر سببين: نسيت تفعّل <strong>Anonymous</strong> في Authentication، أو الـ Rules مش متحفوظة.</span></div>';
              }
            });
            return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ]
    });
  }

  /* رفع كل البيانات الحالية للسحابة (أول مرة) */
  function pushEverything() {
    AMB.COLLECTIONS.forEach(function (c) {
      S.raw(c).forEach(function (r) { Sync.push(c, r); });
    });
  }

  /* ---------- رابط المسعفين ---------- */

  function showDriverLink(staffId) {
    var base = location.href.replace(/[^/]*(\?.*)?(#.*)?$/, '') + 'driver.html';
    var fb = Sync.config();
    var params = [];
    if (fb) {
      try { params.push('c=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(fb)))))); } catch (e) { }
    }
    if (staffId) params.push('s=' + encodeURIComponent(staffId));
    var url = base + (params.length ? '#' + params.join('&') : '');
    var isFile = location.protocol === 'file:';

    var body = '';
    if (isFile) {
      body += '<div class="note warn"><strong>مهم:</strong> إنت فاتح النظام من ملف على الجهاز مباشرة. ' +
        'الرابط ده مش هيفتح على موبايل المسعف، ومتصفحات الموبايل بترفض تشغيل الـ GPS إلا من موقع بـ <span class="mono">https</span>.<br><br>' +
        'الحل المجاني: ارفع الملفات على <strong>Firebase Hosting</strong> (نفس الحساب) أو <strong>Netlify Drop</strong> — ' +
        'وقتها هيبقى عندك رابط https حقيقي تبعته للمسعفين. الخطوات في ملف <span class="mono">دليل التشغيل</span> جنب النظام.</div>';
    }
    if (!fb) {
      body += '<div class="note bad">المزامنة مش مفعّلة — الرابط هيفتح بس البيانات مش هتوصلك. فعّل المزامنة الأول من الإعدادات.</div>';
    }

    body += '<div class="field"><label>الرابط' + (staffId ? ' — ' + esc(M.staffName(staffId)) : ' العام') + '</label>' +
      '<input type="text" id="_dl" class="mono" dir="ltr" value="' + esc(url) + '" readonly style="font-size:.75rem"></div>' +
      '<div class="note">الرابط ده فيه إعدادات الاتصال جوّاه — المسعف يفتحه مرة واحدة ويحفظه على الشاشة الرئيسية للموبايل، ' +
      'وبعد كده يفتحه زي أي تطبيق.</div>';

    if (!staffId) {
      var staff = S.all('staff').sort(byName);
      if (staff.length) {
        body += '<div class="field"><label>أو ابعت رابط مخصص لفرد معين (بيفتح على اسمه على طول)</label>' +
          '<div class="checks">' + staff.map(function (s) {
            return '<button class="btn sm" data-slink="' + s._id + '">' + esc(s.name) + '</button>';
          }).join('') + '</div></div>';
      }
    }

    var m = UI.modal({
      title: '📱 رابط صفحة المسعفين', size: 'wide', body: body,
      buttons: [
        { text: '📋 نسخ الرابط', cls: 'pri', keepOpen: true, onClick: function (api) {
            var inp = api.body.querySelector('#_dl');
            inp.select(); inp.setSelectionRange(0, 99999);
            var done = false;
            if (navigator.clipboard) {
              navigator.clipboard.writeText(inp.value).then(function () { AMB.toast('تم نسخ الرابط', 'ok'); }).catch(fallback);
            } else fallback();
            function fallback() { try { document.execCommand('copy'); AMB.toast('تم نسخ الرابط', 'ok'); } catch (e) { AMB.toast('انسخه يدوياً', 'warn'); } }
            return false;
          } },
        { text: '💬 إرسال بواتساب', keepOpen: true, onClick: function (api) {
            var txt = 'رابط تسجيل الحضور — افتحه من الموبايل واحفظه على الشاشة الرئيسية:\n' + api.body.querySelector('#_dl').value;
            window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
            return false;
          } },
        { text: 'فتح الصفحة هنا', keepOpen: true, onClick: function (api) {
            window.open(api.body.querySelector('#_dl').value, '_blank', 'noopener'); return false;
          } },
        { spacer: true }, { text: 'إغلاق' }
      ]
    });

    m.body.querySelectorAll('[data-slink]').forEach(function (b) {
      b.onclick = function () { m.close(); setTimeout(function () { showDriverLink(b.dataset.slink); }, 100); };
    });
  }

  /* ============================================================
     التشغيل
     ============================================================ */

  function byName(a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'ar'); }

  /* تجميع الأفراد بالوظيفة — كل وظيفة مع بعض بترتيب ROLES، وجوه كل وظيفة بالاسم */
  function byRoleThenName(a, b) {
    var ra = ROLES.indexOf(a.role); if (ra === -1) ra = ROLES.length;
    var rb = ROLES.indexOf(b.role); if (rb === -1) rb = ROLES.length;
    if (ra !== rb) return ra - rb;
    return byName(a, b);
  }

  /* ترتيب الأندية بالأولوية اليدوية — اللي مالوش ترتيب ينزل الآخر بالاسم */
  function byOrder(a, b) {
    var ao = (a.order == null) ? 99999 : Number(a.order);
    var bo = (b.order == null) ? 99999 : Number(b.order);
    if (ao !== bo) return ao - bo;
    return byName(a, b);
  }

  /* يرقّم الأندية 0،1،2... حسب ترتيبها الحالي — بيتنادى قبل أي تحريك */
  function normalizeVenueOrder() {
    var list = S.all('venues').sort(byOrder);
    var changed = [];
    list.forEach(function (v, i) { if (Number(v.order) !== i) { v.order = i; changed.push(v); } });
    if (changed.length) S.putBatch('venues', changed);
    return list;
  }

  /* تحريك نادي خطوة لفوق/لتحت، أو لأول/آخر القائمة */
  function moveVenue(id, dir) {
    var list = normalizeVenueOrder();
    var from = -1;
    for (var i = 0; i < list.length; i++) if (list[i]._id === id) { from = i; break; }
    if (from < 0) return;

    var to;
    if (dir === 'top') to = 0;
    else if (dir === 'bottom') to = list.length - 1;
    else to = from + dir;
    if (to < 0 || to >= list.length || to === from) return;

    list.splice(to, 0, list.splice(from, 1)[0]);
    var changed = [];
    list.forEach(function (v, i) { if (Number(v.order) !== i) { v.order = i; changed.push(v); } });
    if (changed.length) S.putBatch('venues', changed);
  }

  /* إفلات نادي في موضع نادٍ آخر (السحب والإفلات) */
  function dropVenue(dragId, targetId) {
    if (dragId === targetId) return;
    var list = normalizeVenueOrder();
    var from = -1, to = -1;
    list.forEach(function (v, i) {
      if (v._id === dragId) from = i;
      if (v._id === targetId) to = i;
    });
    if (from < 0 || to < 0) return;
    list.splice(to, 0, list.splice(from, 1)[0]);
    var changed = [];
    list.forEach(function (v, i) { if (Number(v.order) !== i) { v.order = i; changed.push(v); } });
    if (changed.length) S.putBatch('venues', changed);
  }

  function initTheme() {
    var t = localStorage.getItem('amb_theme');
    if (t) document.documentElement.setAttribute('data-theme', t);
    document.getElementById('btnTheme').onclick = function () {
      var cur = document.documentElement.getAttribute('data-theme');
      var next = cur === 'dark' ? 'light' : cur === 'light' ? '' : 'dark';
      if (next) { document.documentElement.setAttribute('data-theme', next); localStorage.setItem('amb_theme', next); }
      else { document.documentElement.removeAttribute('data-theme'); localStorage.removeItem('amb_theme'); }
    };
  }

  function initSyncUI() {
    var pill = document.getElementById('syncPill');
    var txt = document.getElementById('syncTxt');
    function upd(s, msg) {
      pill.dataset.s = s;
      var q = Sync.pending ? Sync.pending() : 0;
      txt.textContent = q ? '↻ بيرفع ' + q + '...'
                      : s === 'live' ? 'المزامنة مباشرة'
                      : s === 'connecting' ? 'جاري الاتصال...'
                      : s === 'error' ? '⚠ الجهاز ده غير متصل' : 'المزامنة متوقفة';
      var fs = document.getElementById('fbState');
      if (fs) fs.textContent = syncLabel(s);

      /* لافتة كبيرة فوق الشاشة — المؤشر الصغير مش كفاية لتحذير بالخطورة دي.
         لو الجهاز مش واصل، أي شغل عليه بيفضل محلي والباقي مش هيشوفه. */
      var b = document.getElementById('offlineBanner');
      var pend = Sync.pending ? Sync.pending() : 0;
      var stuck = Sync.stuckFor ? Sync.stuckFor() : 0;
      /* مانزعجش المستخدم من أول تأخيرة — الشبكة المتقطعة بتنجح من التانية.
         التحذير بيظهر بس لو السجل فضل عالق أكتر من دقيقتين. */
      /* مع WebSocket المكتبة بتحفظ الكتابة وبترفعها أول ما الشبكة ترجع،
         حتى لو الصفحة اتقفلت. فمافيش داعي نخوّف المستخدم من تأخيرة. */
      var reallyStuck = !Sync.useWS && pend && stuck > 120;
      if ((s === 'off' && !Sync.useWS) || reallyStuck) {
        if (!b) {
          b = document.createElement('div');
          b.id = 'offlineBanner';
          b.className = 'offline-banner';
          document.body.insertBefore(b, document.body.firstChild);
        }
        b.innerHTML = pend
          ? '<strong>⚠ ' + pend + ' سجل عالق من ' + Math.round(stuck / 60) + ' دقيقة</strong>' +
            '<span>النظام بيعيد المحاولة كل ١٥ ثانية لوحده وشغلك محفوظ — ' +
            'سيب الصفحة مفتوحة. لو فضل كده، جرّب شبكة تانية.</span>' +
            '<button type="button" id="retryNow">أعد المحاولة دلوقتي</button>'
          : '<strong>⚠ الجهاز ده مش متصل بقاعدة البيانات</strong>' +
            '<span>اللي تدخله هنا هيفضل على الجهاز ده لوحده — الفريق مش هيشوفه. ' +
            'اشتغل من جهاز تاني، أو جرّب شبكة تانية.</span>' +
            '<a href="nettest.html" target="_blank" rel="noopener">افحص الاتصال</a>';
        var rb = b.querySelector('#retryNow');
        if (rb) rb.onclick = function () {
          rb.textContent = 'بيحاول...'; rb.disabled = true;
          Sync.flush();
          setTimeout(function () { upd(Sync.status); }, 6000);
        };
      } else if (b) {
        b.remove();
      }
    }
    Sync.onStatus(upd);
    upd(Sync.status);
    /* ضغطة على المؤشر = تحديث فوري. أنفع بكتير من إنها تروح للإعدادات،
       خصوصاً لو حد شاكّ إن الشاشة مش محدّثة. */
    pill.onclick = function () {
      var old = txt.textContent;
      txt.textContent = '↻ بيحدّث...';
      Sync.resync && Sync.resync(true);
      setTimeout(function () { upd(Sync.status); }, 4000);
    };
    pill.title = 'اضغط للتحديث الفوري';
    pill.style.cursor = 'pointer';
  }

  document.addEventListener('DOMContentLoaded', function () {
    AMB.seedIfEmpty();
    S.pruneTracks(10);
    AMB.Audit.prune();
    var st = S.settings();
    document.getElementById('coName').textContent = st.company;
    document.title = st.company + ' — نظام إدارة الإسعاف';

    initTheme();
    initSyncUI();

    M.autoFinishExpired();
    setInterval(function () { M.autoFinishExpired(); }, 5 * 60 * 1000);

    document.querySelectorAll('#nav button').forEach(function (b) {
      b.onclick = function () { go(b.dataset.v); };
    });
    document.getElementById('btnDriverLink').onclick = function () { showDriverLink(null); };
    document.getElementById('btnCash').onclick = function () { go('cash'); };
    document.getElementById('btnLock').onclick = function () {
      if (Owner.locked()) Owner.unlock().then(function (ok) { if (ok) render(); });
      else Owner.lock();
    };

    S.onChange(function (col) {
      /* نبضات الأجهزة بتيجي كل دقيقة — نعيد الرسم بس لو الشاشة المفتوحة هي اللي بتعرضها */
      if (col === 'devices') { if (current === 'settings') render(); return; }
      if (current !== 'live') render(); else updateBadges();
    });

    if (Sync.config()) {
      /* النسخة اليومية بعد ما التحميل الأولي يهدى، وبعدين كل ٣ ساعات لو اللوحة فضلت مفتوحة */
      Promise.resolve(Sync.connect()).then(function () { setTimeout(runBackup, 20000); }, function () { });
      setInterval(runBackup, 3 * 3600000);
    }

    var h = (location.hash || '').replace('#', '');
    go(VIEWS[h] ? h : 'dash');
  });

})();
