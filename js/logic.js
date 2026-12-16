/* Собственная логика продукта: подбор путей, подбор проб, сравнение денег,
 * проверка безопасности пробы, запись без лишних персональных данных.
 * Чистые функции: работают и в браузере, и в Node (для тестов).
 */
(function (root) {
  // 1. Подбор профессий.
  //    Главное — выбранные интересы: профессия попадает в список, только если
  //    совпал хотя бы один интерес. Чем больше интересов совпало, тем выше.
  //    Ответы на быстрые вопросы и учёба только уточняют порядок внутри
  //    одинакового числа совпавших интересов и никогда не перебивают интересы.
  //    Возвращает: path, why (совпавшие интересы), hits, ans (сколько ответов
  //    подошло), pct (процент совпадения), score.
  function scorePaths(paths, picked, answers) {
    picked = picked || [];
    var ans = (answers || []).filter(function (a) { return a && a.tags; });
    var study = 'any';
    (answers || []).forEach(function (a) { if (a && a.study) study = a.study; });
    var answered = ans.length + (study !== 'any' ? 1 : 0);
    if (!picked.length) return [];
    return paths.map(function (p) {
      var why = picked.filter(function (t) { return p.tags.indexOf(t) !== -1; });
      var ansHit = ans.filter(function (a) { return a.tags.some(function (t) { return p.tags.indexOf(t) !== -1; }); }).length;
      var studyHit = study !== 'any' && (p.study === study || p.study === 'any') ? 1 : 0;
      // Процент = доля твоих интересов, которые есть в профессии.
      // Ответы на вопросы двигают его только внутри «половинки» одного интереса,
      // поэтому профессия с бОльшим числом совпавших интересов всегда выше по проценту.
      var ansFrac = answered ? (ansHit + studyHit) / answered : 1;
      var pct = (why.length - 0.5 + 0.5 * ansFrac) / picked.length;
      // чуть ниже, если у профессии много тем, которые ты не выбирал (до −15%)
      pct *= 0.85 + 0.15 * why.length / p.tags.length;
      // какой по счёту из выбранных интересов совпал первым (первый выбранный — самый важный)
      var first = picked.indexOf(why[0]);
      return { path: p, why: why, hits: why.length, ans: ansHit + studyHit, first: first,
        score: why.length * 100 + ansHit * 2 + studyHit,
        pct: Math.max(5, Math.min(99, Math.round(pct * 100))) };
    }).filter(function (r) { return r.hits > 0; })
      .sort(function (a, b) {
        return (b.hits - a.hits) || (b.ans - a.ans) || (a.first - b.first) ||
          // при равенстве — профессия, где меньше «лишних» тем, точнее
          (a.path.tags.length - b.path.tags.length) || a.path.id.localeCompare(b.path.id);
      });
  }

  // Топ профессий для экрана результатов: сначала лучшая, затем стараемся,
  // чтобы каждый выбранный интерес был представлен хотя бы одной профессией
  // (выбрал IT, бизнес и «помогать людям» — увидишь профессию для каждого).
  function topPaths(paths, picked, answers, n) {
    n = n || 3;
    var all = scorePaths(paths, picked, answers), top = [], covered = {};
    function take(r) { top.push(r); r.why.forEach(function (t) { covered[t] = true; }); }
    if (all.length) take(all[0]);
    while (top.length < n) {
      var next = all.filter(function (r) {
        return top.indexOf(r) === -1 && r.why.some(function (t) { return !covered[t]; });
      })[0] || all.filter(function (r) { return top.indexOf(r) === -1; })[0];
      if (!next) break;
      take(next);
    }
    // Если по основным интересам меньше n профессий (например, выбран один «Спорт»),
    // добираем профессии, где этот интерес смежный (поле also). Процент у них ниже,
    // чем у любой основной: это честно «тоже связано», а не лучшее совпадение.
    if (top.length < n) {
      var floor = top.reduce(function (m, r) { return Math.min(m, r.pct); }, 100);
      paths.filter(function (p) {
        return top.every(function (r) { return r.path !== p; }) &&
          (p.also || []).some(function (t) { return picked.indexOf(t) !== -1; });
      }).map(function (p) {
        var why = picked.filter(function (t) { return p.also.indexOf(t) !== -1; });
        var pct = Math.max(5, Math.min(floor - 1, Math.round(60 * why.length / picked.length)));
        return { path: p, why: why, hits: 0, ans: 0, first: picked.indexOf(why[0]), score: 0, pct: pct, extra: true };
      }).sort(function (a, b) { return b.why.length - a.why.length || a.first - b.first || a.path.id.localeCompare(b.path.id); })
        .slice(0, n - top.length).forEach(function (r) { top.push(r); });
    }
    // на экране — по убыванию процента (лучшее совпадение остаётся первым)
    top.sort(function (a, b) { return b.pct - a.pct || all.indexOf(a) - all.indexOf(b); });
    var more = all.filter(function (r) { return top.indexOf(r) === -1; });
    more.sort(function (a, b) { return b.pct - a.pct || all.indexOf(a) - all.indexOf(b); });
    return { top: top, more: more };
  }

  // 2. Чистая зарплата: ОПВ 10%, ВОСМС 2%, ИПН 10% с остатка (упрощённо, без вычетов).
  function netSalary(gross) {
    var opv = gross * 0.10, vosms = gross * 0.02;
    var ipn = (gross - opv - vosms) * 0.10;
    return Math.round(gross - opv - vosms - ipn);
  }

  // 3. Сравнение «Караганда / Астана» в деньгах.
  // opts: { level: 0|1, liveWithParents: bool, rentKrg, rentAst }
  function compareCities(path, regional, opts) {
    opts = opts || {};
    var lvl = opts.level ? 1 : 0;
    var defRent = function (c) { return Math.round(regional.rentPerM2[c] * regional.flatM2 / 1000) * 1000; };
    var rentKrg = opts.liveWithParents ? 0 : (opts.rentKrg != null ? opts.rentKrg : defRent('krg'));
    var rentAst = opts.rentAst != null ? opts.rentAst : defRent('ast');
    function city(c, rent) {
      var net = netSalary(path[c][lvl]);
      var left = net - rent - regional.living[c];
      return { gross: path[c][lvl], net: net, rent: rent, living: regional.living[c], left: left };
    }
    var k = city('krg', rentKrg), a = city('ast', rentAst);
    return { krg: k, ast: a, diff: a.left - k.left };
  }

  // 4. Подбор проб: сначала по совпадению с выбранными профессиями,
  //    затем настоящие партнёры, затем проверенные, затем ближайшая дата. Возраст ученика фильтрует.
  // Даты пробы: фиксированные slots + ближайшие n дней недели для регулярных проб (weekly: 0–6, 6 = суббота)
  function slotsOf(t, today, n) {
    var out = t.slots.filter(function (s) { return s >= today; });
    if (t.weekly != null) {
      var d = new Date(today + 'T00:00:00Z');
      d.setUTCDate(d.getUTCDate() + ((t.weekly - d.getUTCDay() + 7) % 7));
      for (var i = 0; i < (n || 4); i++) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 7); }
    }
    return out.sort();
  }

  function matchTrials(trials, pathIds, opts) {
    opts = opts || {};
    var today = opts.today || new Date().toISOString().slice(0, 10);
    var age = opts.age || 0;
    return trials.map(function (t) {
      var hits = t.paths.filter(function (p) { return pathIds.indexOf(p) !== -1; }).length;
      var next = slotsOf(t, today)[0] || null;
      return { trial: t, hits: hits, next: next };
    }).filter(function (r) {
      return (r.next || r.trial.tbd) && (!pathIds.length || r.hits > 0) && (!age || age >= r.trial.ageMin);
    }).sort(function (a, b) {
      return (b.hits - a.hits) || ((b.trial.partner ? 1 : 0) - (a.trial.partner ? 1 : 0)) ||
        ((b.trial.verified ? 1 : 0) - (a.trial.verified ? 1 : 0)) || (a.next || '9').localeCompare(b.next || '9');
    });
  }

  // 5. Проверка безопасности пробы от работодателя.
  //    Правила основаны на условиях кейса: формат без трудового договора,
  //    группа или публичное место, взрослый наставник, без опасных работ.
  function checkTrialSafety(f) {
    var issues = [];
    if (!f.org || f.org.trim().length < 3) issues.push('org');
    if (!f.bin || !/^\d{12}$/.test(f.bin)) issues.push('bin');
    if (!f.supervisor || f.supervisor.trim().length < 3) issues.push('supervisor');
    if (!(f.ageMin >= 14)) issues.push('age');
    if (!(f.hours >= 1 && f.hours <= 20)) issues.push('hoursTotal');
    if (!(f.hoursPerDay >= 1 && f.hoursPerDay <= 4)) issues.push('hoursDay');
    if (!(f.group >= 2) && !f.publicPlace) issues.push('alone');
    if (!f.noHazard) issues.push('hazard');
    if (!f.daytime) issues.push('daytime');
    if (f.format === 'day' || f.format === 'task') { if (!f.noContract) issues.push('contract'); }
    return { ok: issues.length === 0, issues: issues };
  }

  // 6. Запись на пробу. Храним только: пробу, дату, класс, необязательный ник.
  //    Без ФИО, телефона, школы, геолокации. Без согласия родителя — нельзя.
  function makeBooking(trial, slot, form, rnd) {
    if (!form || !form.consent) return { error: 'consent' };
    // У партнёра без согласованной даты можно оставить заявку «дату согласуем» (slot = 'tbd')
    var weeklyOk = trial.weekly != null && /^\d{4}-\d{2}-\d{2}$/.test(slot || '') && new Date(slot + 'T00:00:00Z').getUTCDay() === trial.weekly;
    if (trial.slots.indexOf(slot) === -1 && !weeklyOk && !(trial.tbd && slot === 'tbd')) return { error: 'slot' };
    var g = parseInt(form.grade, 10);
    if (!(g >= 7 && g <= 12)) return { error: 'grade' };
    var nick = (form.nick || '').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 20);
    var r = rnd || Math.random;
    var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = 'KRG-';
    for (var i = 0; i < 5; i++) code += abc[Math.floor(r() * abc.length)];
    return { code: code, trialId: trial.id, slot: slot, grade: g, nick: nick, status: 'ready' };
  }

  // 6б. Статусы заявки: ready (подготовлена) → sent (отправлена пользователем)
  //     → confirmed (подтверждена организацией) → done (проба пройдена); fail — не состоялась.
  //     Сервера нет, ответ организации сайт не видит: «подтверждена» ставит сам пользователь
  //     кнопкой «Организация подтвердила», поэтому на экране это «со слов пользователя».
  //     Автоматически confirmed не ставится никогда.
  var STATUS_STEPS = ['ready', 'sent', 'confirmed', 'done'];
  var STATUS_FROM = { sent: ['ready'], confirmed: ['sent'], done: ['sent', 'confirmed'], fail: ['ready', 'sent', 'confirmed'] };
  function setBookingStatus(b, to, byUser) {
    if (!b || !STATUS_FROM[to]) return { error: 'status' };
    if (STATUS_FROM[to].indexOf(b.status) === -1) return { error: 'order' };
    if (to === 'confirmed' && byUser !== true) return { error: 'manual' };
    var r = {}; Object.keys(b).forEach(function (k) { r[k] = b[k]; });
    r.status = to;
    if (to === 'sent') r.sent = true;
    if (to === 'confirmed') r.confirmedBy = 'user';
    return r;
  }
  // Шаги для «Моих записей»: какие этапы пройдены. Подтверждение — только если его отметил пользователь.
  function bookingSteps(b) {
    var st = b.status; // у старых записей сразу 'sent' — показываем как отправленную
    var on = {
      ready: true,
      sent: !!b.sent || st === 'sent' || st === 'confirmed',
      confirmed: b.confirmedBy === 'user',
      done: st === 'done'
    };
    return STATUS_STEPS.map(function (id) { return { id: id, on: on[id], current: id === st }; });
  }


  // 7. SUS: нечётные вопросы (ответ − 1), чётные (5 − ответ), сумма × 2,5 → 0–100.
  function susScore(ans) {
    if (!ans || ans.length !== 10 || ans.some(function (a) { return !(a >= 1 && a <= 5); })) return null;
    var sum = 0;
    ans.forEach(function (a, i) { sum += i % 2 === 0 ? a - 1 : 5 - a; });
    return sum * 2.5;
  }

  // 8. Замер метрики: сколько путей человек назвал «профессия + зарплата».
  //    Строка засчитывается, если в ней есть слово от 3 букв и число (зарплата).
  function countNamedPaths(lines) {
    return (lines || []).filter(function (l) {
      l = String(l || '');
      return /[\p{L}]{3,}/u.test(l) && /\d/.test(l);
    }).length;
  }

  // Итог метрики по записям замеров: доля тех, кто назвал 3 пути, ДО и ПОСЛЕ.
  function metricSummary(records) {
    function share(phase) {
      var r = records.filter(function (x) { return x.phase === phase; });
      if (!r.length) return { n: 0, ok: 0, pct: null };
      var ok = r.filter(function (x) { return x.named >= 3; }).length;
      return { n: r.length, ok: ok, pct: Math.round(ok / r.length * 100) };
    }
    return { pre: share('pre'), post: share('post') };
  }

  // 9. Значки за реальные действия (не за клики).
  function badges(st) {
    var done = st.done || 0;
    return [
      { id: 'explorer', got: (st.viewPaths || 0) > 0 },
      { id: 'first', got: (st.booked || 0) > 0 },
      { id: 'trial1', got: done >= 1 },
      { id: 'trial3', got: done >= 3 },
      { id: 'again', got: (st.again || 0) > 0 }
    ];
  }


  // 10. SHA-256 (компактная реализация), чтобы хранить не пароль, а его хэш с солью.
  function sha256(str) {
    var K = [], H = [], i, j, isP = function (n) { for (var f = 2; f * f <= n; f++) if (n % f === 0) return false; return true; };
    var frac = function (x) { return ((x - Math.floor(x)) * 4294967296) | 0; };
    for (var c = 2, n = 0; n < 64; c++) if (isP(c)) { if (n < 8) H[n] = frac(Math.pow(c, 1 / 2)); K[n++] = frac(Math.pow(c, 1 / 3)); }
    var bytes = unescape(encodeURIComponent(str)), l = bytes.length, words = [];
    for (i = 0; i < l; i++) words[i >> 2] |= bytes.charCodeAt(i) << (24 - (i % 4) * 8);
    words[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
    words[(((l + 8) >> 6) << 4) + 15] = l * 8;
    var rot = function (x, r) { return (x >>> r) | (x << (32 - r)); };
    for (j = 0; j < words.length; j += 16) {
      var w = [], a = H.slice(0);
      for (i = 0; i < 64; i++) {
        if (i < 16) w[i] = words[j + i] | 0;
        else {
          var s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        var t1 = (a[7] + (rot(a[4], 6) ^ rot(a[4], 11) ^ rot(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[i] + w[i]) | 0;
        var t2 = ((rot(a[0], 2) ^ rot(a[0], 13) ^ rot(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0].concat(a.slice(0, 3), [(a[3] + t1) | 0], a.slice(4, 7));
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + a[i]) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  // Хэш пароля с солью: сам пароль нигде не хранится.
  function hashPin(pin, salt) { return sha256(salt + ':' + pin); }
  // Пароль: от 6 до 64 символов, не одни пробелы
  function passwordOk(p) { p = String(p == null ? '' : p); return p.length >= 6 && p.length <= 64 && /\S/.test(p); }

  // 11. Регистрация школьника: только ник, класс и пароль. Ник не должен быть телефоном, почтой или ФИО.
  function validateProfile(f, existingNicks) {
    var e = [], nick = String(f.nick || '').trim();
    if (!/^[\p{L}\p{N}_-]{2,20}$/u.test(nick)) e.push('nick');
    else if (/@/.test(nick) || /\d{6,}/.test(nick)) e.push('nickPrivate');
    else if ((existingNicks || []).some(function (x) { return x.toLowerCase() === nick.toLowerCase(); })) e.push('nickTaken');
    if (!passwordOk(f.pin)) e.push('pin');
    else if (f.pin !== f.pin2) e.push('pin2');
    if (f.type !== 'org') {
      var g = parseInt(f.grade, 10); if (!(g >= 7 && g <= 12)) e.push('grade');
      if (!f.consent) e.push('consent');
    } else {
      if (!f.org || String(f.org).trim().length < 3) e.push('org');
      if (!/^\d{12}$/.test(f.bin || '')) e.push('bin');
    }
    return e;
  }


  // 12. Отзыв: до 200 символов, без телефонов, почты и ссылок (чтобы школьник не оставил контакты).
  function checkReview(r) {
    var e = [], txt = String(r.text || '');
    if (!(r.stars >= 1 && r.stars <= 5)) e.push('stars');
    if (txt.length > 200) e.push('long');
    if (/\d[\d\s()+-]{5,}\d/.test(txt)) e.push('phone');
    if (/[\w.-]+@[\w-]+\.\w+/.test(txt)) e.push('email');
    if (/(https?:|www\.|t\.me|\b[\w-]+\.(kz|com|ru|net|org|me)\b|@\w{3,})/i.test(txt)) e.push('link');
    return e;
  }
  function reviewSummary(list) {
    if (!list.length) return { n: 0, avg: null, tags: {} };
    var sum = 0, tags = {};
    list.forEach(function (r) { sum += r.stars; (r.tags || []).forEach(function (t) { tags[t] = (tags[t] || 0) + 1; }); });
    return { n: list.length, avg: Math.round(sum / list.length * 10) / 10, tags: tags };
  }

  // 13. Пилот: заявка организации, которая готова принять школьника на день.
  //     Контакт — только взрослого сотрудника или организации, не школьника.
  function checkPilotLead(f) {
    var e = [], c = String(f.contact || '').trim();
    if (String(f.org || '').trim().length < 3) e.push('org');
    if (String(f.show || '').trim().length < 10) e.push('show');
    var digits = c.replace(/\D/g, '');
    var isPhone = /^[\d\s()+-]+$/.test(c) && digits.length >= 10 && digits.length <= 12;
    var isEmail = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(c);
    var isTg = /^@[A-Za-z0-9_]{4,32}$/.test(c);
    if (!(isPhone || isEmail || isTg)) e.push('contact');
    if (!f.adult) e.push('adult');
    return e;
  }
  function makePilotLead(f, now) {
    var cut = function (x, n) { return String(x || '').trim().replace(/\s+/g, ' ').slice(0, n); };
    var d = now || new Date();
    return { id: 'p' + d.getTime().toString(36), org: cut(f.org, 80), show: cut(f.show, 300), contact: cut(f.contact, 60),
      district: cut(f.district, 20), date: d.toISOString().slice(0, 10), pilot: true };
  }
  // Готовое сообщение команде. tpl: строка с {o} {s} {c} {d}.
  function pilotMessage(lead, tpl, districtName) {
    var o = { o: lead.org, s: lead.show, c: lead.contact, d: districtName || lead.district || '—' };
    return tpl.replace(/\{(\w)\}/g, function (_, k) { return o[k] != null ? o[k] : ''; });
  }

  // 14. Ссылки на README и журнал интервью: из repoUrl или из адреса GitHub Pages.
  function repoLinks(href, repoUrl, docsDir) {
    var dir = docsDir == null ? 'docs/' : String(docsDir);
    var base = String(repoUrl || '').replace(/\/+$/, '');
    if (!base) {
      var m = /^https?:\/\/([A-Za-z0-9-]+)\.github\.io\/([^\/?#]*)/i.exec(String(href || ''));
      if (!m) return null;
      var repo = m[2] && !/\.html?$/i.test(m[2]) ? m[2] : m[1] + '.github.io';
      base = 'https://github.com/' + m[1] + '/' + repo;
    }
    return { readme: base + '#readme', interviews: base + '/blob/main/' + dir + 'interviews.md' };
  }


  // 15. Заявка организации через мессенджер (без сервера).
  //     В текст идут ТОЛЬКО профессия, организация, дата/время и код записи.
  //     Имя, ник, класс, телефон, школа школьника не передаются.
  function orgRequestText(tpl, v) {
    v = v || {};
    var o = { p: v.prof || '', o: v.org || '', d: v.date || '', c: v.code || '' };
    return String(tpl).replace(/\{(\w)\}/g, function (_, k) { return o[k] != null ? o[k] : ''; });
  }
  // Контакт организации из data.js: номер (→ WhatsApp) или @ник / t.me/ник (→ Telegram).
  // Можно списком: ['+7…', '@ник'] → оба. Пусто или непонятно → {wa:'', tg:''}, тогда мессенджер откроет выбор «кому отправить».
  function parseContact(c) {
    if (Array.isArray(c)) return c.reduce(function (r, x) { var p = parseContact(x); return { wa: r.wa || p.wa, tg: r.tg || p.tg }; }, { wa: '', tg: '' });
    var s = String(c || '').trim(), r = { wa: '', tg: '' };
    var m = /^(?:@|https?:\/\/t\.me\/|t\.me\/)([A-Za-z][A-Za-z0-9_]{4,31})$/.exec(s);
    if (m) { r.tg = m[1]; return r; }
    if (/^\+?[\d\s()-]+$/.test(s)) { var d = s.replace(/\D/g, ''); if (d.length >= 10 && d.length <= 15) r.wa = d; }
    return r;
  }
  function requestLinks(text, contact, url) {
    var c = parseContact(contact), e = encodeURIComponent(text);
    return {
      wa: 'https://wa.me/' + c.wa + '?text=' + e,
      tg: c.tg ? 'https://t.me/' + c.tg + '?text=' + e : 'https://t.me/share/url?url=' + encodeURIComponent(url || '') + '&text=' + e,
      tgDirect: !!c.tg, hasContact: !!(c.wa || c.tg)
    };
  }

  var api = { orgRequestText: orgRequestText, parseContact: parseContact, requestLinks: requestLinks, checkPilotLead: checkPilotLead, makePilotLead: makePilotLead, pilotMessage: pilotMessage, repoLinks: repoLinks, checkReview: checkReview, reviewSummary: reviewSummary, sha256: sha256, hashPin: hashPin, passwordOk: passwordOk, validateProfile: validateProfile, susScore: susScore, countNamedPaths: countNamedPaths, metricSummary: metricSummary, badges: badges, scorePaths: scorePaths, topPaths: topPaths, netSalary: netSalary, compareCities: compareCities,
    matchTrials: matchTrials, slotsOf: slotsOf, checkTrialSafety: checkTrialSafety, makeBooking: makeBooking,
    setBookingStatus: setBookingStatus, bookingSteps: bookingSteps, STATUS_STEPS: STATUS_STEPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(this);
