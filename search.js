(() => {
  'use strict';

  const inputSelector = 'app-toolbar .search-box input';
  const matchesPage = /^\/my\/familyfinder\/matches(?:\/|$)/i;
  const fullEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
  let pageRequire;
  let installed = false;
  let timer;
  let pending;
  let retainedQuery;

  function kitNumber() {
    const label = document.querySelector('.kit-number')?.textContent || '';
    return label.match(/Kit\s*No\.?\s*:?\s*([\w-]+)/i)?.[1].toUpperCase() || '';
  }

  function notice(message) {
    let node = document.getElementById('ftdna-email-notice');
    if (!message) { node?.remove(); return; }
    if (!node) {
      const header = document.querySelector('.matches-app > .matches-toolbar-container, .matches-app > .matches-header');
      if (!header) return;
      node = document.createElement('p');
      node.id = 'ftdna-email-notice';
      node.setAttribute('role', 'status');
      header.after(node);
    }
    node.textContent = message;
  }

  function cancelPending() {
    if (!pending) return;
    const previous = pending;
    pending = undefined;
    previous.abort();
  }

  // Detail/Table navigation recreates the unbound input while the site's search state survives.
  const toolbarChanges = new MutationObserver(records => {
    if (!retainedQuery || !matchesPage.test(location.pathname) || retainedQuery.kit !== kitNumber() ||
        retainedQuery.context !== location.search) {
      forgetQuery();
      return;
    }
    for (const change of records) {
      for (const node of change.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches(inputSelector)) restoreInput(node);
        node.querySelectorAll(inputSelector).forEach(restoreInput);
      }
    }
  });

  function restoreInput(input) {
    if (!input.value) input.value = retainedQuery.value;
  }

  function rememberQuery(value) {
    if (retainedQuery && retainedQuery.value !== value) forgetQuery();
    retainedQuery = {value, kit:kitNumber(), context:location.search};
    document.querySelectorAll(inputSelector).forEach(restoreInput);
    toolbarChanges.observe(document.querySelector('app-root') || document.body, {childList:true, subtree:true});
  }

  function forgetQuery() {
    toolbarChanges.disconnect();
    if (!retainedQuery) return;
    // The desktop and mobile search boxes coexist. Clear the copy in the other layout as well.
    for (const input of document.querySelectorAll(inputSelector)) {
      if (input.value === retainedQuery.value) input.value = '';
    }
    retainedQuery = undefined;
  }

  function install() {
    if (installed) return true;
    // Obtain the service used by the existing search. Match its own routes instead of a version-specific chunk number.
    const chunks = window.webpackChunkftdna;
    if (!chunks?.push) return false;
    if (!pageRequire) {
      chunks.push([['ftdna-email-results-v1'], {}, require => { pageRequire = require; }]);
    }
    if (!pageRequire?.m) return false;
    const moduleId = Object.keys(pageRequire.m).find(id => {
      const factory = Function.prototype.toString.call(pageRequire.m[id]);
      return factory.includes('/my/familyfinder/matches/') && factory.includes('chromosome-browser') &&
        factory.includes('parentalMatchingStatus');
    });
    if (!moduleId) return false;
    const service = Object.values(pageRequire(moduleId)).find(type =>
      typeof type?.prototype?.search === 'function' && typeof type.prototype.compareChromosomeBrowser === 'function');
    if (!service) return false;
    const original = service.prototype.search;
    service.prototype.search = function (request) {
      cancelPending();
      notice('');
      if (!matchesPage.test(location.pathname) || !fullEmail.test(String(request?.searchTerm || '').trim())) {
        forgetQuery();
        return original.call(this, request);
      }
      rememberQuery(request.searchTerm);
      const native = parameters => original.call(this, parameters);
      // HttpClient returns a cold Observable. Its constructor is the same RxJS version the page uses.
      const Observable = native({...request, searchTerm:'', offset:0, pageSize:1}).constructor;
      return new Observable(observer => {
        const controller = new AbortController();
        const displayedKit = kitNumber();
        pending = controller;
        function abort() { observer.complete(); }
        controller.signal.addEventListener('abort', abort, {once:true});
        FtdnaEmailResults.search(native, request, displayedKit, controller.signal).then(response => {
          if (controller.signal.aborted) return;
          if (displayedKit !== kitNumber()) throw new Error('Набор изменился. Обновите страницу Family Finder.');
          observer.next(response);
          observer.complete();
        }).catch(error => {
          if (controller.signal.aborted) return;
          const cause = typeof error?.message === 'string' ? error : new Error('Не удалось выполнить поиск Family Finder.');
          notice(cause.status ? 'FamilyTreeDNA вернул HTTP ' + cause.status + '.' : cause.message);
          observer.error(cause);
        });
        return () => {
          controller.signal.removeEventListener('abort', abort);
          if (pending === controller) pending = undefined;
          controller.abort();
        };
      });
    };
    installed = true;
    return true;
  }

  function isInput(element) {
    return element instanceof HTMLInputElement && element.matches(inputSelector) && matchesPage.test(location.pathname);
  }

  function submit(input) {
    input.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', code:'Enter', bubbles:true, cancelable:true}));
  }

  // The original key handler keeps the email in the site's search state. Its normal buttons,
  // paginator, table and profile dialog all continue to use that same state.
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !isInput(event.target)) return;
    clearTimeout(timer);
    if (fullEmail.test(event.target.value.trim()) && !install()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      notice('Не удалось подключиться к поиску Family Finder. Обновите страницу и повторите поиск.');
    }
  }, true);

  document.addEventListener('input', event => {
    const input = event.target;
    if (!isInput(input)) return;
    if (retainedQuery && input.value !== retainedQuery.value) forgetQuery();
    clearTimeout(timer);
    notice('');
    if (!event.isComposing && fullEmail.test(input.value.trim())) {
      timer = setTimeout(() => { if (input.isConnected) submit(input); }, 350);
    }
  }, true);

  document.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('app-toolbar .search-box button')) {
      forgetQuery();
      clearTimeout(timer);
      notice('');
    }
  }, true);

  window.addEventListener('pagehide', event => {
    if (!event.persisted) forgetQuery();
    clearTimeout(timer);
    cancelPending();
    FtdnaEmailReport.clear();
  });
})();
