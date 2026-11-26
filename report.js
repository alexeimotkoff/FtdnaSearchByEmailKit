// The Advanced Matches page loads one report for the selected test and paginates it locally.
const FtdnaEmailReport = (() => {
  const base = '/my/advanced-matches/';
  const lifetime = 5 * 60 * 1000;
  let cached;

  function clear() {
    cached = undefined;
  }

  function enabled(value) {
    return value === true || value === 1 || value === 'true' || value === '1';
  }

  function shareMode() {
    return sessionStorage.getItem('useShareMode') === 'true';
  }

  async function post(suffix, kitContext, data) {
    const url = new URL(base + suffix, location.origin);
    if (kitContext) url.searchParams.set('ekit', kitContext);
    const headers = { Accept: 'application/json, text/plain, */*' };
    if (data) headers['Content-Type'] = 'application/json;charset=UTF-8';

    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        mode: 'same-origin',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(180000),
        headers,
        body: data ? JSON.stringify(data) : undefined
      });
    } catch {
      throw new Error('Не удалось загрузить отчёт FamilyTreeDNA. Нажмите Enter, чтобы повторить поиск.');
    }
    if (response.status === 401 || response.status === 403 || response.redirected) {
      throw new Error('FamilyTreeDNA не открыл отчёт. Проверьте вход в ваш набор и доступ к Advanced Matches.');
    }
    if (!response.ok) throw new Error('FamilyTreeDNA вернул HTTP ' + response.status + '. Для повтора нажмите Enter.');
    if (!response.headers.get('content-type')?.toLowerCase().includes('json')) {
      throw new Error('Вместо отчёта FamilyTreeDNA вернул страницу. Проверьте вход в аккаунт.');
    }
    try {
      return await response.json();
    } catch {
      throw new Error('Не удалось прочитать ответ FamilyTreeDNA. Для повтора нажмите Enter.');
    }
  }

  async function loadContacts(info, kitContext) {
    const test = Array.isArray(info.testsTaken) && info.testsTaken.find(item => item.key === 'ffResult');
    const testsValue = Number(test?.id);
    if (!Number.isSafeInteger(testsValue) || testsValue <= 0) {
      throw new Error('В отчёте Advanced Matches для этого набора недоступен Family Finder.');
    }
    // These are the same options as Family Finder, The Entire Database, and Run Report.
    const report = await post('matches', kitContext, {
      bcgGroup: String(info.bcgGroups?.[0]?.bcgGroup || '') || null,
      filter: '',
      isInclusive: false,
      testsValue
    });
    if (!Array.isArray(report?.results)) {
      throw new Error('FamilyTreeDNA не вернул список совпадений. Для повтора нажмите Enter.');
    }
    const contacts = new Map();
    for (const match of report.results) {
      const profile = match?.profile;
      // The site's matching-profile template shows a mail link only under these conditions.
      if (!enabled(profile?.publicInd) || typeof profile.emailAddress !== 'string' || typeof profile.fullName !== 'string') continue;
      const email = profile.emailAddress.trim().toLowerCase();
      const name = profile.fullName.trim();
      if (!email || !name) continue;
      if (!contacts.has(email)) contacts.set(email, []);
      contacts.get(email).push({
        name,
        shortName: [match.firstName, match.lastName].filter(Boolean).join(' ').trim(),
        id: String(profile.resultId || match.resultId || ''),
        eKit: match.kitEncrypted || ''
      });
    }
    return contacts;
  }

  async function find(email, displayedKit) {
    const kitContext = new URLSearchParams(location.search).get('ekit') || '';
    const privateMessage = 'Поиск по email недоступен, пока включён Share Mode.';
    if (shareMode()) {
      clear();
      throw new Error(privateMessage);
    }
    // Revalidate the account before using a cached result, including after a kit switch in another tab.
    const info = await post('', kitContext);
    if (enabled(info?.useShareMode) || shareMode()) {
      clear();
      throw new Error(privateMessage);
    }
    const kit = String(info?.kitnum ?? '').trim().toUpperCase();
    if (!kit || (displayedKit && kit !== displayedKit)) {
      clear();
      throw new Error('Вкладка открыта для другого набора. Обновите страницу Family Finder.');
    }
    const key = JSON.stringify([kit, kitContext]);
    if (!cached || cached.key !== key || Date.now() >= cached.expires) {
      cached = {key, expires: Date.now() + lifetime, contacts: loadContacts(info, kitContext)};
    }
    const entry = cached;
    try {
      const contacts = await entry.contacts;
      if (shareMode()) {
        clear();
        throw new Error(privateMessage);
      }
      return contacts.get(email.trim().toLowerCase()) || [];
    } catch (error) {
      if (cached === entry) clear();
      throw error;
    }
  }

  return { find, clear, shareMode };
})();
