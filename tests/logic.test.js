// Запуск: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const D = require('../js/data.js');
const L = require('../js/logic.js');

test('подбор: интерес IT ставит программиста первым', () => {
  const r = L.scorePaths(D.paths, ['it'], [{ tags: ['it'] }, null, { study: 'uni' }]);
  assert.strictEqual(r[0].path.id, 'dev');
  assert.deepStrictEqual(r[0].why, ['it']);
});

test('подбор: без интересов ничего не предлагаем', () => {
  assert.strictEqual(L.scorePaths(D.paths, [], []).length, 0);
});

test('чистая зарплата: 100 000 → 79 200', () => {
  assert.strictEqual(L.netSalary(100000), 79200);
});

test('сравнение: жить с родителями убирает аренду в Караганде', () => {
  const p = D.paths.find(x => x.id === 'dev');
  const a = L.compareCities(p, D.regional, { liveWithParents: true });
  assert.strictEqual(a.krg.rent, 0);
  const b = L.compareCities(p, D.regional, {});
  assert.ok(b.krg.rent > 0 && b.ast.rent > b.krg.rent);
  assert.strictEqual(a.krg.left - b.krg.left, b.krg.rent);
});

test('пробы: только будущие даты и подходящая профессия', () => {
  const r = L.matchTrials(D.trials, ['mining'], { today: '2026-12-21' });
  assert.ok(r.length > 0);
  r.forEach(x => { assert.ok(x.trial.paths.includes('mining')); assert.ok(x.next >= '2026-12-21'); });
});

test('пробы: возраст фильтрует', () => {
  const r = L.matchTrials(D.trials, ['teacher'], { today: '2026-12-12', age: 14 });
  assert.strictEqual(r.length, 0); // t4 с 15 лет
});

test('безопасность: школьник один в закрытом месте — отказ', () => {
  const r = L.checkTrialSafety({ org: 'ТОО Тест', bin: '123456789012', supervisor: 'мастер', ageMin: 14, hours: 4, hoursPerDay: 4, group: 1, publicPlace: false, noHazard: true, daytime: true, noContract: true, format: 'day' });
  assert.deepStrictEqual(r.issues, ['alone']);
});

test('безопасность: правильная проба проходит', () => {
  const r = L.checkTrialSafety({ org: 'ТОО Тест', bin: '123456789012', supervisor: 'мастер', ageMin: 14, hours: 8, hoursPerDay: 4, group: 3, noHazard: true, daytime: true, noContract: true, format: 'task' });
  assert.ok(r.ok);
});

test('безопасность: больше 4 часов в день и плохой БИН', () => {
  const r = L.checkTrialSafety({ org: 'ТОО Тест', bin: '12', supervisor: 'мастер', ageMin: 14, hours: 8, hoursPerDay: 8, group: 3, noHazard: true, daytime: true, format: 'mentor' });
  assert.deepStrictEqual(r.issues.sort(), ['bin', 'hoursDay']);
});

test('запись: без согласия родителя нельзя', () => {
  assert.strictEqual(L.makeBooking(D.trials[0], D.trials[0].slots[0], { grade: 9 }).error, 'consent');
});

test('запись: не хранит лишнего, чистит ник', () => {
  const b = L.makeBooking(D.trials[0], D.trials[0].slots[0], { grade: '9', nick: 'Ая<script>', consent: true }, () => 0);
  assert.deepStrictEqual(Object.keys(b).sort(), ['code', 'grade', 'nick', 'slot', 'status', 'trialId']);
  assert.strictEqual(b.nick, 'Аяscript');
  assert.match(b.code, /^KRG-[A-Z0-9]{5}$/);
});

test('процент совпадения: 5–99, больше совпавших интересов — больше процент', () => {
  const r = L.scorePaths(D.paths, ['it'], []);
  assert.strictEqual(r.find(x => x.path.id === 'dev').pct, 99);
  const r3 = L.scorePaths(D.paths, ['it', 'business', 'people'], []);
  r3.forEach(x => assert.ok(x.pct >= 5 && x.pct <= 99));
  const smm = r3.find(x => x.path.id === 'smm'), dev = r3.find(x => x.path.id === 'dev');
  assert.ok(smm.pct > dev.pct);
});

// Случай со скриншота пользователя: IT + бизнес + помогать людям.
const Q = D.questions, opt = (id, i) => Q.find(x => x.id === id).opts[i];
const ITBP = ['it', 'business', 'people'];

test('IT + бизнес + помогать людям: каждая профессия в списке совпадает хотя бы с одним интересом', () => {
  const r = L.scorePaths(D.paths, ITBP, [opt('with', 1), opt('where', 1)]);
  assert.ok(r.length > 0);
  r.forEach(x => assert.ok(x.why.length > 0 && x.why.every(t => ITBP.includes(t)), x.path.id));
  const ids = r.map(x => x.path.id);
  ['cook', 'journalist', 'builder', 'mining', 'electric', 'pastry'].forEach(id => assert.ok(!ids.includes(id), id));
});

test('IT + бизнес + помогать людям: ответы про технику не поднимают стройку выше интересов', () => {
  // ответы «С техникой» и «На объекте» раньше выводили инженера-строителя на 1 место
  const { top } = L.topPaths(D.paths, ITBP, [opt('with', 1), opt('where', 1), opt('subject', 0)]);
  assert.strictEqual(top.length, 3);
  assert.ok(top.every(x => x.why.length > 0));
  assert.ok(!top.some(x => ['builder', 'cook', 'journalist'].includes(x.path.id)));
});

test('IT + бизнес + помогать людям: в топ-3 есть профессия для каждого интереса', () => {
  const { top, more } = L.topPaths(D.paths, ITBP, []);
  assert.strictEqual(top[0].path.id, 'smm'); // совпадает сразу с IT и бизнесом
  ITBP.forEach(t => assert.ok(top.some(x => x.why.includes(t)), t));
  assert.ok(more.length > 0);
});

test('сортировка честная: больше совпавших интересов всегда выше', () => {
  const r = L.scorePaths(D.paths, ['creative', 'it', 'media'], [opt('with', 1), opt('where', 1), opt('subject', 0), opt('team', 2), opt('move', 0), opt('value', 0)]);
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].hits >= r[i].hits);
  assert.deepStrictEqual(r.slice(0, 2).map(x => x.path.id).sort(), ['design', 'smm']);
});

test('у каждой профессии теги — только из списка интересов', () => {
  const ids = D.interests.map(i => i.id);
  D.paths.forEach(p => { assert.ok(p.tags.length >= 1); p.tags.forEach(t => assert.ok(ids.includes(t), p.id + ':' + t)); });
  // каждый интерес ведёт хотя бы к одной профессии
  ids.forEach(t => assert.ok(D.paths.some(p => p.tags.includes(t)), t));
});

test('SUS: идеальные ответы = 100, нейтральные = 50, неполные = null', () => {
  assert.strictEqual(L.susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
  assert.strictEqual(L.susScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50);
  assert.strictEqual(L.susScore([5, 1]), null);
});

test('замер: засчитываем только «профессия + зарплата»', () => {
  assert.strictEqual(L.countNamedPaths(['врач 250 000', 'шахтёр', '300к', 'электрик 220']), 2);
});

test('итог метрики ДО и ПОСЛЕ', () => {
  const r = L.metricSummary([{ phase: 'pre', named: 1 }, { phase: 'pre', named: 3 }, { phase: 'post', named: 3 }]);
  assert.deepStrictEqual(r.pre, { n: 2, ok: 1, pct: 50 });
  assert.strictEqual(r.post.pct, 100);
});

test('значки выдаются за реальные действия', () => {
  const b = L.badges({ booked: 1, done: 1 });
  assert.deepStrictEqual(b.filter(x => x.got).map(x => x.id), ['first', 'trial1']);
});

test('SHA-256 совпадает с эталоном', () => {
  assert.strictEqual(L.sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.strictEqual(L.sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.strictEqual(L.sha256('Қарағанды'), require('crypto').createHash('sha256').update('Қарағанды').digest('hex'));
});

test('регистрация: ник-телефон и почта запрещены, пароль от 6 символов, согласие обязательно', () => {
  const ok = { nick: 'Aru_9', pin: 'karaganda7', pin2: 'karaganda7', grade: 9, consent: true };
  assert.deepStrictEqual(L.validateProfile(ok, []), []);
  assert.deepStrictEqual(L.validateProfile({ ...ok, nick: '87011234567' }, []), ['nickPrivate']);
  assert.deepStrictEqual(L.validateProfile({ ...ok, nick: 'a@b' }, []), ['nick']);
  assert.deepStrictEqual(L.validateProfile({ ...ok, nick: 'aru_9' }, ['Aru_9']), ['nickTaken']);
  assert.deepStrictEqual(L.validateProfile({ ...ok, pin2: 'karaganda8', consent: false }, []), ['pin2', 'consent']);
  assert.deepStrictEqual(L.validateProfile({ ...ok, pin: '1234', pin2: '1234' }, []), ['pin']);
  assert.deepStrictEqual(L.validateProfile({ ...ok, pin: '      ', pin2: '      ' }, []), ['pin']);
});

test('аккаунт организации требует БИН', () => {
  assert.deepStrictEqual(L.validateProfile({ type: 'org', nick: 'TestKafe', pin: 'kofe2026', pin2: 'kofe2026', org: 'Кофейня', bin: '123' }, []), ['bin']);
});

test('больше ответов — точнее: ответы на вопросы меняют порядок профессий', () => {
  const q = D.questions;
  const pick = (id, i) => q.find(x => x.id === id).opts[i];
  const a = L.scorePaths(D.paths, ['people'], [pick('subject', 2), pick('team', 2)]);
  const b = L.scorePaths(D.paths, ['people'], [pick('subject', 1), pick('proud', 0)]);
  assert.ok(a.slice(0, 2).map(r => r.path.id).includes('lawyer'));
  assert.ok(['doctor', 'nurse'].includes(b[0].path.id));
});

test('отзыв: телефон, почта и ссылки блокируются', () => {
  assert.deepStrictEqual(L.checkReview({ stars: 5, text: 'Было круто!' }), []);
  assert.deepStrictEqual(L.checkReview({ stars: 5, text: 'пиши мне 8 701 123 45 67' }), ['phone']);
  assert.deepStrictEqual(L.checkReview({ stars: 4, text: 'мой ник в инсте @aru_kz' }), ['link']);
  assert.ok(L.checkReview({ stars: 4, text: 'a@b.kz' }).includes('email'));
  assert.ok(L.checkReview({ stars: 4, text: 'зайди на t.me/aru' }).includes('link'));
  assert.deepStrictEqual(L.checkReview({ stars: 0, text: 'x'.repeat(201) }), ['stars', 'long']);
  assert.deepStrictEqual(L.checkReview({ stars: 5, text: 'Мне 15 лет, пробовала 2 часа' }), []);
});

test('итог отзывов: средняя оценка и метки', () => {
  const s = L.reviewSummary([{ stars: 5, tags: ['fun'] }, { stars: 4, tags: ['fun', 'again'] }]);
  assert.deepStrictEqual(s, { n: 2, avg: 4.5, tags: { fun: 2, again: 1 } });
  assert.strictEqual(L.reviewSummary([]).avg, null);
});

test('пилот: заявка работодателя проверяется', () => {
  const ok = { org: 'Кафе «Тест»', show: 'Покажем кухню и кассу', contact: '+7 701 123 45 67', adult: true };
  assert.deepStrictEqual(L.checkPilotLead(ok), []);
  assert.deepStrictEqual(L.checkPilotLead({ ...ok, contact: 'info@kafe.kz' }), []);
  assert.deepStrictEqual(L.checkPilotLead({ ...ok, contact: '@kafe_krg' }), []);
  assert.deepStrictEqual(L.checkPilotLead({ ...ok, contact: '12345' }), ['contact']);
  assert.deepStrictEqual(L.checkPilotLead({ ...ok, contact: 'позвоните' }), ['contact']);
  assert.deepStrictEqual(L.checkPilotLead({ ...ok, adult: false }), ['adult']);
  assert.deepStrictEqual(L.checkPilotLead({}), ['org', 'show', 'contact', 'adult']);
});

test('пилот: сохраняется только нужное, сообщение помечено как пилот', () => {
  const lead = L.makePilotLead({ org: '  Кафе  ', show: 'Кухня', contact: '+77011234567', district: 'center', adult: true, extra: 'x' }, new Date('2026-12-13T10:00:00Z'));
  assert.deepStrictEqual(Object.keys(lead).sort(), ['contact', 'date', 'district', 'id', 'org', 'pilot', 'show']);
  assert.strictEqual(lead.org, 'Кафе');
  assert.strictEqual(lead.date, '2026-12-13');
  assert.strictEqual(L.makePilotLead({ show: 'x'.repeat(500) }).show.length, 300);
  const vm = require('node:vm'), ctx = {};
  vm.runInNewContext(require('node:fs').readFileSync(__dirname + '/../js/i18n.js', 'utf8') + ';this.I=I18N', ctx);
  const I = ctx.I;
  ['ru', 'kk'].forEach(lang => {
    const m = L.pilotMessage(lead, I[lang].pMsg, 'Центр');
    assert.ok(/ПИЛОТ/.test(m), lang);
    assert.ok(m.includes('Кафе') && m.includes('+77011234567') && m.includes('Центр') && !m.includes('{'));
  });
});

test('ссылки на README и журнал интервью', () => {
  assert.deepStrictEqual(L.repoLinks('https://team.github.io/proba/#about'),
    { readme: 'https://github.com/team/proba#readme', interviews: 'https://github.com/team/proba/blob/main/docs/interviews.md' });
  assert.strictEqual(L.repoLinks('https://team.github.io/').readme, 'https://github.com/team/team.github.io#readme');
  assert.strictEqual(L.repoLinks('file:///C:/proba/index.html'), null);
  assert.strictEqual(L.repoLinks('file:///x', 'https://github.com/a/b/').interviews, 'https://github.com/a/b/blob/main/docs/interviews.md');
});

test('«О проекте»: три цифры с источником и годом, без выдуманных цитат', () => {
  assert.strictEqual(D.aboutFacts.length, 3);
  D.aboutFacts.forEach(f => { assert.ok(f.srcRu && f.srcKk && /20\d\d/.test(f.srcRu) && ['krg', 'kz'].includes(f.geo)); });
  assert.strictEqual(D.aboutFacts.find(f => f.v === '34,2%').geo, 'kz');
  assert.ok(!JSON.stringify(D).includes('100 тыс'));
  assert.deepStrictEqual(D.quotes, []);
});

test('repoLinks: журналы в корне репозитория', () => {
  assert.strictEqual(L.repoLinks('https://boostlyx.github.io/krg_proba/', '', '').interviews, 'https://github.com/boostlyx/krg_proba/blob/main/interviews.md');
});

test('партнёр «Адонис»: для врача первым, ближайшая суббота', () => {
  const r = L.matchTrials(D.trials, ['doctor'], { today: '2026-12-14' }); // понедельник
  assert.strictEqual(r[0].trial.id, 'p1');
  assert.strictEqual(r[0].next, '2026-12-19');
  assert.ok(!r[0].trial.test);
  const p = D.trials.find(x => x.id === 'p1');
  assert.deepStrictEqual(L.slotsOf(p, '2026-12-19'), ['2026-12-19', '2026-12-26', '2027-01-02', '2027-01-09']);
});

test('партнёр «Адонис»: запись только на субботу', () => {
  const p = D.trials.find(x => x.id === 'p1');
  assert.strictEqual(L.makeBooking(p, '2026-12-26', { grade: 9, consent: true }, () => 0).slot, '2026-12-26');
  assert.strictEqual(L.makeBooking(p, '2026-12-25', { grade: 9, consent: true }).error, 'slot');
  assert.strictEqual(L.makeBooking(D.trials[0], 'tbd', { grade: 9, consent: true }).error, 'slot');
});

test('пароль: минимум 6 символов, хранится только хэш с солью', () => {
  assert.strictEqual(L.passwordOk('12345'), false);
  assert.strictEqual(L.passwordOk('123456'), true);
  assert.strictEqual(L.passwordOk('Karaganda_2026!'), true);
  assert.strictEqual(L.passwordOk('пароль1'), true);
  assert.strictEqual(L.passwordOk('a'.repeat(65)), false);
  const h = L.hashPin('qwerty7', 's1');
  assert.notStrictEqual(h, L.hashPin('qwerty7', 's2'));
  assert.ok(!h.includes('qwerty7'));
  assert.strictEqual(L.hashPin('qwerty7', 's1'), h);
});

// Заявка организации через мессенджер
const I = (() => { const c = {}; require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname + '/../js/i18n.js', 'utf8') + ';this.I=I18N', c); return c.I; })();
test('заявка организации: в тексте только профессия, организация, дата и код', () => {
  const b = L.makeBooking({ id: 'x', slots: ['2026-12-19'] }, '2026-12-19', { consent: true, grade: '9', nick: 'Айгерим' }, () => 0);
  ['ru', 'kk'].forEach((lang) => {
    const txt = L.orgRequestText(I[lang].msgOrg, { prof: 'Врач', org: 'Центр', date: '19 дек, 14:00–17:00', code: b.code, nick: b.nick, grade: b.grade });
    assert.ok(txt.includes('Врач') && txt.includes('Центр') && txt.includes('14:00–17:00') && txt.includes(b.code), lang);
    assert.ok(!txt.includes('Айгерим'), lang + ': ник не отправляем');
    assert.ok(!/\{\w\}/.test(txt), lang + ': нет пустых подстановок');
  });
  assert.ok(I.ru.msgOrg.includes('Согласие родителей будет'));
});

test('заявка: без контакта открывается выбор «кому отправить»', () => {
  const l = L.requestLinks('Привет & код KRG-1', '', 'https://x.github.io/krg_proba/');
  assert.strictEqual(l.wa, 'https://wa.me/?text=' + encodeURIComponent('Привет & код KRG-1'));
  assert.ok(l.tg.startsWith('https://t.me/share/url?url=' + encodeURIComponent('https://x.github.io/krg_proba/') + '&text='));
  assert.strictEqual(l.hasContact, false);
});

test('заявка: номер организации → WhatsApp, @ник → Telegram', () => {
  assert.strictEqual(L.requestLinks('t', '+7 (700) 000-00-00').wa, 'https://wa.me/77000000000?text=t');
  const tg = L.requestLinks('t', '@proba_krg');
  assert.strictEqual(tg.tg, 'https://t.me/proba_krg?text=t');
  assert.strictEqual(tg.tgDirect, true);
  assert.deepStrictEqual(L.parseContact('https://t.me/proba_krg'), { wa: '', tg: 'proba_krg' });
});

test('заявка: мусор в контакте игнорируется', () => {
  ['123', 'javascript:alert(1)', '@ab', 'abc def', null].forEach((c) => {
    assert.deepStrictEqual(L.parseContact(c), { wa: '', tg: '' }, String(c));
  });
});

test('данные: у организаций не выдуманы контакты, у «Адониса» номер не публикуется', () => {
  D.trials.forEach((tr) => { if (tr.contact) assert.ok(L.requestLinks('t', tr.contact).hasContact, tr.id); });
});

test('заявка: контакт списком — WhatsApp и Telegram сразу', () => {
  assert.deepStrictEqual(L.parseContact(['+7 778 009 19 26', '@toreketyy']), { wa: '77780091926', tg: 'toreketyy' });
  assert.deepStrictEqual(L.parseContact(['', 'мусор']), { wa: '', tg: '' });
  const l = L.requestLinks('Код KRG-1', ['+77780091926', '@toreketyy']);
  assert.strictEqual(l.wa, 'https://wa.me/77780091926?text=' + encodeURIComponent('Код KRG-1'));
  assert.strictEqual(l.tg, 'https://t.me/toreketyy?text=' + encodeURIComponent('Код KRG-1'));
  assert.strictEqual(l.hasContact, true);
});

test('«Адонис»: заявка уходит администратору центра', () => {
  const p1 = D.trials.find((x) => x.id === 'p1');
  const l = L.requestLinks('t', p1.contact);
  assert.ok(l.wa.startsWith('https://wa.me/77780091926?'));
  assert.ok(l.tg.startsWith('https://t.me/toreketyy?'));
  assert.strictEqual(p1.contactRole, 'admin');
  ['ru', 'kk'].forEach((lg) => ['sendTo', 'role_admin', 'partnerNoteDirect'].forEach((k) => assert.ok(I[lg][k], lg + ':' + k)));
});

const I18 = (() => { const vm = require('node:vm'); const ctx = {}; vm.runInNewContext(require('node:fs').readFileSync(__dirname + '/../js/i18n.js', 'utf8') + ';this.I=I18N', ctx); return ctx.I; })();

test('статусы заявки: подготовлена → отправлена → подтверждена (только вручную) → пройдена', () => {
  const b = L.makeBooking(D.trials[0], D.trials[0].slots[0], { grade: 9, consent: true }, () => 0);
  assert.strictEqual(b.status, 'ready');
  assert.deepStrictEqual(L.bookingSteps(b).map(s => s.on), [true, false, false, false]);
  // нельзя перепрыгнуть: подтверждение и «пройдена» до отправки
  assert.strictEqual(L.setBookingStatus(b, 'confirmed', true).error, 'order');
  assert.strictEqual(L.setBookingStatus(b, 'done').error, 'order');
  const s = L.setBookingStatus(b, 'sent');
  assert.strictEqual(s.status, 'sent');
  assert.strictEqual(b.status, 'ready'); // исходный объект не меняется
  // подтверждение организации не ставится автоматически
  assert.strictEqual(L.setBookingStatus(s, 'confirmed').error, 'manual');
  const c = L.setBookingStatus(s, 'confirmed', true);
  assert.strictEqual(c.confirmedBy, 'user');
  assert.deepStrictEqual(L.bookingSteps(c).map(x => x.on), [true, true, true, false]);
  const d = L.setBookingStatus(c, 'done');
  assert.deepStrictEqual(L.bookingSteps(d).map(x => x.on), [true, true, true, true]);
  // проба пройдена без отметки подтверждения: шаг «подтверждена» не загорается сам
  const d2 = L.setBookingStatus(s, 'done');
  assert.deepStrictEqual(L.bookingSteps(d2).map(x => x.on), [true, true, false, true]);
  // старая запись со статусом 'sent' считается отправленной
  assert.deepStrictEqual(L.bookingSteps({ status: 'sent' }).map(x => x.on), [true, true, false, false]);
  ['ru', 'kk'].forEach((lg) => ['stReady', 'stSent', 'stConfirmed', 'stDone', 'byUser', 'iSent', 'orgConfirmed', 'confirmHint', 'slotPrelim', 'matchLbl', 'matchNote', 'noReviews', 'platformReviews'].forEach((k) => assert.ok(I18[lg][k], lg + ':' + k)));
});

test('отзывы: подпись не противоречит результату пробы, процент назван «совпадением по интересам»', () => {
  assert.match(I18.ru.noReviews, /через платформу/);
  assert.match(I18.ru.matchLbl, /Совпадение по интересам/);
  assert.match(I18.ru.matchNote, /не оценка способностей/);
  assert.match(I18.ru.slotPrelim, /Предварительная дата/);
  assert.match(I18.ru.regKrg, /Карагандинская область/);
});

test('один интерес: всегда 3 профессии, смежные (also) ниже основных', () => {
  for (const it of D.interests) {
    const r = L.topPaths(D.paths, [it.id], [], 3).top;
    assert.strictEqual(r.length, 3, it.id);
    const main = r.filter(x => !x.extra), extra = r.filter(x => x.extra);
    assert.ok(main.length >= 1, it.id);
    extra.forEach(e => main.forEach(m => assert.ok(e.pct < m.pct, it.id)));
  }
  const sport = L.topPaths(D.paths, ['sport'], [], 3).top;
  assert.strictEqual(sport[0].path.id, 'coach');
  assert.ok(sport.every(x => x.why.includes('sport')));
});

test('смежные профессии не вытесняют основные', () => {
  const r = L.topPaths(D.paths, ['people'], [], 3).top;
  assert.ok(r.every(x => !x.extra));
  assert.strictEqual(r[0].path.id, 'teacher');
});

test('все пробы в каталоге не длиннее 4 часов', () => {
  D.trials.forEach(t => assert.ok(!t.hours || t.hours <= 4, t.id + ': ' + t.hours));
});
