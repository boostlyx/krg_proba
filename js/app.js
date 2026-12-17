/* Интерфейс: простой роутер по #адресу, без фреймворков (быстро на дешёвых Android). */
(function () {
  var D = window.DATA, L = window.Logic;
  // Хранилище на телефоне. Личные ключи (интересы, записи, значки) хранятся отдельно для каждого профиля.
  var PER = ['picked', 'answers', 'bookings', 'stats'];
  function raw(k, d) { try { var v = localStorage.getItem('p1_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function rawSet(k, v) { try { localStorage.setItem('p1_' + k, JSON.stringify(v)); } catch (e) {} }
  var cur = raw('cur', null);
  function pref(id) { return id ? 'u' + id + '_' : ''; }
  function key(k) { return (PER.indexOf(k) !== -1 ? pref(cur) : '') + k; }
  var store = {
    get: function (k, d) { return raw(key(k), d); },
    set: function (k, v) { rawSet(key(k), v); }
  };
  var S = {
    lang: store.get('lang', (navigator.language || '').indexOf('kk') === 0 ? 'kk' : 'ru'),
    myTrials: store.get('myTrials', []), // пробы, добавленные работодателем на этом телефоне
    cmp: { level: 0, liveWithParents: false }
  };
  function loadUser() {
    S.picked = store.get('picked', []); S.answers = store.get('answers', []); S.bookings = store.get('bookings', []);
    var me = profile(); if (me && me.type === 'org') S.org = me.org;
  }
  function profiles() { return raw('profiles', []); }
  function profile() { return profiles().filter(function (x) { return x.id === cur; })[0] || null; }
  function setCur(id) { cur = id; rawSet('cur', id); loadUser(); }
  loadUser();
  // Тема: выбор пользователя, иначе как в настройках телефона
  function theme() { return raw('theme', null) || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', theme());
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', theme() === 'dark' ? '#0b0e2a' : '#1638d6');
  }
  applyTheme();
  function save() { ['lang', 'picked', 'answers', 'bookings', 'myTrials'].forEach(function (k) { store.set(k, S[k]); }); }
  function setStatus(i, to, byUser) {
    var r = L.setBookingStatus(S.bookings[i], to, byUser);
    if (r.error) return false;
    S.bookings[i] = r; save(); return true;
  }
  function bump(k) { var s = store.get('stats', {}); s[k] = (s[k] || 0) + 1; store.set('stats', s); }

  function t(k) { return I18N[S.lang][k] != null ? I18N[S.lang][k] : I18N.ru[k]; }
  function n(o, f) { return o[f + (S.lang === 'kk' ? 'Kk' : 'Ru')] || o[S.lang] || o.ru; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(v) { return (v < 0 ? '−' : '') + Math.abs(Math.round(v)).toLocaleString('ru-RU').replace(/,/g, ' '); }
  function fmtDate(s) {
    var m = S.lang === 'kk' ? ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'] : ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    if (s === 'tbd') return t('dateTbd');
    var p = s.split('-'); return parseInt(p[2], 10) + ' ' + m[parseInt(p[1], 10) - 1];
  }
  function fill(tpl, o) { return tpl.replace(/\{(\w)\}/g, function (_, k) { return o[k] != null ? o[k] : ''; }); }
  function allTrials() { return D.trials.concat(S.myTrials); }
  function trialById(id) { return allTrials().filter(function (x) { return x.id === id; })[0]; }
  function pathById(id) { return D.paths.filter(function (x) { return x.id === id; })[0]; }
  function answerObjs() { return S.answers.map(function (i, qi) { return i == null ? null : D.questions[qi].opts[i]; }); }
  function topPaths() {
    var ans = answerObjs();
    return L.topPaths(D.paths, S.picked, ans, 3).top;
  }
  function dName(id) { var d = D.districts.filter(function (x) { return x.id === id; })[0]; return d ? d[S.lang] : id; }
  // Отзывы: тестовые из data.js + настоящие с этого телефона (общий список для всех профилей)
  function reviewsFor(trialId) {
    return raw('reviews', []).concat(D.reviews).filter(function (r) { return r.trialId === trialId; })
      .sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
  }
  function revWord(n) {
    if (S.lang !== 'ru') return t('revN');
    var m10 = n % 10, m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? 'отзыв' : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов');
  }
  function stars(n) { var h = ''; for (var i = 1; i <= 5; i++) h += i <= Math.round(n) ? '★' : '☆'; return '<span class="stars">' + h + '</span>'; }
  function today() { return new Date().toISOString().slice(0, 10); }

  var app = document.getElementById('app');

  var CITY = { krg: { ru: 'Караганда', kk: 'Қарағанды' }, ast: { ru: 'Астана', kk: 'Астана' } };
  // Единый набор линейных иконок (вместо эмодзи и символов): 24×24, обводка 2, цвет из currentColor
  function ico(d) { return '<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1.4-3.6 4.4-5.5 8-5.5s6.6 1.9 8 5.5"/>',
    home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-5.5h4V20"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    award: '<circle cx="12" cy="9" r="5.5"/><path d="M8.6 13.4 7.5 21l4.5-2.5 4.5 2.5-1.1-7.6"/>',
    repeat: '<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5v-1a5 5 0 0 1 5-5h11"/><path d="M7 21.5l-3-3 3-3"/><path d="M20 12.5v1a5 5 0 0 1-5 5H4"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>'
  };
  // Иконки интересов (тот же линейный стиль, вместо эмодзи из data.js)
  var INT_ICON = {
    it: '<rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M8.5 20h7M12 16.5V20"/>',
    tech: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/>',
    bio: '<path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.9-3 3.2-4.7 6-4.7s5.1 1.7 6 4.7"/><circle cx="16.5" cy="9" r="2.5"/><path d="M16.8 14.3c2.2.1 3.8 1.5 4.4 3.9"/>',
    creative: '<path d="M4 20l1.2-4.6L15.5 5.1a2.1 2.1 0 0 1 3 3L8.2 18.4z"/><path d="M13.5 7l3 3"/>',
    business: '<path d="M3.5 20.5h17"/><path d="M5 16l5-5 3.5 3.5L20 8"/><path d="M15 8h5v5"/>',
    hands: '<path d="M14.5 4.5a4.5 4.5 0 0 0-4.3 5.8L3.8 16.7a2 2 0 0 0 2.9 2.9l6.4-6.4a4.5 4.5 0 0 0 5.8-4.3l-2.7 2.7-2.6-.7-.7-2.6z"/>',
    eco: '<path d="M5.5 19.5c-1-8 4-14 14-15 .5 9.5-5 15-14 15z"/><path d="M5.5 19.5C8 15 11 12 15 9.5"/>',
    sport: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4z"/>',
    music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    law: '<path d="M12 3.5v17M7.5 20.5h9M5 7h14"/><path d="M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z"/>',
    agro: '<path d="M12 21v-9"/><path d="M12 12c0-4 2.5-6.5 7-6.5 0 4.5-2.5 6.5-7 6.5zM12 15.5c0-3.5-2-5.5-6-5.5 0 3.7 2 5.5 6 5.5z"/>',
    build: '<rect x="5" y="3.5" width="14" height="17" rx="1"/><path d="M9 7.5h2M13 7.5h2M9 11.5h2M13 11.5h2M10 20.5v-4h4v4"/>',
    transport: '<rect x="5" y="3.5" width="14" height="13" rx="3"/><path d="M5 10.5h14M9 20.5l-1.5-4M15 20.5l1.5-4"/>',
    media: '<rect x="3" y="6.5" width="13" height="11" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/>',
    science: '<path d="M9.5 3.5h5M10.5 3.5v6L5 18.6a1.3 1.3 0 0 0 1.1 1.9h11.8a1.3 1.3 0 0 0 1.1-1.9L13.5 9.5v-6M7.5 15h9"/>',
    tourism: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    food: '<path d="M4 9.5h13v4.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5v3M12 3.5v3"/>'
  };
  var USER_ICON = ico(ICON.user);
  var SKY = '<svg class="art" viewBox="0 0 360 170" aria-hidden="true">' +
    '<g class="stars" fill="#fff"><circle cx="30" cy="22" r="1.6"/><circle cx="96" cy="14" r="1.2"/><circle cx="214" cy="26" r="1.4"/><circle cx="330" cy="18" r="1.6"/><circle cx="150" cy="44" r="1"/></g>' +
    '<circle class="sun" cx="168" cy="64" r="24" fill="#ffcf26"/>' +
    '<defs><mask id="moonCut"><circle cx="168" cy="64" r="23" fill="#fff"/><circle cx="179" cy="56" r="19" fill="#000"/></mask></defs>' +
    '<g class="moon"><circle class="halo" cx="168" cy="64" r="34" fill="#fff4c2"/><g mask="url(#moonCut)"><circle cx="168" cy="64" r="23" fill="#fff4c2"/><circle cx="157" cy="70" r="3.2" fill="#e9d98f"/><circle cx="164" cy="80" r="2.2" fill="#e9d98f"/></g></g>' +
    '<path d="M0 170 L72 84 L150 170Z" fill="#0b2a9e"/><path d="M58 170 L124 104 L190 170Z" fill="#0d33b8"/>' +
    '<g fill="#fff"><rect x="196" y="88" width="28" height="82" rx="2"/><rect x="228" y="108" width="34" height="62" rx="2"/><rect x="302" y="96" width="44" height="74" rx="2"/></g>' +
    '<g class="win" fill="#ffcf26"><rect x="202" y="96" width="6" height="7"/><rect x="212" y="110" width="6" height="7"/><rect x="202" y="124" width="6" height="7"/><rect x="234" y="116" width="7" height="7"/><rect x="248" y="130" width="7" height="7"/><rect x="310" y="106" width="7" height="7"/><rect x="326" y="120" width="7" height="7"/><rect x="310" y="134" width="7" height="7"/></g>' +
    '<g stroke="#ffcf26" stroke-width="5" fill="none" stroke-linejoin="round"><path d="M264 170 L280 66 L296 170"/><path d="M270 126 L290 126 M273 98 L287 98"/></g>' +
    '<g class="wheel"><circle cx="280" cy="62" r="11" stroke="#ffcf26" stroke-width="4" fill="#1638d6"/><path d="M280 51 V73 M269 62 H291" stroke="#ffcf26" stroke-width="3"/></g>' +
    '</svg>';
  var CONF = function () {
    var c = ['#ffcf26', '#1fa855', '#ff6b6b', '#7f95ff', '#fff'], h = '';
    for (var i = 0; i < 18; i++) h += '<i style="left:' + (5 + i * 5.2) + '%;background:' + c[i % 5] + ';animation-delay:' + (i % 6) * 0.08 + 's"></i>';
    return '<div class="confetti" aria-hidden="true">' + h + '</div>';
  };

  function header(backTo) {
    return '<header class="top">' +
      (backTo != null ? '<a class="back" href="#' + backTo + '">' + ico(ICON.back) + t('back') + '</a>' : '<a class="logo" href="#"><span class="mark">1</span>' + t('appName') + '</a>') +
      '<span class="hr"><button class="theme" id="theme" aria-label="' + t('themeLbl') + '">' + ico(theme() === 'dark' ? ICON.sun : ICON.moon) + '</button><a class="acc' + (profile() ? ' me' : '') + '" href="#account" aria-label="' + t('profile') + '">' + (profile() ? esc(profile().nick.charAt(0).toUpperCase()) : USER_ICON) + '</a>' +
      '<span class="lang"><button data-lang="kk" class="' + (S.lang === 'kk' ? 'on' : '') + '">ҚАЗ</button><button data-lang="ru" class="' + (S.lang === 'ru' ? 'on' : '') + '">РУС</button></span></span>' +
      '</header><div class="test"><b>' + t('demoLbl') + '</b><span>' + t('testBanner') + '</span></div>';
  }

  // Заголовок шага с полоской прогресса: «Шаг 1 из 3 · Текст»
  function stepHead(key, num) {
    var parts = t(key).split(' · ');
    return '<div class="steps">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= num ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="kicker">' + esc(parts[0]) + '</div><h2>' + esc(parts[1] || '') + '</h2>';
  }

  function badge(tr) {
    if (tr.partner) return '<span class="pill okp">' + ico(ICON.check) + t('partnerBadge') + '</span>';
    return tr.verified ? '<span class="pill okp">' + ico(ICON.check) + t('verified') + '</span>' : '<span class="pill warnp">' + t('notVerified') + '</span>';
  }

  function rateLine(id) {
    var sm = L.reviewSummary(reviewsFor(id));
    return sm.n ? ' <span class="rl">★ ' + sm.avg + ' · ' + sm.n + ' ' + revWord(sm.n) + '</span>' : '';
  }
  function reviewsBlock(id) {
    var list = reviewsFor(id), sm = L.reviewSummary(list);
    if (!sm.n) return '<h3>' + t('platformReviews') + '</h3><p class="muted small">' + t('noReviews') + '</p>';
    var tagN = {}; D.reviewTags.forEach(function (x) { tagN[x.id] = x[S.lang]; });
    return '<h3>' + t('platformReviews') + '</h3><div class="rsum"><b>' + sm.avg + '</b>' + stars(sm.avg) + '<span class="muted small">' + sm.n + ' ' + revWord(sm.n) + '</span></div>' +
      '<div class="why">' + Object.keys(sm.tags).map(function (k) { return '<span>' + esc(tagN[k] || k) + ' · ' + sm.tags[k] + '</span>'; }).join('') + '</div>' +
      list.slice(0, 5).map(function (r) {
        return '<div class="card rev"><div class="row"><b>' + esc(r.nick || t('anon')) + '</b>' + stars(r.stars) + '</div>' +
          (r.text ? '<p>' + esc(r.text) + '</p>' : '') + '<div class="muted tiny">' + (r.date ? fmtDate(r.date) : '') + (r.test ? ' · TEST' : '') + '</div></div>';
      }).join('') + (list.some(function (r) { return r.test; }) ? '<p class="muted tiny">' + t('revTestNote') + '</p>' : '');
  }
  // Статус заявки: 4 шага с цветными точками. «Подтверждена организацией» — только отметка пользователя.
  function stepsRow(b) {
    var lbl = { ready: 'stReady', sent: 'stSent', confirmed: 'stConfirmed', done: 'stDone' };
    return '<ol class="ststeps" aria-label="' + t('stStepsT') + '">' + L.bookingSteps(b).map(function (x) {
      return '<li class="s-' + x.id + (x.on ? ' on' : '') + (x.current ? ' cur' : '') + '"><i>' + (x.id === 'done' && x.on ? ico(ICON.check) : '') + '</i><span>' + t(lbl[x.id]) +
        (x.id === 'confirmed' && x.on ? ' <small>(' + t('byUser') + ')</small>' : '') + '</span></li>';
    }).join('') + '</ol>';
  }
  function doneLine(tr) {
    var r = tr.done, y = r.date.split('-')[0];
    return fill(t('doneLine'), { d: fmtDate(r.date) + ' ' + y, c: r.count, g: r.grade });
  }
  function doneMini(tr) {
    if (!tr.done) return '';
    return '<div class="done-mini"><b>' + ico(ICON.check) + esc(doneLine(tr)) + '</b><q>' + esc(n(tr.done, 'short')) + '</q></div>';
  }
  function doneBlock(tr) {
    if (!tr.done) return '';
    return '<div class="card done-res"><b>' + t('doneTitle') + '</b><p>' + esc(doneLine(tr)) + '</p><p class="muted tiny">' + t('doneSep') + '</p>' +
      '<blockquote class="quote">' + esc(n(tr.done, 'quote')) + '</blockquote>' +
      '<p class="muted tiny">' + t('doneNote') + (t('doneTr') ? ' ' + t('doneTr') : '') + '</p>' +
      (tr.done.orgRu ? '<div class="lbl">' + t('doneOrg') + '</div><blockquote class="quote">' + esc(n(tr.done, 'org')) + '</blockquote>' +
        '<p class="muted tiny">' + t('doneOrgNote') + (t('doneTr') ? ' ' + t('doneTr') : '') + '</p>' : '') +
      (tr.done.nextRu ? '<p class="done-next">' + ico(ICON.check) + esc(n(tr.done, 'next')) + '</p>' : '') + '</div>';
  }
  function trialCard(r) {
    var tr = r.trial || r, next = r.next;
    return '<a class="card trial' + (tr.partner ? ' partner' : '') + '" href="#trial/' + tr.id + '">' +
      (next ? '<div class="date"><b>' + fmtDate(next).split(' ')[0] + '</b><span>' + fmtDate(next).split(' ')[1] + '</span></div>' : '') +
      '<div class="tbody"><div class="fmt f-' + tr.format + '">' + esc(D.formats[tr.format][S.lang]) + (tr.hours ? ' · ' + tr.hours + ' ' + t('hours') : '') + '</div>' +
      '<b class="org">' + esc(tr.org) + '</b>' +
      '<div class="meta">' + esc(dName(tr.district)) + (tr.partner ? ' · ' + esc(t('partnerMeta')) : '') + (tr.test ? ' · TEST' : '') + '</div>' + badge(tr) + rateLine(tr.id) + doneMini(tr) + '</div></a>';
  }

  var views = {
    '': function () {
      var b = S.bookings.length, R = D.regional.avgSalary;
      return header() +
        '<section class="hero">' + SKY + '<div class="hk">' + t('heroKicker') + '</div>' +
        '<h1>' + t('heroQ1') + '<br><span id="rot" class="rot">' + esc(t('rot')[0]) + '</span><br>' + t('heroQ2') + '</h1><p>' + t('tagline') + '</p>' +
          '<ol class="quick">' + [1, 2, 3].map(function (i) { return '<li><b>' + i + '</b>' + t('q' + i) + '</li>'; }).join('') + '</ol>' +
        '<a class="btn big yellow go" href="#interests">' + t('startBtn') + '</a>' +
        (b ? '<a class="emp mine" href="#my">' + ico(ICON.star) + t('myTrials') + ' · ' + b + '</a>' : '') +
        '<p class="note">' + t('noReg') + '</p>' +
        '<a class="emp" href="#pilot">' + t('imEmployer') + '</a>' +
        '<details class="more howbox"><summary>' + t('howMore') + '</summary><p class="what">' + t('whatIs') + '</p><ol class="how">' + [1, 2, 3].map(function (i) {
          return '<li><b>' + i + '</b><span><strong>' + t('how' + i) + '</strong><small>' + t('how' + i + 's') + '</small></span></li>';
        }).join('') + '</ol><p class="howend">' + t('howEnd') + '</p></details></section>' +
        '<div class="nums"><div><b>' + D.paths.length + '</b>' + t('nPaths') + '</div><div><b>4</b>' + t('nFormats') + '</div><div><b>0</b>' + t('nReg') + '</div></div>' +
        '<div class="fact"><div class="ftitle">' + t('factSal') + '</div>' +
        '<div class="bar reg"><span>' + t('regKrg') + '</span><i style="width:' + Math.round(R.krg / R.ast * 100) + '%"></i><b>' + money(R.krg) + ' ₸</b></div>' +
        '<div class="bar reg"><span>' + t('regAst') + '</span><i class="a" style="width:100%"></i><b>' + money(R.ast) + ' ₸</b></div>' +
        '<div class="tiny muted">' + t('factSrc') + '</div></div>' +
        '<section class="mani"><p>' + t('manifesto') + '</p><a class="btn" href="#interests">' + t('startNow') + '</a></section>' +
        '<p class="center small"><a href="#parents">' + t('parentsMode') + '</a> · <a href="#org">' + t('orgTitle') + '</a> · <a href="#about">' + t('about') + '</a></p>';
    },

    interests: function () {
      var chips = D.interests.map(function (i) {
        return '<button class="tile ' + (S.picked.indexOf(i.id) !== -1 ? 'on' : '') + '" data-pick="' + i.id + '"><span class="ic">' + (INT_ICON[i.id] ? ico(INT_ICON[i.id]) : i.icon) + '</span>' + esc(i[S.lang]) + '</button>';
      }).join('');
      // Вопрос про учёбу (индекс 2) показываем последним; индексы ответов не меняем, чтобы старые ответы не сбились
      var order = D.questions.map(function (_, i) { return i; }).filter(function (i) { return i !== 2; }).concat([2]);
      var answered = S.answers.filter(function (a) { return a != null; }).length;
      var qs = order.map(function (qi, pos) {
        var q = D.questions[qi];
        return '<div class="q' + (S.answers[qi] != null ? ' done' : '') + '"><div class="qn">' + (pos + 1) + ' / ' + D.questions.length + '</div><div class="qt">' + esc(q[S.lang]) + '</div><div class="opts">' + q.opts.map(function (o, oi) {
          return '<button class="opt ' + (S.answers[qi] === oi ? 'on' : '') + '" data-q="' + qi + '" data-o="' + oi + '">' + esc(o[S.lang]) + '</button>';
        }).join('') + '</div></div>';
      }).join('');
      return header('') + stepHead('step1', 1) + '<p class="muted">' + t('pickUpTo') + ' · ' + S.picked.length + '/3</p>' +
        '<div class="tiles">' + chips + '</div><p class="hint">' + t('qSkip') + '</p><h3>' + t('quick') + '</h3>' +
        '<div class="qbar"><i style="width:' + Math.round(answered / D.questions.length * 100) + '%"></i></div><p class="muted small">' + t('answered') + ': ' + answered + ' / ' + D.questions.length + '</p>' + qs +
        '<div class="sticky"><div id="err" class="err"></div><button class="btn big" id="go">' + t('showPaths') + '</button></div>';
    },

    paths: function () {
      if (!S.picked.length) { location.hash = '#interests'; return ''; }
      var res = L.topPaths(D.paths, S.picked, answerObjs(), 3), top = res.top;
      var names = {}; D.interests.forEach(function (i) { names[i.id] = i[S.lang]; });
      return header('interests') + stepHead('step2', 2) + '<p class="muted">' + t('pathsHint') + '</p><p class="muted small mnote">' + t('matchNote') + '</p>' +
        (top.length ? top.map(function (r, idx) {
          var p = r.path;
          return '<a class="card path" href="#path/' + p.id + '"><span class="ring" style="--p:' + r.pct + '" title="' + t('matchLbl') + '"><b>' + r.pct + '%</b></span><div class="pbody">' + (idx === 0 ? '<span class="bestm">' + t('bestMatch') + '</span>' : '') +
            '<b class="pname">' + esc(p[S.lang]) + '</b><div class="mlbl">' + t('matchLbl') + ' — ' + r.pct + '%</div>' +
            '<div class="sal"><b>' + (p.hh && p.hh.est ? '≈' : '') + money(p.krg[0]) + '</b> ' + t('perMonth') + ' <span class="muted">· ' + t('startSalary') + (p.hh && p.hh.est ? ' · ' + t('salApprox') : '') + '</span></div>' +
            '<div class="whyl">' + (r.extra ? t('whyAlso') : fill(t('whyFit'), { a: r.hits, b: S.picked.length })) + '</div>' +
            '<div class="why">' + r.why.map(function (w) { return '<span class="hit">' + ico(ICON.check) + esc(names[w]) + '</span>'; }).join('') + '</div>' +
            '</div><span class="go">›</span></a>';
        }).join('') : '<p>' + t('nothing') + '</p>') +
        (res.more.length ? '<details class="more"><summary>' + fill(t('morePaths'), { n: res.more.length }) + '</summary>' + res.more.map(function (r) {
          return '<a class="mrow" href="#path/' + r.path.id + '"><span>' + esc(r.path[S.lang]) + '</span><span class="muted small">' + r.why.map(function (w) { return esc(names[w]); }).join(', ') + ' · ' + r.pct + '%</span></a>';
        }).join('') + '</details>' : '') +
        '<p class="muted small">' + t('pathsHow') + '</p>' +
        '<a class="btn ghost" href="#trials">' + t('allTrials') + '</a>';
    },

    path: function (id) {
      var p = pathById(id); if (!p) return views['']();
      var c = L.compareCities(p, D.regional, S.cmp);
      var rows = [['grossSalary', 'gross'], ['netSalary', 'net'], ['rent', 'rent'], ['living', 'living']].map(function (r) {
        var neg = r[1] === 'rent' || r[1] === 'living' ? '−' : '';
        return '<tr><td>' + t(r[0]) + '</td><td>' + neg + money(c.krg[r[1]]) + '</td><td>' + neg + money(c.ast[r[1]]) + '</td></tr>';
      }).join('');
      function tile(k) {
        var x = c[k], better = (k === 'ast' ? c.diff > 0 : c.diff < 0);
        return '<div class="city ' + (better ? 'best' : '') + '"><div class="cname">' + CITY[k][S.lang] + '</div>' +
          '<div class="cleft ' + (x.left < 0 ? 'neg' : '') + '">' + (x.left > 0 ? '+' : '') + money(x.left) + '</div><div class="tiny">' + t('left') + ', ' + t('perMonth') + '</div></div>';
      }
      var verdict = c.diff > 0 ? t('moreInAst') + ' ' + money(c.diff) + ' ' + t('perMonth') : c.diff < 0 ? t('moreInKrg') + ' ' + money(-c.diff) + ' ' + t('perMonth') : '=';
      var trials = L.matchTrials(allTrials(), [p.id], { today: today() });
      var hh = p.hh || {}, src = D.salarySource || {};
      var salNote = fill(t('salSrc'), { s: src[S.lang] || '' }) + ' · ' + fill(t('salN'), { k: hh.krg || 0, a: hh.ast || 0 }) +
        (hh.est ? '. ' + t('salApprox').charAt(0).toUpperCase() + t('salApprox').slice(1) + ': ' + t(hh.est === 'ratio' ? 'salApproxRatio' : 'salApproxTeam') : '') + '.';
      return header('paths') + '<div class="kicker">' + t('startSalary') + ': ' + (hh.est ? '≈' : '') + money(p.krg[0]) + ' ' + t('perMonth') + (hh.est ? ' · ' + t('salApprox') : '') + '</div><h2>' + esc(p[S.lang]) + '</h2>' +
        '<div class="card soft"><div class="muted small">' + t('study') + '</div>' + esc(n(p, 'where')) + '</div>' +
        '<h3>' + t('trialsFor') + '</h3>' + (trials.length ? trials.map(trialCard).join('') : '<p class="muted">—</p>') +
        '<h3>' + t('compareTitle') + '</h3>' +
        '<div class="seg"><button data-lvl="0" class="' + (S.cmp.level ? '' : 'on') + '">' + t('start') + '</button><button data-lvl="1" class="' + (S.cmp.level ? 'on' : '') + '">' + t('after') + '</button></div>' +
        '<label class="check"><input type="checkbox" id="lwp" ' + (S.cmp.liveWithParents ? 'checked' : '') + '> ' + t('liveParents') + '</label>' +
        '<div class="cities">' + tile('krg') + tile('ast') + '</div>' +
        '<p class="verdict">' + verdict + '</p>' +
        '<a class="btn" href="#card/' + p.id + '">' + t('makeCard') + '</a>' +
        '<table class="cmp"><tr><th></th><th>' + CITY.krg[S.lang] + '</th><th>' + CITY.ast[S.lang] + '</th></tr>' + rows + '</table>' +
        '<p class="muted small">' + t('leaveOk') + '</p><p class="muted tiny">' + esc(salNote) + '</p><p class="muted tiny">' + t('calcNote') + '</p>';
    },

    trials: function () {
      var r = L.matchTrials(allTrials(), [], { today: today() });
      return header('') + '<h2>' + t('allTrials') + '</h2>' + r.map(trialCard).join('');
    },

    trial: function (id) {
      var tr = trialById(id); if (!tr) return views.trials();
      var slots = L.slotsOf(tr, today());
      if (tr.tbd && !slots.length) slots = ['tbd'];
      var paths = tr.paths.map(function (pid) { var p = pathById(pid); return p ? esc(p[S.lang]) : ''; }).join(', ');
      return header('trials') + '<div class="fmt f-' + tr.format + '">' + esc(D.formats[tr.format][S.lang]) + ' · ' + paths + '</div>' +
        '<h2>' + esc(tr.org) + (tr.test ? ' <span class="tag">TEST</span>' : '') + '</h2>' + badge(tr) + rateLine(tr.id) +
        '<div class="facts"><div><b>' + (tr.hours || '?') + '</b>' + t('hours') + '</div><div><b>' + (tr.group || '?') + '</b>' + t('groupOf') + '</div><div><b>' + tr.ageMin + '+</b>' + t('years') + '</div></div>' +
        '<div class="card"><p><b>' + t('whatYouDo') + '</b><br>' + esc(n(tr, 'do')) + '</p>' +
        '<p><b>' + t('where') + '</b><br>' + esc(tr.place) + (tr.district ? ', ' + esc(dName(tr.district)) : '') + '</p>' +
        (tr.whenRu ? '<p><b>' + t('when') + '</b><br>' + esc(n(tr, 'when')) + '</p>' : '') +
        '<p><b>' + t('supervisor') + '</b><br>' + esc(n(tr, 'supervisor')) + '</p></div>' +
        '<div class="card safe"><b>' + t('safety') + '</b><ul><li>' + t('safe1') + '</li><li>' + t('safe2') + '</li><li>' + t('safe3') + '</li><li>' + t('safe4') + '</li></ul></div>' +
        doneBlock(tr) + reviewsBlock(tr.id) +
        stepHead('step3', 3) + '<p class="hint">' + t('step3Hint') + '</p>' +
        '<form id="bk"><div class="lbl">' + t('chooseDate') + '</div><div class="chips">' + slots.map(function (s) {
          return '<label class="chip"><input type="radio" name="slot" value="' + s + '">' + fmtDate(s) + '</label>';
        }).join('') + '</div>' + (slots[0] !== 'tbd' ? '<p class="prelim">' + ico(ICON.info) + t('slotPrelim') + '</p>' : '') +
        '<label class="lbl">' + t('grade') + '<select name="grade"><option value="">—</option>' + [7, 8, 9, 10, 11, 12].map(function (g) { return '<option' + (profile() && profile().grade === g ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></label>' +
        '<label class="lbl">' + t('nick') + '<input name="nick" maxlength="20" autocomplete="off" value="' + (profile() && profile().type !== 'org' ? esc(profile().nick) : '') + '"></label>' +
        '<label class="check"><input type="checkbox" name="consent"> ' + t('consent') + '</label>' +
        '<div id="err" class="err"></div><button class="btn big" type="submit">' + t('book') + '</button></form>';
    },

    booked: function (code) {
      var b = S.bookings.filter(function (x) { return x.code === code; })[0]; if (!b) return views.my();
      var tr = trialById(b.trialId) || { org: '?', format: 'day', place: '' };
      var o = { o: tr.org, f: D.formats[tr.format][S.lang], d: fmtDate(b.slot), g: b.grade, c: b.code, p: tr.place + (tr.district ? ', ' + dName(tr.district) : '') };
      var tm = /\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}/.exec(n(tr, 'when') || '');
      var prof = (tr.paths || []).map(function (pid) { var p = pathById(pid); return p ? p[S.lang] : ''; }).filter(Boolean).join(' / ') || o.f;
      var req = L.orgRequestText(t('msgOrg'), { prof: prof, org: tr.org, date: o.d + (tm && b.slot !== 'tbd' ? ', ' + tm[0] : ''), code: b.code });
      var lk = L.requestLinks(req, tr.contact || tr.phone, siteUrl(''));
      var wp = 'https://wa.me/?text=' + encodeURIComponent(fill(t('msgParent'), o) + '\n' + t('parLink') + ' ' + siteUrl('parents'));
      var top = topPaths();
      return header('my') + '<div class="ticket"><div class="tk-top">' + t('bookedTitle') + '</div><div class="code">' + b.code + '</div>' +
        '<div class="tk-bot"><b>' + esc(tr.org) + '</b><br>' + fmtDate(b.slot) + ' · ' + esc(o.f) + '</div></div>' +
        '<a class="btn mytop" href="#my">' + ico(ICON.star) + t('myTrials') + ' · ' + S.bookings.length + '</a>' +
        (b.slot !== 'tbd' && !b.confirmedBy ? '<p class="prelim">' + ico(ICON.info) + t('slotPrelim') + '</p>' : '') +
        stepsRow(b) +
        '<p>' + t('bookedHint') + '</p>' +
        '<div class="card send"><b>' + t('sendOrgTitle') + '</b><pre class="copy" id="reqTxt">' + esc(req) + '</pre>' +
        (lk.hasContact && tr.contactRole ? '<p class="to">' + t('sendTo') + ': <b>' + t('role_' + tr.contactRole) + '</b></p>' : '') +
        '<div class="sendrow"><a class="btn tg" target="_blank" rel="noopener" data-stat="sentOrg" data-sentcode="' + b.code + '"' + (lk.tgDirect ? ' data-precopy="reqTxt"' : '') + ' href="' + esc(lk.tg) + '">Telegram</a>' +
        '<a class="btn wa" target="_blank" rel="noopener" data-stat="sentOrg" data-sentcode="' + b.code + '" href="' + esc(lk.wa) + '">WhatsApp</a></div>' +
        '<button class="btn ghost" type="button" data-copy="reqTxt" data-stat="copiedOrg">' + t('copyReq') + '</button>' +
        '<p class="muted tiny">' + t('reqPrivacy') + (lk.hasContact ? '' : ' ' + t('orgNoContact')) + (lk.tgDirect ? ' ' + t('tgPaste') : '') + '</p></div>' +
        (tr.test ? '<p class="muted tiny">' + t('orgTestNote') + '</p>' : '') +
        (tr.partner ? '<p class="muted tiny">' + t(lk.hasContact ? 'partnerNoteDirect' : 'partnerNote') + '</p>' : '') +
        '<a class="btn ghost" target="_blank" rel="noopener" data-stat="sentParent" href="' + wp + '">' + t('sendParent') + '</a>' +
        (top.length ? '<div class="card soft"><b>' + t('threePaths') + '</b><ol class="list">' + top.map(function (r) {
          return '<li><span>' + esc(r.path[S.lang]) + '</span><b>' + money(r.path.krg[0]) + ' ₸</b></li>';
        }).join('') + '</ol></div>' : '');
    },

    my: function () {
      return header('') + '<h2>' + t('myTrials') + '</h2>' + (S.bookings.length ? '<p class="hint">' + t('myHint') + '</p>' : '') + badgesRow() + (S.bookings.length ? S.bookings.map(function (b, i) {
        var tr = trialById(b.trialId) || { org: '?' }, st = b.status;
        var report = 'https://wa.me/?text=' + encodeURIComponent(fill(t('reportMsg'), { o: tr.org, c: b.code }));
        var live = st === 'sent' || st === 'confirmed';
        return '<div class="card"><div class="row"><b>' + esc(tr.org) + '</b><a class="pill" href="#booked/' + b.code + '">' + b.code + '</a></div>' +
          '<div class="muted small">' + fmtDate(b.slot) + (st === 'fail' ? ' · <span class="st-fail">' + t('statusFail') + '</span>' : '') + '</div>' +
          (b.slot !== 'tbd' && !b.confirmedBy && st !== 'done' && st !== 'fail' ? '<p class="prelim">' + ico(ICON.info) + t('slotPrelim') + '</p>' : '') +
          (st !== 'fail' ? stepsRow(b) : '') +
          (st === 'ready' ? '<div class="row"><button class="btn sm" data-sent="' + i + '">' + t('iSent') + '</button><a class="btn sm ghost" href="#booked/' + b.code + '">' + t('sendNow') + '</a></div>' : '') +
          (st === 'sent' ? '<div class="row"><button class="btn sm ghost" data-conf="' + i + '">' + ico(ICON.check) + t('orgConfirmed') + '</button></div><p class="muted tiny">' + t('confirmHint') + '</p>' : '') +
          (live ? '<div class="lbl">' + t('afterTitle') + '</div><div class="row"><button class="btn sm" data-done="' + i + '">' + t('happened') + '</button><button class="btn sm ghost" data-fail="' + i + '">' + t('notHappened') + '</button></div>' : '') +
          (st === 'done' && !b.rated ? '<a class="btn sm yellow" href="#review/' + b.code + '">★ ' + t('writeReview') + '</a>' : '') +
          (b.rated ? '<div class="ok small">★ ' + b.rated + '/5' + (b.again ? ' · ↻' : '') + '</div>' : '') +
          (st === 'done' ? '<a class="btn sm" href="#next/' + b.code + '">' + t('nextTitle') + '</a>' : '') +
          '<a class="report" target="_blank" rel="noopener" href="' + report + '">' + t('report') + '</a></div>';
      }).join('') : '<p class="muted">' + t('myEmpty') + '</p><a class="btn big" href="#interests">' + t('imStudent') + '</a>');
    },

    employer: function () {
      var me = profile();
      var f = function (name, label, type, extra) { return '<label class="lbl">' + label + '<input name="' + name + '" type="' + (type || 'text') + '" ' + (extra || '') + '></label>'; };
      var c = function (name, label) { return '<label class="check"><input type="checkbox" name="' + name + '"> ' + label + '</label>'; };
      return header('') + '<h2>' + t('empTitle') + '</h2><p class="muted">' + t('empHint') + '</p>' +
        '<a class="card menu" href="#pilot"><b>' + t('pilotTitle') + '</b><span class="muted small">' + t('pilotMore') + '</span></a>' +
        '<form id="emp">' + f('org', t('fOrg'), 'text', me && me.type === 'org' ? 'value="' + esc(me.org) + '"' : '') + f('bin', t('fBin'), 'text', 'inputmode="numeric" maxlength="12"' + (me && me.type === 'org' ? ' value="' + esc(me.bin) + '"' : '')) +
        '<label class="lbl">' + t('fFormat') + '<select name="format">' + Object.keys(D.formats).map(function (k) { return '<option value="' + k + '">' + D.formats[k][S.lang] + '</option>'; }).join('') + '</select></label>' +
        '<label class="lbl">' + t('fPath') + '<select name="path">' + D.paths.map(function (p) { return '<option value="' + p.id + '">' + esc(p[S.lang]) + '</option>'; }).join('') + '</select></label>' +
        '<div class="grid2">' + f('hours', t('fHours'), 'number', 'min="1" max="40" value="4"') + f('hoursPerDay', t('fHoursDay'), 'number', 'min="1" max="12" value="4"') +
        f('group', t('fGroup'), 'number', 'min="1" max="30" value="3"') + f('ageMin', t('fAge'), 'number', 'min="10" max="18" value="14"') + '</div>' +
        '<label class="lbl">' + t('fDistrict') + '<select name="district">' + D.districts.map(function (d) { return '<option value="' + d.id + '">' + esc(d[S.lang]) + '</option>'; }).join('') + '</select></label>' +
        f('supervisor', t('fSupervisor')) + f('place', t('fPlace')) + f('do', t('fDo')) + f('date', t('chooseDate'), 'date', 'min="' + today() + '"') +
        c('publicPlace', t('fPublic')) + c('noHazard', t('fNoHazard')) + c('daytime', t('fDaytime')) + c('noContract', t('fNoContract')) +
        '<button class="btn big" type="submit">' + t('check') + '</button></form><div id="res"></div>';
    },

    about: function () {
      var s = store.get('stats', {}), links = L.repoLinks(location.href, D.repoUrl, D.docsDir);
      var facts = D.aboutFacts.map(function (f) {
        return '<div class="afact"><b>' + esc(f.v) + '</b><span>' + esc(f[S.lang]) + '</span><small><i class="geo ' + f.geo + '">' + t('geo_' + f.geo) + '</i> ' + esc(f[S.lang === 'kk' ? 'srcKk' : 'srcRu']) + '</small></div>';
      }).join('');
      var quotes = (D.quotes || []).filter(function (q) { return q && q[S.lang]; });
      return header('') + '<div class="kicker">' + t('aboutKicker') + '</div><h2>' + t('about') + '</h2><p>' + t('aboutWhy') + '</p>' +
        '<h3>' + t('factsT') + '</h3>' + facts +
        '<div class="fact"><div class="ftitle">' + t('metricT') + '</div><p>' + t('metricText') + '</p><a class="btn sm white" href="#team">' + t('metricBtn') + '</a></div>' +
        (quotes.length ? '<section id="quotes"><h3>' + t('quotesT') + '</h3>' + quotes.map(function (q) {
          return '<blockquote class="quote">' + esc(q[S.lang]) + (q.who ? '<cite>' + esc(q.who[S.lang] || q.who.ru || '') + '</cite>' : '') + '</blockquote>';
        }).join('') + '</section>' : '') +
        '<h3>' + t('docsT') + '</h3>' + (links ? '<div class="row"><a class="btn sm ghost" target="_blank" rel="noopener" href="' + esc(links.readme) + '">' + t('readmeLink') + '</a><a class="btn sm ghost" target="_blank" rel="noopener" href="' + esc(links.interviews) + '">' + t('interviewsLink') + '</a></div>' : '<p class="muted small">' + t('docsLocal') + '</p>') +
        '<a class="card menu" href="#pilot"><b>' + t('pilotTitle') + '</b><span class="muted small">' + t('pilotMore') + '</span></a>' +
        '<h3>' + t('dataT') + '</h3><p class="small">' + t('aboutText') + '</p>' +
        '<h3>' + t('stats') + '</h3><table class="cmp">' + ['viewPaths', 'booked', 'sentOrg', 'done', 'again'].map(function (k) {
          return '<tr><td>' + k + '</td><td>' + (s[k] || 0) + '</td></tr>';
        }).join('') + '</table><button class="btn ghost" id="reset">' + t('reset') + '</button>' +
        ((D.team || []).length ? '<section id="teamlist"><h3>' + t('teamListT') + '</h3><ul class="teamlist">' + D.team.map(function (m) {
          return '<li><b>' + esc(m.name) + '</b><span>' + esc(m[S.lang] || m.ru) + '</span></li>';
        }).join('') + '</ul><p class="muted small">' + t('teamListNote') + '</p></section>' : '');
    },

    pilot: function () {
      var leads = raw('pilotLeads', []);
      return header('') + '<div class="kicker">' + t('pilotKicker') + '</div><h2>' + t('pilotTitle') + '</h2>' +
        '<p class="pilotnote">' + t('pilotHint') + '</p>' +
        '<form id="pilotf"><label class="lbl">' + t('pOrg') + '<input name="org" maxlength="80" autocomplete="organization"></label>' +
        '<label class="lbl">' + t('pShow') + '<textarea name="show" rows="3" maxlength="300" placeholder="' + esc(t('pShowPh')) + '"></textarea></label>' +
        '<label class="lbl">' + t('pDistrict') + '<select name="district">' + D.districts.map(function (d) { return '<option value="' + d.id + '">' + esc(d[S.lang]) + '</option>'; }).join('') + '</select></label>' +
        '<label class="lbl">' + t('pContact') + '<input name="contact" maxlength="60" autocomplete="tel" placeholder="' + esc(t('pContactPh')) + '"></label>' +
        '<label class="check"><input type="checkbox" name="adult"> ' + t('pAdult') + '</label>' +
        '<div id="err" class="err"></div><button class="btn big" type="submit">' + t('pSave') + '</button></form><div id="res"></div>' +
        (leads.length ? '<h3>' + t('pMine') + '</h3>' + leads.map(function (x, i) {
          return '<div class="card"><b>' + esc(x.org) + '</b><div class="muted small">' + esc(fmtDate(x.date)) + ' · ' + esc(dName(x.district)) + '</div><p class="small">' + esc(x.show) + '</p>' +
            '<div class="row"><a class="btn sm wa" target="_blank" rel="noopener" href="' + pilotWa(x) + '">' + t('pSendAgain') + '</a><button class="btn sm ghost" data-pdel="' + i + '">' + t('pDel') + '</button></div></div>';
        }).join('') : '') +
        '<p class="center small"><a href="#employer">' + t('pFull') + '</a></p>';
    }
  };


  // ===== Расширения: районы, карточка пути, родители, кабинет организации, что дальше, значки, метрика, SUS =====
  var BADGE_ICON = { explorer: ico(ICON.compass), first: ico(ICON.mail), trial1: ico(ICON.star), trial3: ico(ICON.award), again: ico(ICON.repeat) };
  function badgesRow() {
    return '<div class="badges">' + L.badges(store.get('stats', {})).map(function (b) {
      return '<div class="badge ' + (b.got ? 'got' : '') + '"><span>' + BADGE_ICON[b.id] + '</span>' + t('b_' + b.id) + '</div>';
    }).join('') + '</div>';
  }
  function pilotWa(x) { return 'https://wa.me/' + String(D.teamWa || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(L.pilotMessage(x, t('pMsg'), dName(x.district))); }
  // Копирование: clipboard API, а на старых Android — через скрытое поле
  function copyText(txt, btn) {
    var ok = function () { btn.textContent = '✓ ' + t('copiedReq'); };
    var old = function () {
      var ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (er) {} document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, old); else old();
  }
  function siteUrl(h) { return location.href.split('#')[0] + (h ? '#' + h : ''); }
  function shareLink(text, cls, label, stat) {
    return '<a class="btn ' + cls + '" target="_blank" rel="noopener" data-share="' + esc(text) + '"' + (stat ? ' data-stat="' + stat + '"' : '') +
      ' href="https://wa.me/?text=' + encodeURIComponent(text) + '">' + label + '</a>';
  }
  // Заявки всех профилей на этом телефоне (для кабинета организации в демо)
  function bookingsForOrg(org) {
    var out = [];
    [null].concat(profiles().map(function (x) { return x.id; })).forEach(function (id) {
      var k = pref(id) + 'bookings';
      raw(k, []).forEach(function (b, i) { var tr = trialById(b.trialId); if (tr && tr.org === org) out.push({ b: b, ref: k + '|' + i }); });
    });
    return out;
  }

  views.trials = function () {
    var all = L.matchTrials(allTrials(), [], { today: today() });
    var counts = {}; all.forEach(function (r) { counts[r.trial.district] = (counts[r.trial.district] || 0) + 1; });
    var list = S.dist ? all.filter(function (r) { return r.trial.district === S.dist; }) : all;
    return header('') + '<h2>' + t('allTrials') + '</h2><p class="muted">' + t('byDistrict') + '</p>' +
      '<div class="dmap">' + D.districts.map(function (d) {
        return '<button class="dist d-' + d.id + (S.dist === d.id ? ' on' : '') + '" data-dist="' + d.id + '"><b>' + (counts[d.id] || 0) + '</b>' + esc(d[S.lang]) + '</button>';
      }).join('') + '</div>' +
      (S.dist ? '<button class="btn sm ghost" data-dist="">' + t('allDistricts') + '</button>' : '') +
      list.map(trialCard).join('');
  };

  views.card = function (id) {
    var p = pathById(id); if (!p) return views['']();
    var c = L.compareCities(p, D.regional, { level: 0, liveWithParents: true });
    var c2 = L.compareCities(p, D.regional, { level: 0, liveWithParents: false });
    var text = fill(t('cardMsg'), { p: p[S.lang], s: money(p.krg[0]), a: money(p.krg[1]), k: money(c.krg.left), r: money(c2.krg.left), m: money(c.ast.left), w: n(p, 'where'), u: siteUrl('parents') });
    return header('path/' + id) + '<div class="kicker">' + t('myPath') + '</div><h2>' + esc(p[S.lang]) + '</h2>' +
      '<div class="pcard"><div class="pc-top"><span class="mark">1</span>' + t('appName') + '</div>' +
      '<div class="pc-name">' + esc(p[S.lang]) + '</div>' +
      '<div class="pc-grid"><div><span>' + t('start') + '</span><b>' + money(p.krg[0]) + ' ₸</b></div><div><span>' + t('after') + '</span><b>' + money(p.krg[1]) + ' ₸</b></div></div>' +
      '<div class="pc-cmp"><div><span>' + CITY.krg[S.lang] + ' · ' + t('withParents') + '</span><b>' + (c.krg.left > 0 ? '+' : '') + money(c.krg.left) + '</b></div>' +
      '<div><span>' + CITY.ast[S.lang] + ' · ' + t('rent') + '</span><b>' + (c.ast.left > 0 ? '+' : '') + money(c.ast.left) + '</b></div></div>' +
      '<div class="pc-where">' + t('study') + ': ' + esc(n(p, 'where')) + '</div></div>' +
      shareLink(text, 'big wa', t('shareFamily'), 'sharedCard') +
      '<a class="btn ghost" href="#parents">' + t('parentsMode') + '</a>' +
      '<p class="muted tiny">' + t('calcNote') + '</p>';
  };

  views.parents = function () {
    var R = D.regional.avgSalary, top = topPaths();
    return header('') + '<div class="kicker">' + t('forParents') + '</div><h2>' + t('parTitle') + '</h2><p>' + t('parIntro') + '</p>' +
      '<div class="card safe"><b>' + t('parSafeTitle') + '</b><ul><li>' + t('safe1') + '</li><li>' + t('safe2') + '</li><li>' + t('safe3') + '</li><li>' + t('parConsent') + '</li><li>' + t('safe4') + '</li></ul></div>' +
      '<div class="fact"><div class="ftitle">' + t('factSal') + '</div>' +
      '<div class="bar reg"><span>' + t('regKrg') + '</span><i style="width:' + Math.round(R.krg / R.ast * 100) + '%"></i><b>' + money(R.krg) + ' ₸</b></div>' +
      '<div class="bar reg"><span>' + t('regAst') + '</span><i class="a" style="width:100%"></i><b>' + money(R.ast) + ' ₸</b></div>' +
      '<div class="tiny muted">' + t('factSrc') + '</div></div>' +
      (top.length ? '<h3>' + t('parChild') + '</h3>' + top.map(function (r) {
        var c = L.compareCities(r.path, D.regional, { liveWithParents: true });
        return '<a class="card row" href="#card/' + r.path.id + '"><b>' + esc(r.path[S.lang]) + '</b><span>' + money(r.path.krg[0]) + ' ₸ · ' + t('left') + ' ' + money(c.krg.left) + '</span></a>';
      }).join('') : '') +
      '<h3>' + t('parHelp') + '</h3><ol class="how"><li><b>1</b>' + t('parH1') + '</li><li><b>2</b>' + t('parH2') + '</li><li><b>3</b>' + t('parH3') + '</li></ol>' +
      '<p class="muted small">' + t('aboutText') + '</p>';
  };

  views.org = function () {
    var orgs = []; allTrials().forEach(function (tr) { if (orgs.indexOf(tr.org) === -1) orgs.push(tr.org); });
    var me = profile(); if (me && me.type === 'org' && orgs.indexOf(me.org) === -1) orgs.unshift(me.org);
    var withB = orgs.filter(function (o) { return bookingsForOrg(o).length; })[0];
    var org = S.org || withB || orgs[0], list = bookingsForOrg(org);
    var st = { new: 0, confirmed: 0, came: 0, invited: 0 };
    list.forEach(function (r) { st[r.b.orgStatus || 'new']++; });
    return header('more') + '<div class="kicker">' + t('orgKicker') + '</div><h2>' + t('orgTitle') + '</h2><p class="test">' + t('orgDemo') + '</p>' +
      '<label class="lbl">' + t('fOrg') + '<select id="orgSel">' + orgs.map(function (o) { return '<option' + (o === org ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>' +
      '<div class="facts four">' + ['new', 'confirmed', 'came', 'invited'].map(function (k) { return '<div><b>' + st[k] + '</b>' + t('os_' + k) + '</div>'; }).join('') + '</div>' +
      (list.length ? list.map(function (r) {
        var b = r.b, i = r.ref, s = b.orgStatus || 'new';
        return '<div class="card"><div class="row"><b>' + b.code + '</b><span class="pill os-' + s + '">' + t('os_' + s) + '</span></div>' +
          '<div class="muted small">' + fmtDate(b.slot) + ' · ' + t('grade') + ' ' + b.grade + (b.nick ? ' · ' + esc(b.nick) : '') + '</div>' +
          '<div class="row">' + (s === 'new' ? '<button class="btn sm" data-os="' + i + ':confirmed">' + t('oa_confirm') + '</button>' : '') +
          (s === 'confirmed' ? '<button class="btn sm" data-os="' + i + ':came">' + t('oa_came') + '</button>' : '') +
          (s === 'came' ? '<button class="btn sm yellow" data-os="' + i + ':invited">' + t('oa_invite') + '</button>' : '') + '</div></div>';
      }).join('') : '<p class="muted">' + t('orgEmpty') + '</p>') +
      '<p class="muted tiny">' + t('orgPrivacy') + '</p><a class="btn ghost" href="#employer">' + t('imEmployer') + '</a>';
  };

  views.next = function (code) {
    var b = S.bookings.filter(function (x) { return x.code === code; })[0]; if (!b) return views.my();
    var tr = trialById(b.trialId) || { paths: [] }, p = pathById(tr.paths[0]) || D.paths[0];
    b.steps = b.steps || [];
    var done = b.steps.filter(Boolean).length;
    return header('my') + '<div class="kicker">' + esc(tr.org || '') + '</div><h2>' + t('nextTitle') + '</h2>' +
      '<div class="steps">' + D.nextSteps.map(function (_, i) { return '<i class="' + (b.steps[i] ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<p class="muted">' + done + ' / ' + D.nextSteps.length + '</p>' +
      D.nextSteps.map(function (s, i) {
        return '<label class="card check step"><input type="checkbox" data-step="' + S.bookings.indexOf(b) + ':' + i + '"' + (b.steps[i] ? ' checked' : '') + '> ' + esc(n(s, '').replace('{where}', n(p, 'where'))) + '</label>';
      }).join('') +
      '<a class="btn" href="#card/' + p.id + '">' + t('myPath') + ': ' + esc(p[S.lang]) + '</a>' +
      '<a class="btn ghost" href="#trials">' + t('anotherTrial') + '</a>';
  };

  views.account = function () {
    var me = profile(), list = profiles();
    if (me) {
      var st = store.get('stats', {});
      return header('') + '<div class="kicker">' + t('profile') + '</div>' +
        '<div class="pcard prof"><div class="pc-top"><span class="ava">' + esc(me.nick.charAt(0).toUpperCase()) + '</span>' + esc(me.nick) + '</div>' +
        '<div class="pc-name">' + (me.type === 'org' ? esc(me.org) : t('grade') + ' ' + me.grade) + '</div>' +
        (me.type === 'org' ? '<div class="pc-where">БИН ' + esc(me.bin) + '</div>' :
          '<div class="pc-grid"><div><span>' + t('k_booked') + '</span><b>' + (st.booked || 0) + '</b></div><div><span>' + t('k_done') + '</span><b>' + (st.done || 0) + '</b></div></div>') + '</div>' +
        (me.type === 'org' ? '<a class="btn big" href="#org">' + t('orgTitle') + '</a><a class="btn ghost" href="#employer">' + t('imEmployer') + '</a>' :
          badgesRow() + '<a class="btn big" href="#my">' + t('myTrials') + '</a><a class="btn ghost" href="#interests">' + t('imStudent') + '</a>') +
        '<p class="muted tiny">' + t('privNote') + '</p>' +
        '<div class="row"><button class="btn sm ghost" id="logout">' + t('logout') + '</button>' +
        (S.delAsk ? '<button class="btn sm danger" id="delYes">' + t('delSure') + '</button>' : '<button class="btn sm ghost" id="delProf">' + t('delProfile') + '</button>') + '</div>';
    }
    var tab = S.accTab || (list.length ? 'login' : 'reg');
    var f = function (name, label, type, extra) { return '<label class="lbl">' + label + '<input name="' + name + '" type="' + (type || 'text') + '" ' + (extra || '') + '></label>'; };
    // Поле пароля с кнопкой «Показать»
    var pw = function (name, label, ac, extra) {
      return '<label class="lbl">' + label + '<span class="pw"><input name="' + name + '" type="password" maxlength="64" autocomplete="' + ac + '"' + (extra || '') + '>' +
        '<button type="button" class="pwshow" data-show="' + name + '" aria-pressed="false">' + t('showPw') + '</button></span></label>';
    };
    var pin = pw('pin', t('pinLbl'), 'new-password') + pw('pin2', t('pin2Lbl'), 'new-password');
    var body;
    if (tab === 'login') {
      body = list.length ? '<form id="login"><label class="lbl">' + t('whoAreYou') + '<select name="pid">' + list.map(function (x) {
          return '<option value="' + esc(x.id) + '">' + esc(x.nick) + (x.type === 'org' ? ' · ' + esc(x.org) : '') + '</option>';
        }).join('') + '</select></label>' + pw('pin', t('pinLoginLbl'), 'current-password') +
        '<div id="err" class="err"></div><button class="btn big" type="submit">' + t('login') + '</button></form>' : '<p class="muted">' + t('noProfiles') + '</p>';
    } else if (tab === 'reg') {
      body = '<form id="reg" data-type="student">' + f('nick', t('nickLbl'), 'text', 'maxlength="20" autocomplete="off"') +
        '<label class="lbl">' + t('grade') + '<select name="grade"><option value="">—</option>' + [7, 8, 9, 10, 11, 12].map(function (g) { return '<option>' + g + '</option>'; }).join('') + '</select></label>' +
        pin + '<label class="check"><input type="checkbox" name="consent"> ' + t('consent') + '</label>' +
        '<div id="err" class="err"></div><button class="btn big" type="submit">' + t('register') + '</button></form>';
    } else {
      body = '<form id="reg" data-type="org">' + f('org', t('fOrg')) + f('bin', t('fBin'), 'text', 'inputmode="numeric" maxlength="12"') +
        f('nick', t('loginLbl'), 'text', 'maxlength="20" autocomplete="off"') + pin +
        '<div id="err" class="err"></div><button class="btn big" type="submit">' + t('register') + '</button></form>';
    }
    return header('') + '<div class="kicker">' + t('profile') + '</div><h2>' + t('accTitle') + '</h2><p class="muted">' + t('accHint') + '</p>' +
      '<div class="seg three">' + [['login', 'login'], ['reg', 'regStudent'], ['org', 'regOrg']].map(function (x) {
        return '<button data-acc="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + t(x[1]) + '</button>';
      }).join('') + '</div>' + body +
      '<div class="card safe small"><b>' + t('privTitle') + '</b><ul><li>' + t('priv1') + '</li><li>' + t('priv2') + '</li><li>' + t('priv3') + '</li></ul></div>';
  };

  views.review = function (code) {
    var b = S.bookings.filter(function (x) { return x.code === code; })[0]; if (!b) return views.my();
    var tr = trialById(b.trialId) || { org: '?' };
    return header('my') + '<div class="kicker">' + esc(tr.org) + '</div><h2>' + t('writeReview') + '</h2>' +
      '<form id="revf" data-code="' + esc(code) + '"><div class="lbl">' + t('rate') + '</div><div class="starpick">' + [5, 4, 3, 2, 1].map(function (v) {
        return '<label><input type="radio" name="stars" value="' + v + '"><span>★</span></label>';
      }).join('') + '</div>' +
      '<div class="lbl">' + t('revTagsLbl') + '</div><div class="chips">' + D.reviewTags.map(function (x) {
        return '<label class="chip"><input type="checkbox" name="tag" value="' + x.id + '">' + esc(x[S.lang]) + '</label>';
      }).join('') + '</div>' +
      '<label class="lbl">' + t('revText') + '<textarea name="text" maxlength="200" rows="4" id="revText"></textarea></label><div class="muted tiny"><span id="revCnt">0</span>/200 · ' + t('revRules') + '</div>' +
      '<label class="lbl">' + t('nick') + '<input name="nick" maxlength="20" value="' + esc(b.nick || (profile() && profile().type !== 'org' ? profile().nick : '')) + '"></label>' +
      '<div id="err" class="err"></div><button class="btn big" type="submit">' + t('publish') + '</button></form>' +
      '<p class="muted tiny">' + t('revPrivacy') + '</p>';
  };

  views.more = function () {
    var items = [['pilot', 'pilotTitle', 'pilotMore'], ['org', 'orgTitle', 'orgKicker'], ['employer', 'imEmployer', 'empHint'], ['parents', 'parentsMode', 'parIntroShort'], ['team', 'teamTitle', 'teamHint'], ['sus', 'susTitle', 'susHint'], ['about', 'about', 'aboutKicker']];
    return header('') + '<h2>' + t('more') + '</h2>' + items.map(function (x) {
      return '<a class="card menu" href="#' + x[0] + '"><b>' + t(x[1]) + '</b><span class="muted small">' + t(x[2]) + '</span></a>';
    }).join('');
  };

  views.team = function () {
    var s = store.get('stats', {}), m = L.metricSummary(store.get('metric', [])), sus = store.get('susRes', []);
    var avg = sus.length ? Math.round(sus.reduce(function (a, x) { return a + x; }, 0) / sus.length * 10) / 10 : null;
    function bar(lbl, x) {
      return '<div class="bar"><span>' + lbl + '</span><i style="width:' + (x.pct || 0) + '%"></i><b>' + (x.pct == null ? '—' : x.pct + '%') + ' <small>(' + x.ok + '/' + x.n + ')</small></b></div>';
    }
    var summary = fill(t('teamCopy'), { a: m.pre.pct == null ? '—' : m.pre.pct + '% (' + m.pre.ok + '/' + m.pre.n + ')', b: m.post.pct == null ? '—' : m.post.pct + '% (' + m.post.ok + '/' + m.post.n + ')', c: s.booked || 0, d: s.done || 0, e: s.invited || 0, f: avg == null ? '—' : avg + ' (N=' + sus.length + ')', g: (function () { var r = L.reviewSummary(raw('reviews', [])); return r.n ? r.n + ', ★ ' + r.avg : '0'; })() });
    return header('more') + '<div class="kicker">' + t('teamKicker') + '</div><h2>' + t('teamTitle') + '</h2><p class="muted">' + t('teamHint') + '</p>' +
      '<div class="fact"><div class="ftitle">' + t('metricName') + '</div>' + bar(t('before'), m.pre) + bar(t('after2'), m.post) + '</div>' +
      '<div class="row"><a class="btn sm" href="#quiz/pre">' + t('measurePre') + '</a><a class="btn sm" href="#quiz/post">' + t('measurePost') + '</a></div>' +
      '<div class="facts four"><div><b>' + (s.booked || 0) + '</b>' + t('k_booked') + '</div><div><b>' + (s.done || 0) + '</b>' + t('k_done') + '</div><div><b>' + (s.invited || 0) + '</b>' + t('k_inv') + '</div><div><b>' + (avg == null ? '—' : avg) + '</b>SUS</div></div>' +
      (function () { var rs = L.reviewSummary(raw('reviews', [])), ag = rs.tags.again || 0;
        return '<div class="facts four"><div><b>' + rs.n + '</b>' + t('revN') + '</div><div><b>' + (rs.avg == null ? '—' : rs.avg) + '</b>★</div><div><b>' + (rs.n ? Math.round(ag / rs.n * 100) + '%' : '—') + '</b>' + t('wantAgainShort') + '</div><div><b>' + (rs.tags.safe || 0) + '</b>' + t('safeShort') + '</div></div>'; })() +
      '<a class="btn ghost" href="#sus">' + t('susTitle') + '</a>' +
      '<h3>' + t('forReadme') + '</h3><pre class="copy" id="copyTxt">' + esc(summary) + '</pre><button class="btn sm" id="copyBtn">' + t('copy') + '</button>' +
      '<button class="btn sm ghost" id="clearTeam">' + t('clearTeam') + '</button>';
  };

  views.quiz = function (phase) {
    phase = phase === 'post' ? 'post' : 'pre';
    return header('team') + '<div class="kicker">' + t(phase === 'pre' ? 'measurePre' : 'measurePost') + '</div><h2>' + t('quizQ') + '</h2><p class="muted">' + t('quizHint') + '</p>' +
      '<form id="quiz" data-phase="' + phase + '">' + [1, 2, 3].map(function (i) {
        return '<label class="lbl">' + i + '.<input name="l' + i + '" autocomplete="off" placeholder="' + t('quizPh') + '"></label>';
      }).join('') + '<button class="btn big" type="submit">' + t('save') + '</button></form><div id="res"></div>';
  };

  views.sus = function () {
    return header('more') + '<div class="kicker">SUS</div><h2>' + t('susTitle') + '</h2><p class="muted">' + t('susHint') + '</p>' +
      '<form id="susf">' + D.sus.map(function (q, i) {
        return '<div class="q"><div class="qt">' + (i + 1) + '. ' + esc(q[S.lang]) + '</div><div class="scale">' + [1, 2, 3, 4, 5].map(function (v) {
          return '<label class="chip"><input type="radio" name="q' + i + '" value="' + v + '">' + v + '</label>';
        }).join('') + '</div></div>';
      }).join('') + '<p class="muted tiny">1 — ' + t('disagree') + ', 5 — ' + t('agree') + '</p><div id="err" class="err"></div><button class="btn big" type="submit">' + t('save') + '</button></form>';
  };


  var rotT, lastRoute = null;
  function render() {
    var h = location.hash.replace(/^#\/?/, '').split('/');
    // Анимация появления только при переходе на новый экран, не при каждом нажатии
    var route = h.join('/'); app.classList.toggle('still', route === lastRoute); lastRoute = route;
    var v = views[h[0]] || views[''];
    var tab = { '': '', interests: '', paths: '', path: '', card: '', trials: 'trials', trial: 'trials', my: 'my', booked: 'my', next: 'my', review: 'my', account: 'account' }[h[0]];
    if (tab == null) tab = 'more';
    app.innerHTML = v(h[1] ? decodeURIComponent(h[1]) : undefined) +
      '<nav class="tabs">' + [['', ICON.home, 'tHome'], ['trials', ICON.search, 'tTrials'], ['my', ICON.star, 'tMy'], ['account', ICON.user, 'profile'], ['more', ICON.menu, 'more']].map(function (x) {
        return '<a href="#' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '"><span>' + ico(x[1]) + '</span>' + t(x[2]) + '</a>';
      }).join('') + '</nav>';
    document.documentElement.lang = S.lang;
    if (h[0] === 'paths') bump('viewPaths');
    clearInterval(rotT);
    var rot = document.getElementById('rot');
    if (rot && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var ri = 0;
      rotT = setInterval(function () {
        var words = t('rot'); ri = (ri + 1) % words.length;
        rot.classList.remove('in'); void rot.offsetWidth;
        rot.textContent = words[ri]; rot.classList.add('in');
      }, 3000);
    }
    window.scrollTo(0, 0);
  }

  // Обработка кликов (один обработчик на всё приложение)
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-show],#theme,[data-acc],#logout,#delProf,#delYes,[data-dist],[data-os],[data-share],#copyBtn,#clearTeam,[data-lang],[data-pick],[data-q],[data-lvl],[data-done],[data-fail],[data-sent],[data-conf],[data-rate],[data-stat],[data-copy],#go,#reset,[data-pdel]');
    if (!el) return;
    var d = el.dataset;
    if (el.id === 'theme') { rawSet('theme', theme() === 'dark' ? 'light' : 'dark'); var de = document.documentElement; if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { de.classList.add('tsw'); clearTimeout(S.tswT); S.tswT = setTimeout(function () { de.classList.remove('tsw'); }, 1600); } applyTheme(); var y = window.scrollY; render(); window.scrollTo(0, y); return; }
    if (d.acc) { S.accTab = d.acc; render(); return; }
    if (d.show) { var inp = el.parentNode.querySelector('input'), vis = inp.type === 'password'; inp.type = vis ? 'text' : 'password'; el.textContent = t(vis ? 'hidePw' : 'showPw'); el.setAttribute('aria-pressed', vis ? 'true' : 'false'); return; }
    if (el.id === 'logout') { setCur(null); S.delAsk = false; location.hash = '#account'; render(); return; }
    if (el.id === 'delProf') { S.delAsk = true; render(); return; }
    if (el.id === 'delYes') {
      PER.forEach(function (k) { try { localStorage.removeItem('p1_' + pref(cur) + k); } catch (er) {} });
      rawSet('profiles', profiles().filter(function (x) { return x.id !== cur; }));
      S.delAsk = false; setCur(null); render(); return;
    }
    if (d.pdel != null) { var pl = raw('pilotLeads', []); pl.splice(+d.pdel, 1); rawSet('pilotLeads', pl); render(); return; }
    if (d.dist != null) { S.dist = d.dist; render(); return; }
    if (d.os) {
      var q = d.os.split(':'), rf = q[0].split('|'), arr = raw(rf[0], []);
      arr[+rf[1]].orgStatus = q[1]; rawSet(rf[0], arr); if (q[1] === 'invited') bump('invited');
      loadUser(); render(); return;
    }
    if (d.share != null && navigator.share) { e.preventDefault(); navigator.share({ text: d.share }).catch(function () {}); if (d.stat) bump(d.stat); return; }
    if (d.sentcode) { S.bookings.forEach(function (x, j) { if (x.code === d.sentcode && x.status === 'ready') setStatus(j, 'sent'); }); }
    if (d.precopy) { try { navigator.clipboard.writeText(document.getElementById(d.precopy).textContent).catch(function () {}); } catch (er) {} }
    if (d.copy) { copyText(document.getElementById(d.copy).textContent, el); if (d.stat) bump(d.stat); return; }
    if (el.id === 'copyBtn') { try { navigator.clipboard.writeText(document.getElementById('copyTxt').textContent); el.textContent = '✓'; } catch (er) {} return; }
    if (el.id === 'clearTeam') { store.set('metric', []); store.set('susRes', []); render(); return; }
    if (d.lang) { S.lang = d.lang; save(); render(); }
    else if (d.pick) {
      var i = S.picked.indexOf(d.pick);
      if (i !== -1) S.picked.splice(i, 1); else if (S.picked.length < 3) S.picked.push(d.pick);
      save(); var y2 = window.scrollY; render(); window.scrollTo(0, y2);
    } else if (d.q != null) { S.answers[+d.q] = S.answers[+d.q] === +d.o ? null : +d.o; save(); var y = window.scrollY; render(); window.scrollTo(0, y); }
    else if (d.lvl != null) { S.cmp.level = +d.lvl; render(); }
    else if (d.done != null) { if (setStatus(+d.done, 'done')) bump('done'); render(); }
    else if (d.fail != null) { setStatus(+d.fail, 'fail'); render(); }
    else if (d.sent != null) { setStatus(+d.sent, 'sent'); render(); }
    else if (d.conf != null) { setStatus(+d.conf, 'confirmed', true); render(); }
    else if (d.rate) { var p = d.rate.split(':'); S.bookings[+p[0]].rated = +p[1]; save(); render(); }
    else if (d.stat) { bump(d.stat); }
    else if (el.id === 'go') {
      if (!S.picked.length) { document.getElementById('err').textContent = t('pickOne'); return; }
      location.hash = '#paths';
    } else if (el.id === 'reset') {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('p1_') === 0) localStorage.removeItem(k); });
      location.hash = ''; location.reload();
    }
  });

  app.addEventListener('input', function (e) {
    if (e.target.id === 'revText') document.getElementById('revCnt').textContent = e.target.value.length;
  });
  app.addEventListener('change', function (e) {
    if (e.target.id === 'orgSel') { S.org = e.target.value; render(); return; }
    if (e.target.dataset && e.target.dataset.step) {
      var sp = e.target.dataset.step.split(':'), bb = S.bookings[+sp[0]]; bb.steps = bb.steps || []; bb.steps[+sp[1]] = e.target.checked; save(); render(); return;
    }
    if (e.target.id === 'lwp') { S.cmp.liveWithParents = e.target.checked; render(); }
    if (e.target.dataset && e.target.dataset.again != null) {
      var b = S.bookings[+e.target.dataset.again]; b.again = e.target.checked; if (b.again) bump('again'); save();
    }
  });

  app.addEventListener('submit', function (e) {
    e.preventDefault();
    var fm = e.target, fd = new FormData(fm);
    if (fm.id === 'pilotf') {
      var pf = { org: fd.get('org'), show: fd.get('show'), contact: fd.get('contact'), district: fd.get('district'), adult: !!fd.get('adult') };
      var pe = L.checkPilotLead(pf);
      if (pe.length) { document.getElementById('err').innerHTML = pe.map(function (k) { return t('pErr')[k]; }).join('<br>'); return; }
      var lead = L.makePilotLead(pf), pls = raw('pilotLeads', []); pls.unshift(lead); rawSet('pilotLeads', pls); bump('pilotLeads');
      render();
      document.getElementById('res').innerHTML = '<p class="ok">' + ico(ICON.check) + t('pSaved') + '</p><pre class="copy">' + esc(L.pilotMessage(lead, t('pMsg'), dName(lead.district))) + '</pre>' +
        '<a class="btn big wa" target="_blank" rel="noopener" href="' + pilotWa(lead) + '">' + t('pSend') + '</a><p class="muted tiny">' + t('pSendNote') + '</p>';
      document.getElementById('res').scrollIntoView(); return;
    }
    if (fm.id === 'revf') {
      var rv = { stars: +fd.get('stars') || 0, text: (fd.get('text') || '').trim(), tags: fd.getAll('tag') };
      var re = L.checkReview(rv);
      if (re.length) { document.getElementById('err').innerHTML = re.map(function (k) { return t('rev_' + k); }).join('<br>'); return; }
      var bi = -1; S.bookings.forEach(function (x, i) { if (x.code === fm.dataset.code) bi = i; });
      var bk = S.bookings[bi];
      var nk = (fd.get('nick') || '').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 20);
      var all = raw('reviews', []); all.push({ trialId: bk.trialId, code: bk.code, nick: nk, stars: rv.stars, tags: rv.tags, text: rv.text, date: today() });
      rawSet('reviews', all);
      bk.rated = rv.stars; if (rv.tags.indexOf('again') !== -1 && !bk.again) { bk.again = true; bump('again'); }
      bump('reviews'); save();
      location.hash = '#trial/' + bk.trialId; return;
    }
    if (fm.id === 'reg') {
      var type = fm.dataset.type === 'org' ? 'org' : 'student';
      var f = { type: type, nick: (fd.get('nick') || '').trim(), pin: fd.get('pin'), pin2: fd.get('pin2'), grade: fd.get('grade'), consent: !!fd.get('consent'), org: fd.get('org'), bin: (fd.get('bin') || '').trim() };
      var errs = L.validateProfile(f, profiles().map(function (x) { return x.nick; }));
      if (errs.length) { document.getElementById('err').innerHTML = errs.map(function (k) { return t('reg_' + k); }).join('<br>'); return; }
      var salt = Math.random().toString(36).slice(2, 10), id = Date.now().toString(36);
      try { var rnd = new Uint8Array(12); crypto.getRandomValues(rnd); salt = Array.prototype.map.call(rnd, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); } catch (er) {}
      var pr = { id: id, type: type, nick: f.nick, salt: salt, hash: L.hashPin(f.pin, salt), created: today() };
      if (type === 'org') { pr.org = f.org.trim(); pr.bin = f.bin; } else pr.grade = parseInt(f.grade, 10);
      rawSet('profiles', profiles().concat([pr]));
      // Данные гостя переходят в новый профиль школьника
      if (type === 'student') PER.forEach(function (k) { var v = raw(k, null); if (v != null) rawSet(pref(id) + k, v); });
      setCur(id); S.accTab = null;
      location.hash = type === 'org' ? '#org' : (S.bookings.length ? '#my' : '#interests'); render(); return;
    }
    if (fm.id === 'login') {
      var pr2 = profiles().filter(function (x) { return x.id === fd.get('pid'); })[0];
      if (!pr2 || L.hashPin(fd.get('pin') || '', pr2.salt) !== pr2.hash) { document.getElementById('err').textContent = t('badPin'); return; }
      setCur(pr2.id); location.hash = pr2.type === 'org' ? '#org' : '#my'; render(); return;
    }
    if (fm.id === 'quiz') {
      var named = L.countNamedPaths([fd.get('l1'), fd.get('l2'), fd.get('l3')]);
      var mt = store.get('metric', []); mt.push({ phase: fm.dataset.phase, named: named, date: today() }); store.set('metric', mt);
      fm.reset();
      document.getElementById('res').innerHTML = '<div class="card soft"><b>' + fill(t('quizSaved'), { n: named }) + '</b></div><a class="btn" href="#team">' + t('teamTitle') + '</a>';
      return;
    }
    if (fm.id === 'susf') {
      var ans = D.sus.map(function (_, i) { return +fd.get('q' + i); }), sc = L.susScore(ans);
      if (sc == null) { document.getElementById('err').textContent = t('susAll'); return; }
      var sr = store.get('susRes', []); sr.push(sc); store.set('susRes', sr);
      app.innerHTML = header('team') + '<div class="ticket"><div class="tk-top">SUS</div><div class="code">' + sc + '</div><div class="tk-bot">' + t('susThanks') + '</div></div><a class="btn" href="#sus">' + t('susNext') + '</a><a class="btn ghost" href="#team">' + t('teamTitle') + '</a>';
      window.scrollTo(0, 0); return;
    }
    if (fm.id === 'bk') {
      var id = location.hash.split('/')[1], tr = trialById(id);
      var res = L.makeBooking(tr, fd.get('slot'), { grade: fd.get('grade'), nick: fd.get('nick'), consent: !!fd.get('consent') });
      if (res.error) { document.getElementById('err').textContent = t({ consent: 'errConsent', slot: 'errSlot', grade: 'errGrade' }[res.error]); return; }
      S.bookings.unshift(res); bump('booked'); save();
      location.hash = '#booked/' + res.code;
    }
    if (fm.id === 'emp') {
      var form = {
        org: fd.get('org'), bin: (fd.get('bin') || '').trim(), format: fd.get('format'), supervisor: fd.get('supervisor'),
        hours: +fd.get('hours'), hoursPerDay: +fd.get('hoursPerDay'), group: +fd.get('group'), ageMin: +fd.get('ageMin'),
        publicPlace: !!fd.get('publicPlace'), noHazard: !!fd.get('noHazard'), daytime: !!fd.get('daytime'), noContract: !!fd.get('noContract')
      };
      var chk = L.checkTrialSafety(form), out = document.getElementById('res');
      if (!chk.ok) {
        out.innerHTML = '<div class="card errbox"><ul>' + chk.issues.map(function (k) { return '<li>' + t('issues')[k] + '</li>'; }).join('') + '</ul></div>';
        out.scrollIntoView(); return;
      }
      var date = fd.get('date') || today();
      var trial = { id: 'u' + Date.now(), test: false, org: form.org, paths: [fd.get('path')], format: form.format, hours: form.hours, group: form.group,
        ageMin: form.ageMin, district: fd.get('district') || 'center', place: fd.get('place') || '—', verified: false, supervisorRu: form.supervisor, supervisorKk: form.supervisor,
        doRu: fd.get('do') || '—', doKk: fd.get('do') || '—', slots: [date] };
      S.myTrials.push(trial); save();
      var msg = 'Новая проба на модерацию:\n' + JSON.stringify({ org: form.org, bin: form.bin, format: form.format, hours: form.hours, date: date }, null, 1);
      out.innerHTML = '<p class="ok">' + ico(ICON.check) + t('passOk') + '</p>' + trialCard({ trial: trial, next: date }) +
        '<a class="btn big" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '">' + t('sendModeration') + '</a>' +
        '<p class="muted tiny">' + t('moderationNote') + '</p>';
      out.scrollIntoView();
    }
  });

  window.addEventListener('hashchange', render);
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
