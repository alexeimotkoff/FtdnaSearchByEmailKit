// Only native match objects are returned to Family Finder. Their eKit, actions and DNA data
// come from its own name search. Display names alone cannot distinguish two different kits.
const FtdnaEmailResults = (() => {
  const collator = new Intl.Collator(undefined, {sensitivity: 'base', numeric: true});
  const text = value => String(value ?? '').trim().toLowerCase();
  const testKey = value => text(value).replace(/[^a-z0-9]/g, '');

  function samePerson(contact, row, email) {
    if (contact.id && row.matchResultId != null && contact.id === String(row.matchResultId)) return true;
    if (contact.eKit && contact.eKit === row.eKit) return true;
    return !contact.id && !contact.eKit && text(row.email) === email && text(row.name) === text(contact.name);
  }

  function namesOfSurnames(row) {
    if (!Array.isArray(row.surnames)) return [];
    return row.surnames.map(item => typeof item === 'string' ? item : item?.surname || item?.name).filter(Boolean);
  }

  function sortValue(row, order) {
    switch (order) {
      case 1: return Number(row.sharedDna) || 0;
      case 2: return Number(row.longestBlock) || 0;
      case 3: return Number(row.xTotalCentimorgans) || 0;
      case 4: return row.mtDnaHaplogroup;
      case 5: return row.yDnaHaplogroup;
      case 6: return row.relationshipRangeId ?? row.ffRelationshipId ?? -(Number(row.sharedDna) || 0);
      case 7: return Date.parse(row.matchDate) || 0;
      case 8: return row.familyTreeRelationshipName;
      case 9: return namesOfSurnames(row).join(', ');
      case 10: return row.name;
      case 11: return row.firstName;
      case 12: return row.lastName;
      case 21: return row.mitotreeHaplogroup;
      default: return -(Number(row.sharedDna) || 0);
    }
  }

  function sortTogether(entries, request) {
    const direction = request.isAscending === false ? -1 : 1;
    entries.sort(({row:a}, {row:b}) => {
      const left = sortValue(a, request.orderBy);
      const right = sortValue(b, request.orderBy);
      const cmp = typeof left === 'number' && typeof right === 'number'
        ? left - right : collator.compare(left ?? '', right ?? '');
      return cmp * direction || collator.compare(a.name, b.name) || collator.compare(a.eKit, b.eKit);
    });
  }

  function readOnce(observable, signal) {
    return new Promise((resolve, reject) => {
      signal.throwIfAborted();
      let subscription;
      function stop() {
        subscription?.unsubscribe();
        reject(signal.reason);
      }
      signal.addEventListener('abort', stop, {once: true});
      function end() { signal.removeEventListener('abort', stop); }
      subscription = observable.subscribe({
        next(response) { end(); resolve(response); },
        error(error) { end(); reject(error); },
        complete() { end(); reject(new Error('FamilyTreeDNA вернул пустой ответ.')); }
      });
    });
  }

  function pageOf(response, rows, request) {
    const base = response.body;
    const offset = Math.max(0, Number(request.offset) || 0);
    const size = Math.max(1, Number(request.pageSize) || 25);
    const counts = {allCount: rows.length, paternalCount: 0, maternalCount: 0, bothCount: 0};
    const treeTypes = Object.create(null);
    const surnames = Object.create(null);
    const tests = Object.fromEntries(Object.keys(base.testsTaken || {}).map(key => [key, 0]));
    const testLabels = new Map(Object.keys(tests).map(label => [testKey(label), label]));
    for (const {row, sides} of rows) {
      if (sides.includes(1)) counts.paternalCount++;
      if (sides.includes(2)) counts.maternalCount++;
      if (sides.includes(3)) counts.bothCount++;
      if (row.familyTreeType != null) treeTypes[row.familyTreeType] = (treeTypes[row.familyTreeType] || 0) + 1;
      for (const name of new Set(namesOfSurnames(row))) {
        surnames[name] = (surnames[name] || 0) + 1;
      }
      for (const product of new Set(row.testsTaken || [])) {
        const key = testLabels.get(testKey(product)) || product;
        tests[key] = (tests[key] || 0) + 1;
      }
    }
    const side = Number(request.parentalFilter) || 0;
    const selected = rows.filter(item => !side || item.sides.includes(side)).map(item => item.row);
    const body = {...base, matches:selected.slice(offset, offset + size), offset, pageSize:size,
      totalCount:selected.length, familyTreeTypes:treeTypes, testsTaken:tests, topSurnames:surnames};
    for (const [field, filteredCount] of Object.entries(counts)) {
      body[field] = {...base[field], filteredCount};
    }
    return response.clone({body});
  }

  async function search(native, request, displayedKit, signal) {
    const email = text(request.searchTerm);
    const contacts = await FtdnaEmailReport.find(email, displayedKit);
    signal.throwIfAborted();
    const found = new Map();
    const matchedContacts = new Set();
    let sample;
    let unavailable;
    let contributingGroups = 0;

    async function readGroup(name, expected, size = 25) {
      let offset = 0;
      const previousPages = new Set();
      let contributed = false;
      while (true) {
        signal.throwIfAborted();
        const parameters = {...request, searchTerm:name, searchFields:2, useExactSearch:false,
          parentalFilter:null, offset, pageSize:size};
        const response = await readOnce(native(parameters), signal);
        const body = response.body;
        if (response.status !== 200 || !Array.isArray(body?.matches)) {
          unavailable = response;
          return;
        }
        sample ??= response;
        const batch = body.matches;
        // Preserve the server's treatment of a two-sided match when its full name result fits on one page.
        const completeGroup = offset === 0 && batch.length === body.totalCount;
        const countsBothOn = side => {
          const field = side === 1 ? 'paternalCount' : 'maternalCount';
          return completeGroup && Number(body[field]?.filteredCount) > batch.filter(row => Number(row.bucketType) === side).length;
        };
        const bothSides = [3, ...[1, 2].filter(countsBothOn)];
        for (const row of batch) {
          const contact = expected.find(item => samePerson(item, row, email));
          if (!contact) continue;
          matchedContacts.add(contact);
          const key = row.matchResultId != null ? 'id:' + row.matchResultId : 'kit:' + row.eKit;
          const bucket = Number(row.bucketType);
          if (!found.has(key)) {
            found.set(key, {row, sides:bucket === 3 ? bothSides : [bucket]});
            contributed = true;
          }
        }
        offset += batch.length;
        if (!batch.length || offset >= body.totalCount || expected.every(contact => matchedContacts.has(contact))) break;
        const signature = JSON.stringify(batch.map(row => [row.matchResultId, row.eKit]));
        if (previousPages.has(signature)) throw new Error('FamilyTreeDNA повторил страницу выдачи. Повторите поиск.');
        previousPages.add(signature);
      }
      if (contributed) contributingGroups++;
    }

    async function readNames(items, field) {
      const groups = new Map();
      for (const contact of items) {
        const name = contact[field]?.trim().replace(/\s+/g, ' ');
        if (!name) continue;
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(contact);
      }
      for (const [name, group] of groups) {
        await readGroup(name, group);
        if (unavailable) break;
      }
    }

    await readNames(contacts, 'name');
    if (!unavailable) {
      await readNames(contacts.filter(c => !matchedContacts.has(c) && c.shortName && text(c.shortName) !== text(c.name)), 'shortName');
    }
    // When the two views use different display names, resolve the remaining kits by ID in the native list.
    const unresolved = contacts.filter(contact => !matchedContacts.has(contact));
    if (!unavailable && unresolved.length) await readGroup('', unresolved, 100);
    if (unavailable) return unavailable;
    if (!sample) {
      // The native reducer needs real kit metadata even for its "No search results" view.
      sample = await readOnce(native({...request, searchTerm:'', offset:0, currentPage:0, pageSize:1}), signal);
      if (sample.status !== 200 || !Array.isArray(sample.body?.matches)) return sample;
    }
    signal.throwIfAborted();
    if (FtdnaEmailReport.shareMode()) throw new Error('Поиск по email недоступен, пока включён Share Mode.');
    const entries = [...found.values()];
    if (contributingGroups > 1) sortTogether(entries, request);
    return pageOf(sample, entries, request);
  }

  return {search};
})();
