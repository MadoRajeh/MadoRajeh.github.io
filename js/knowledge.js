(() => {
  'use strict';
  const rows = [
    ['Maya Santos','Operations manager','maya.santos@example.com','Workflow priorities, staffing and handover ownership','Process changes; a blocked handover','Tax treatment or production credentials','Process name, current blocker, impact, options and decision date','Email; urgent blocker via agreed team channel','Business owner if unresolved or outside budget'],
    ['Omar Haddad','Finance lead','omar.haddad@example.com','Invoice controls, payment review and reconciliations','Invoice mismatch; missing receipt; coding review','Campaign copy approval or hiring decisions','Invoice ID, supplier, amount, currency, due date and evidence link','Restricted finance email / approved finance folder','Budget owner for approval; authorised accountant for technical treatment'],
    ['Lena Cruz','Marketing lead','lena.cruz@example.com','Campaign plan, creative approval and channel definitions','Campaign brief; lead-quality definition; asset approval','Bank details, salary records or system passwords','Campaign ID, audience, objective, draft link and approval deadline','Project board + linked email thread','Business owner for conflicting priorities'],
    ['Eli Morgan','Technical lead','eli.morgan@example.com','Integrations, permissions and incident diagnosis','Failed sync; API scope; access request','Spend approval or accounting policy','Run ID, timestamp, expected/actual result and redacted logs','Issue tracker; incident channel for active outage','System owner for security or service-impact issues'],
    ['Nora Patel','People operations','nora.patel@example.com','Onboarding steps and personnel record access','Joiner checklist; policy location; onboarding owner','A colleague’s private pay or medical details','Employee reference, business need and requested access scope','Approved private HR channel','HR lead for sensitive or policy decisions'],
    ['Sam Rivera','Business owner','sam.rivera@example.com','Budget authority and cross-team tradeoffs','Scope change; unresolved ownership; budget approval','Routine status questions already owned by a team lead','Decision needed, options, cost, risk and recommendation','Decision memo + scheduled review','Named delegate when unavailable']
  ];
  const headers = ['Name (fictional)','Role','Email (example only)','Owns / decides','Ask about','Route elsewhere / do not request','Context to include','Preferred route','Escalate to'];
  const body = document.querySelector('#directory-body');
  if (!body) return;
  const search = document.querySelector('#directory-search');
  const status = document.querySelector('#directory-status');
  function render() {
    const term = search.value.trim().toLowerCase();
    const shown = rows.filter(row => row.join(' ').toLowerCase().includes(term));
    body.replaceChildren(...shown.map(row => {
      const tr = document.createElement('tr');
      row.forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.append(td); });
      return tr;
    }));
    status.textContent = `${shown.length} of ${rows.length} fictional contacts shown.`;
  }
  search.addEventListener('input', render);
  document.querySelector('#copy-directory').addEventListener('click', async () => {
    const data = [headers,...rows].map(row => row.join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(data);
      status.textContent = 'All 6 example contacts copied. Paste into cell A1 in Google Sheets.';
    } catch {
      status.textContent = 'Clipboard unavailable. Select the table text and copy it into Google Sheets manually.';
    }
  });
  render();
})();
