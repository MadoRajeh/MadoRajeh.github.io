(() => {
  const form = document.querySelector('#reconciliation-form');
  if (!form) return;
  const result = document.querySelector('#reconciliation-result');
  const number = value => value.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
  function calculate() {
    const inputs = [...form.querySelectorAll('input')];
    if (inputs.some(input => !input.validity.valid || input.value.trim() === '')) {
      result.textContent = 'Enter a non-negative amount in every field, with up to two decimal places.';
      return;
    }
    // Integer cents avoid binary rounding in the reconciliation comparison.
    const [bank, ledger, deposits, cheques, fees] = inputs.map(input => Math.round(Number(input.value) * 100));
    const adjustedBank = bank + deposits - cheques;
    const adjustedLedger = ledger - fees;
    const difference = adjustedBank - adjustedLedger;
    result.replaceChildren();
    for (const text of [
      `Adjusted bank: ${number(adjustedBank / 100)} · Adjusted ledger: ${number(adjustedLedger / 100)}`,
      `Difference: ${number(difference / 100)}. ${difference === 0 ? 'The balances agree. Timing items still need follow-up and the fee needs a supported ledger entry.' : 'Unresolved difference: review the source records; do not add an unexplained balancing entry.'}`
    ]) {
      const p = document.createElement('p'); p.textContent = text; result.append(p);
    }
  }
  form.addEventListener('input', calculate);
  form.addEventListener('reset', () => requestAnimationFrame(calculate));
  calculate();
})();
