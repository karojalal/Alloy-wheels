{
  // Fill these in to switch on sending.
  const WHATSAPP = ''; // international format, digits only: 447700900000
  const EMAIL = '';

  const $ = id => document.getElementById(id);

  // Before and after slider
  const wipe = $('wipe'), box = wipe.parentElement;
  const slide = () => box.style.setProperty('--x', wipe.value + '%');
  wipe.addEventListener('input', slide);
  slide();

  // Finish picker: [name, main colour, highlight on the cut edge]
  const finishes = [
    ['Bright silver', '#c9ccd1', '#ffffff'],
    ['Anthracite', '#4a4d53', '#8b8f97'],
    ['Gloss black', '#1d1d20', '#6a6a70'],
    ['Black, diamond cut', '#232327', '#f4f5f7'],
    ['White', '#f1f1ee', '#ffffff'],
    ['Bronze', '#8a6238', '#d3a86f'],
  ];
  const set = document.querySelector('.swatches');
  set.insertAdjacentHTML('beforeend', finishes.map(([n, a, b], i) =>
    `<label><input type="radio" name="finish" value="${i}" ${i ? '' : 'checked'}><i style="--a:${a};--b:${b}"></i>${n}</label>`).join(''));
  let finish = finishes[0];
  const paint = () => {
    finish = finishes[set.querySelector(':checked').value];
    $('tryout').style.setProperty('--face', finish[1]);
    $('tryout').style.setProperty('--cut', finish[2]);
    $('finish-name').textContent = finish[0].toLowerCase();
  };
  set.addEventListener('change', paint);
  paint();
  $('use-finish').addEventListener('click', () => {
    $('q-job').value = /diamond/.test(finish[0]) ? 'Diamond cut refurbishment' : 'Colour change';
    $('q-notes').value = 'Finish: ' + finish[0];
  });
  $('trade-link').addEventListener('click', () => { $('q-job').value = 'Trade account'; });

  // Quote form: writes a message for the customer to send. Nothing is stored or sent by the site.
  const form = $('quote-form');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const text = [
      `Hi, I'd like a quote please.`,
      `Name: ${d.name}`,
      d.postcode && `Postcode: ${d.postcode}`,
      d.car && `Car: ${d.car}`,
      `Wheels: ${d.count}, size: ${d.size.toLowerCase()}`,
      `Job: ${d.job}`,
      d.notes && `Details: ${d.notes}`,
      `Photos attached.`,
    ].filter(Boolean).join('\n');
    $('message').textContent = text;
    if (WHATSAPP) { $('send-wa').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`; $('send-wa').hidden = false; }
    if (EMAIL) { $('send-mail').href = `mailto:${EMAIL}?subject=${encodeURIComponent('Wheel quote request')}&body=${encodeURIComponent(text)}`; $('send-mail').hidden = false; }
    $('not-live').hidden = Boolean(WHATSAPP || EMAIL);
    $('result').hidden = false;
    $('result').focus();
  });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('message').textContent); $('copy').textContent = 'Copied'; }
    catch { $('copy').textContent = 'Select the text above to copy'; }
  });
}
