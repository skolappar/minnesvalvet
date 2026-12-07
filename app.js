'use strict';
// Minnesvalvet – working memory for åk 3–6: hold something in your head, and do something with it.
// Four stations on the shared round (round.js). Nothing is timed against the child: a sequence is shown at
// an even pace when the child presses Visa, and the answer takes as long as it takes.

const sample = (a, n) => shuffle([...a]).slice(0, n);
// Waits that end when the child leaves the task (the engine runs ctx.cleanups).
const waiter = (ctx) => { const live = { on: true }; ctx.cleanups.push(() => { live.on = false; }); return (ms) => new Promise((res) => { setTimeout(() => { if (live.on) res(); }, ms); }); };

/* ---------- 1. Blinkraden – a path of squares ---------- */
function blinkTask(level) {
  const side = level === 1 ? 3 : 4; const len = level === 1 ? rnd(3, 4) : level === 2 ? rnd(5, 6) : rnd(4, 5); const back = level === 3;
  const shown = sample(Array.from({ length: side * side }, (_, i) => i), len); const want = back ? [...shown].reverse() : shown;
  let mine = []; let board; let btn; let say; let context; let phase; let run = 0;
  const place = (i) => `rad ${Math.floor(i / side) + 1}, ruta ${i % side + 1}`;
  const paint = (answer) => { for (const b of board.children) { const i = Number(b.dataset.i); const at = (answer || mine).indexOf(i); b.textContent = at >= 0 ? at + 1 : ''; b.classList.toggle('on', at >= 0); b.classList.toggle('right', !!answer && at >= 0); b.setAttribute('aria-label', at >= 0 ? `ruta, nummer ${at + 1}` : 'ruta'); } };
  const enter = () => { phase = 'answer'; board.classList.remove('showing'); btn.hidden = false; btn.textContent = '↻ Visa igen'; btn.className = 'secondary small'; say.innerHTML = back ? `Tryck på rutorna <b>baklänges</b> – den sista först. ${len} rutor.` : `Tryck på rutorna i samma ordning. ${len} rutor.`; };
  async function show() {
    const mark = ++run; const wait = waiter(context); phase = 'show'; mine = []; paint(); context.ready(false); btn.hidden = true; board.classList.add('showing'); say.textContent = 'Titta noga …';
    await wait(500);
    for (let k = 0; k < shown.length; k++) {
      if (mark !== run) return; const b = board.children[shown[k]]; b.classList.add('lit'); context.tone(330 + shown[k] * 28, 0.07, 0.25);
      await wait(620); b.classList.remove('lit'); await wait(230);
    }
    if (mark === run) enter();
  }
  return { level, checkLabel: 'Klar',
    why: back ? 'Säg vägen framlänges för dig själv och läs av den bakifrån. Siffrorna visar ordningen du skulle trycka i.' : 'Siffrorna visar ordningen. En väg är lättare att minnas som en figur – en hake, en trappa, ett Z – än som lösa rutor.',
    hints: ['Sätt ord på vägen medan den visas: ”uppe till vänster, mitten, nere till höger”. Ord stannar kvar längre än blinkar.', back ? 'Lär dig vägen framlänges först. Gå sedan igenom den i huvudet och tryck från slutet.' : 'Se vägen som en figur. Dra ett streck i tanken från ruta till ruta – vad liknar det?', `${back ? 'Du ska börja' : 'Vägen börjar'} här: ${place(want[0])}.`],
    render(host, ctx) {
      context = ctx; mine = []; phase = 'ready'; run++;
      host.append(el('p', 'question', back ? 'Rutorna blinkar i en ordning. Tryck på dem baklänges.' : 'Rutorna blinkar i en ordning. Tryck på dem i samma ordning.'));
      board = el('div', 'board pads'); board.style.setProperty('--cols', side);
      for (let i = 0; i < side * side; i++) {
        const b = el('button', 'cell pad'); b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-label', 'ruta');
        b.onclick = () => { if (phase !== 'answer') return; const at = mine.indexOf(i);
          if (at === mine.length - 1 && at >= 0) mine.pop(); else if (at < 0 && mine.length < len) mine.push(i); else return; // the last one tapped again is taken back
          ctx.tone(330 + i * 28, 0.06, 0.12); paint(); ctx.ready(mine.length === len); };
        board.append(b);
      }
      btn = el('button', 'primary', '▶ Visa'); btn.type = 'button'; btn.onclick = () => { if (phase === 'show' || phase === 'done') return; if (phase === 'answer') ctx.helped(); show(); };
      say = el('p', 'note', `${len} rutor kommer att blinka. Tryck på Visa när du är redo.`);
      const stage = el('div', 'stage col'); stage.append(board); const row = el('div', 'row'); row.append(btn, say); host.append(stage, row); ctx.ready(false);
    },
    check() {
      if (mine.length < len) return { msg: `Tryck på ${len} rutor – du har ${mine.length}.` };
      if (mine.every((x, k) => x === want[k])) return { ok: true };
      if (back && mine.every((x, k) => x === shown[k])) return { ok: false, msg: 'Det där är ordningen framlänges. Nu ska den baklänges: sista rutan först.' };
      const k = mine.findIndex((x, i) => x !== want[i]);
      return { ok: false, msg: k ? `${k === 1 ? 'Den första stämmer' : `De ${k} första stämmer`}, sedan blev det fel.` : 'Redan första rutan blev fel.' };
    },
    retry() { mine = []; paint(); context.ready(false); phase = 'again'; btn.textContent = '▶ Visa en gång till'; btn.className = 'primary'; say.textContent = 'Titta en gång till – och sätt ord på vägen den här gången.'; },
    onHint(k) { if (k === 3 && phase === 'answer' && mine[0] !== want[0]) { mine = [want[0]]; paint(); } },
    done() { run++; phase = 'done'; btn.hidden = true; say.textContent = ''; board.classList.remove('showing'); board.classList.add('locked'); paint(want); },
    auto(ok) { run++; enter(); mine = [...want]; if (!ok) [mine[0], mine[1]] = [mine[1], mine[0]]; paint(); context.ready(true); context.check(); } };
}

/* ---------- 2. Sifferkoden – digits, one at a time ---------- */
function codeDigits(len) {
  for (;;) { const d = Array.from({ length: len }, () => rnd(1, 9));
    if (d.some((x, i) => i && x === d[i - 1])) continue; // no digit twice in a row
    if (d.every((x, i) => !i || x - d[i - 1] === d[1] - d[0])) continue; // not 2 4 6 8
    return d; }
}
function kodTask(level) {
  const mode = level < 3 ? 'same' : pick(['back', 'sort']); const len = level === 1 ? rnd(4, 5) : level === 2 ? rnd(6, 7) : 5;
  const shown = codeDigits(len); const want = (mode === 'back' ? [...shown].reverse() : mode === 'sort' ? [...shown].sort((a, b) => a - b) : shown).join('');
  const how = { same: 'i samma ordning', back: '<b>baklänges</b> – den sista först', sort: '<b>i storleksordning</b> – den minsta först' }[mode];
  let pad; let padBox; let screen; let btn; let say; let context; let phase; let run = 0;
  const groups = (s) => s.replace(/(\d{2,3})(?=\d{2})/g, '$1 ');
  const enter = () => { phase = 'answer'; screen.textContent = '?'; screen.classList.remove('lit'); padBox.hidden = false; btn.hidden = false; btn.textContent = '↻ Visa igen'; btn.className = 'secondary small'; say.innerHTML = `Skriv siffrorna ${how}.`; context.ready(true); };
  async function show() {
    const mark = ++run; const wait = waiter(context); phase = 'show'; context.ready(false); btn.hidden = true; padBox.hidden = true; pad.set(''); say.textContent = 'Titta noga …'; screen.textContent = '·';
    await wait(600);
    for (const d of shown) { if (mark !== run) return; screen.textContent = d; screen.classList.add('lit'); context.tone(392, 0.05, 0.12); await wait(780); screen.textContent = ''; screen.classList.remove('lit'); await wait(240); }
    if (mark === run) enter();
  }
  return { level,
    why: mode === 'same' ? `Koden var <b>${groups(want)}</b>. Siffror är lättare att minnas i klumpar – som ett telefonnummer – än en i taget.` : mode === 'back' ? `Siffrorna kom som ${shown.join(' ')}. Baklänges blir det <b>${want.split('').join(' ')}</b>.` : `Siffrorna kom som ${shown.join(' ')}. I storleksordning blir det <b>${want.split('').join(' ')}</b>.`,
    hints: ['Säg siffrorna tyst för dig själv medan de visas – i en rytm, som en ramsa.', mode === 'same' ? 'Klumpa ihop dem två och två: ”fyrtiosju, tjugotre …” Då blir det hälften så många saker att hålla reda på.' : mode === 'back' ? 'Lär dig koden framlänges först, i klumpar om två. Skriv sedan den sista klumpen först.' : 'Leta efter den minsta siffran medan de visas och lägg den först. Bygg kön i huvudet, en siffra i taget.', `${mode === 'same' ? 'Koden' : 'Svaret'} börjar med ${want[0]} och ${want[1]}.`],
    render(host, ctx) {
      context = ctx; phase = 'ready'; run++;
      host.append(el('p', 'question', `En kod med ${len} siffror visas, en siffra i taget. Skriv den ${how}.`));
      screen = el('output', 'codescreen', '•••'); screen.setAttribute('aria-live', 'off');
      const stage = el('div', 'stage col'); stage.append(screen); host.append(stage);
      btn = el('button', 'primary', '▶ Visa'); btn.type = 'button'; btn.onclick = () => { if (phase === 'show' || phase === 'done') return; if (phase === 'answer') ctx.helped(); show(); };
      say = el('p', 'note', 'Tryck på Visa när du är redo.'); const row = el('div', 'row'); row.append(btn, say); host.append(row);
      pad = numPad(host, { label: 'Koden:', max: len }); padBox = host.lastChild; padBox.hidden = true; ctx.ready(false);
    },
    check() {
      const v = pad.text(); if (phase !== 'answer') return { msg: 'Tryck på Visa först.' };
      if (v.length < len) return { msg: `Koden har ${len} siffror – du har skrivit ${v.length}.` };
      if (v === want) return { ok: true };
      if (mode !== 'same' && v === shown.join('')) return { ok: false, msg: `Det där är siffrorna som de kom. Nu ska de ${mode === 'back' ? 'baklänges' : 'i storleksordning'}.` };
      if ([...v].sort().join('') === [...want].sort().join('')) return { ok: false, msg: 'Rätt siffror – men ordningen stämmer inte.' };
      const k = [...v].filter((c, i) => c === want[i]).length;
      return { ok: false, msg: `${k} av ${len} siffror står på rätt plats.` };
    },
    retry() { pad.set(''); padBox.hidden = true; context.ready(false); phase = 'again'; btn.textContent = '▶ Visa en gång till'; btn.className = 'primary'; say.textContent = 'Titta en gång till – klumpa ihop siffrorna den här gången.'; },
    done() { run++; phase = 'done'; btn.hidden = true; say.textContent = ''; pad.lock(); screen.textContent = groups(shown.join('')); screen.classList.add('solved'); },
    auto(ok) { run++; enter(); pad.set(ok ? want : want.slice(1) + (want[0] === '9' ? '8' : '9')); context.check(); } };
}

/* ---------- 3. Vad ändrades? – a picture that changes while it is hidden ---------- */
const KINDS = ['cirkel', 'kvadrat', 'triangel', 'stjärna', 'romb', 'sexhörning'];
const HUES = ['blå', 'orange', 'grön', 'lila', 'röd'];
const thingName = (t) => `${t.color} ${t.kind}`;
function bildTask(level) {
  const cols = level === 3 ? 4 : 3; const rows = level === 1 ? 2 : 3; const n = cols * rows;
  const all = KINDS.flatMap((kind) => HUES.map((color) => ({ kind, color }))); let first; do first = sample(all, n); while (KINDS.some((k) => first.filter((t) => t.kind === k).length > 3)); const then = first.map((t) => ({ ...t }));
  const spots = sample(Array.from({ length: n }, (_, i) => i), 3); const changed = []; const told = [];
  const recolour = (i) => { const t = first[i]; const free = HUES.filter((c) => c !== t.color && !first.some((o) => o.kind === t.kind && o.color === c)); then[i] = { kind: t.kind, color: pick(free) }; changed.push(i); told.push(`${thingName(t)} blev ${then[i].color}`); };
  const swap = (i, j) => { [then[i], then[j]] = [first[j], first[i]]; changed.push(i, j); told.push(`${thingName(first[i])} och ${thingName(first[j])} bytte plats`); };
  if (level === 1) recolour(spots[0]); else { swap(spots[0], spots[1]); if (level === 3) recolour(spots[2]); }
  const need = changed.length; const pickd = new Set(); let board; let btn; let say; let ask; let context; let phase; let peeking = false;
  const draw = (things, live) => { board.innerHTML = ''; things.forEach((t, i) => { const b = el('button', 'cell thing', shapeSVG(t)); b.type = 'button'; b.dataset.i = i; b.disabled = !live;
    b.onclick = () => { if (phase !== 'answer' || peeking) return; if (pickd.has(i)) pickd.delete(i); else if (pickd.size < need) pickd.add(i); else return; context.tone(pickd.has(i) ? 520 : 330, 0.06, 0.07); mark(); context.ready(pickd.size === need); };
    board.append(b); }); mark(); };
  const mark = (answer) => { for (const b of board.children) { const i = Number(b.dataset.i); b.classList.toggle('on', phase === 'answer' && !peeking && pickd.has(i)); b.classList.toggle('right', !!answer && changed.includes(i)); } };
  const asked = need === 1 ? 'En sak har ändrats. Tryck på den.' : need === 2 ? 'Två saker har bytt plats. Tryck på båda.' : 'Två saker har bytt plats och en har bytt färg. Tryck på alla tre.';
  const enter = () => { phase = 'answer'; peeking = false; board.classList.remove('blank'); draw(then, true); btn.hidden = false; btn.textContent = '↺ Visa första bilden'; btn.className = 'secondary small'; ask.textContent = asked; say.textContent = ''; context.ready(pickd.size === need); };
  async function hide() { const wait = waiter(context); phase = 'hide'; btn.hidden = true; say.textContent = '…'; board.classList.add('blank'); await wait(900); if (phase === 'hide') enter(); }
  return { level, checkLabel: 'Klar',
    why: `${told.join(', och ')}. Den som har satt ord på bilden – rad för rad – märker när ett ord inte stämmer längre.`.replace(/^./, (c) => c.toUpperCase()),
    hints: ['Sätt ord på bilden innan du gömmer den, rad för rad: ”blå cirkel, grön stjärna …” Ord är lättare att minnas än en hel bild.', 'Lägg märke till sådant som sticker ut: två likadana färger bredvid varandra, vad som står i hörnen, vilken färg det finns mest av.', `Titta i rad ${Math.floor(changed[0] / cols) + 1}.`],
    render(host, ctx) {
      context = ctx; phase = 'study'; pickd.clear(); peeking = false;
      host.append(ask = el('p', 'question', 'Titta på bilden så länge du vill. När du gömmer den ändras något.'));
      board = el('div', 'board things'); board.style.setProperty('--cols', cols);
      const stage = el('div', 'stage col'); stage.append(board); host.append(stage);
      btn = el('button', 'primary', 'Göm bilden'); btn.type = 'button';
      btn.onclick = () => { if (phase === 'study') { hide(); return; } if (phase !== 'answer') return;
        peeking = !peeking; if (peeking) { ctx.helped(); draw(first, false); btn.textContent = '↩ Tillbaka till den nya'; ask.textContent = 'Så här såg bilden ut först.'; ctx.ready(false); } else enter(); };
      say = el('p', 'note', `${n} saker. Ingen brådska.`); const row = el('div', 'row'); row.append(btn, say); host.append(row);
      draw(first, false); ctx.ready(false);
    },
    check() {
      if (phase !== 'answer' || pickd.size < need) return { msg: `Tryck på ${need === 1 ? 'en sak' : need === 2 ? 'två saker' : 'tre saker'} först.` };
      const hit = changed.filter((i) => pickd.has(i)).length; if (hit === need) return { ok: true };
      return { ok: false, msg: need === 1 ? 'Den är som förut.' : `${hit} av ${need} är rätt.` };
    },
    retry() { if (need === 1) pickd.clear(); else for (const i of [...pickd]) if (!changed.includes(i)) pickd.delete(i); mark(); context.ready(false); },
    done() { phase = 'done'; peeking = false; btn.hidden = true; say.textContent = ''; board.classList.remove('blank'); draw(then, false); mark(true); },
    auto(ok) { enter(); pickd.clear(); for (const i of changed) pickd.add(i); if (!ok) { pickd.delete(changed[0]); pickd.add(Array.from({ length: n }, (_, i) => i).find((i) => !changed.includes(i))); } mark(); context.ready(true); context.check(); } };
}

/* ---------- 4. Räknekedjan – carry one number through several steps ---------- */
function chain(level) {
  const steps = level + 2; const top = level === 1 ? 30 : level === 2 ? 100 : 200;
  for (;;) {
    let v = level === 1 ? rnd(3, 12) : rnd(4, 20); const start = v; const ops = []; let times = 0; let last = '';
    for (let tries = 0; ops.length < steps && tries < 60; tries++) {
      const kinds = level === 1 ? ['+', '−'] : level === 2 ? ['+', '−', '·'] : ['+', '−', '·', 'half', 'double'];
      const kind = pick(kinds.filter((x) => x !== last || x === '+' || x === '−')); let n; let to; let text;
      if (kind === '+') { n = rnd(2, level === 1 ? 9 : 15); to = v + n; text = `+ ${n}`; }
      else if (kind === '−') { n = rnd(2, level === 1 ? 9 : 15); to = v - n; text = `− ${n}`; }
      else if (kind === '·') { n = pick(level === 2 ? [2, 3, 10] : [2, 3, 4, 5]); to = v * n; text = `· ${n}`; }
      else if (kind === 'double') { to = v * 2; text = 'dubbelt'; }
      else { if (v % 2) continue; to = v / 2; text = 'hälften'; }
      if (to < 1 || to > top) continue;
      if (kind !== '+' && kind !== '−') times++;
      ops.push({ text, from: v, to }); v = to; last = kind;
    }
    if (ops.length !== steps || (level > 1 && !times) || (level === 3 && times < 2)) continue;
    return { start, ops, answer: v };
  }
}
function kedjaTask(level) {
  const c = chain(level); const total = c.ops.length; let at; let pad; let padBox; let screen; let btn; let say; let context; let phase;
  const told = `${c.start} ${c.ops.map((o) => `${/^[+−·]/.test(o.text) ? o.text : `→ ${o.text}`} = <b>${o.to}</b>`).join(', ')}`;
  const paint = () => { screen.innerHTML = at === 0 ? `<small>Börja med</small>${c.start}` : `<small>steg ${at} av ${total}</small>${c.ops[at - 1].text}`; btn.textContent = at < total ? 'Nästa steg ▸' : 'Klart – vad blev det?'; };
  const enter = () => { phase = 'answer'; screen.innerHTML = '<small>kedjan är slut</small>?'; padBox.hidden = false; btn.textContent = '↻ Visa kedjan igen'; btn.className = 'secondary small'; say.textContent = 'Vilket tal har du nu?'; context.ready(true); };
  const begin = () => { phase = 'steps'; at = 0; pad.set(''); padBox.hidden = true; btn.className = 'primary'; say.textContent = 'Räkna färdigt varje steg innan du går vidare. Bara ett steg syns åt gången.'; context.ready(false); paint(); };
  return { level,
    why: `Hela kedjan: ${told}. Bär bara med dig ett tal – svaret hittills – och släpp resten.`,
    hints: ['Räkna färdigt varje steg innan du trycker vidare. Du behöver bara bära med dig ett enda tal: svaret hittills.', 'Säg talet tyst för dig själv mellan stegen: ”tolv … tolv … plus fem, sjutton”.', `Efter ${total > 3 ? 'två steg' : 'första steget'} har du ${c.ops[total > 3 ? 1 : 0].to}.`],
    render(host, ctx) {
      context = ctx;
      host.append(el('p', 'question', `En räknekedja med ${total} steg. Håll talet i huvudet – vad blir det till slut?`));
      screen = el('output', 'codescreen chain'); const stage = el('div', 'stage col'); stage.append(screen); host.append(stage);
      btn = el('button', 'primary', ''); btn.type = 'button';
      btn.onclick = () => { if (phase === 'done') return; if (phase === 'answer') { ctx.helped(); begin(); return; } if (at < total) { at++; ctx.tone(440, 0.05, 0.08); paint(); } else enter(); };
      say = el('p', 'note', ''); const row = el('div', 'row'); row.append(btn, say); host.append(row);
      pad = numPad(host, { label: 'Talet:', max: 3 }); padBox = host.lastChild; begin();
    },
    check() {
      const v = pad.value(); if (phase !== 'answer') return { msg: 'Gå igenom kedjan först.' }; if (v === null) return { msg: 'Skriv ett tal med knapparna först.' };
      if (v === c.answer) return { ok: true };
      if (v === c.ops[total - 1].from) return { ok: false, msg: `Det hade du före sista steget. Kedjan slutar med ${c.ops[total - 1].text}.` };
      return { ok: false, msg: 'Något steg blev fel på vägen. Gå igenom kedjan en gång till.' };
    },
    retry() { begin(); },
    done() { phase = 'done'; btn.hidden = true; say.textContent = ''; pad.lock(); screen.innerHTML = `<small>svaret</small>${c.answer}`; screen.classList.add('solved'); },
    auto(ok) { enter(); pad.set(ok ? c.answer : c.answer + 1); context.check(); } };
}

/* ---------- the app ---------- */
const MAKERS = [blinkTask, kodTask, bildTask, kedjaTask];
thinkingApp({ id: 'minnesvalvet',
  stations: [
    { id: 'blink', glyph: '▣ ▢ ▣', name: 'Blinkraden', sub: 'rutor som blinkar – i vilken ordning?', n: 6, make: blinkTask,
      intro: '<p><b>Så går det till.</b> Några rutor blinkar, en i taget. Sedan trycker du på dem i samma ordning. Du bestämmer själv när det börjar, och du svarar i din egen takt.</p><p><b>Knepet:</b> sätt ord på vägen (”uppe, mitten, nere till höger”) eller se den som en figur. Tryckte du fel? Tryck på den sista rutan igen, så tas den bort.</p>',
      learned: 'hålla en ordning i huvudet med hjälp av ord och bilder – och vända på den (Lgr22: strategier för att minnas och lära).' },
    { id: 'kod', glyph: '4 7 2 …', name: 'Sifferkoden', sub: 'siffror, en i taget – minns koden', n: 6, make: kodTask,
      intro: '<p><b>Så går det till.</b> En kod visas, en siffra i taget. När den är slut skriver du hela koden.</p><p><b>Knepet:</b> klumpa ihop siffrorna. 4 7 2 3 9 1 är sex saker att minnas – ”fyrtiosju, tjugotre, nittioett” är bara tre. Det är därför telefonnummer skrivs i klumpar.</p>',
      demo(host) { host.append(el('div', 'stage seq', '<span class="num">4</span><span class="num">7</span><span class="num">2</span><span class="num">3</span><span class="num">9</span><span class="num">1</span><span class="arrow">→</span><span class="num solved">47</span><span class="num solved">23</span><span class="num solved">91</span>')); },
      learned: 'minnas fler siffror genom att klumpa ihop dem, och göra om det du minns – baklänges eller i storleksordning (Lgr22: strategier för att minnas och lära).' },
    { id: 'bild', glyph: '◆ ● ▲', name: 'Vad ändrades?', sub: 'bilden göms – något har hänt', n: 6, make: bildTask,
      intro: '<p><b>Så går det till.</b> Du får titta på en bild så länge du vill. När du gömmer den ändras något: en sak byter färg, eller två saker byter plats. Tryck på det som har ändrats.</p><p><b>Knepet:</b> titta inte bara – <i>säg</i> bilden, rad för rad. Då märker du när ett ord inte stämmer längre.</p>',
      learned: 'lägga en bild på minnet genom att beskriva den med ord och leta efter det som sticker ut (Lgr22: strategier för att minnas och lära).' },
    { id: 'kedja', glyph: '+ − ·', name: 'Räknekedjan', sub: 'räkna i huvudet, ett steg i taget', n: 6, make: kedjaTask,
      intro: '<p><b>Exempel först.</b> Börja med 6. Sedan + 4 – nu har du 10. Sedan · 2 – nu har du 20. Sedan − 5 – svaret är <b>15</b>.</p><p>Bara ett steg syns åt gången, och du går vidare när du själv vill. <b>Knepet:</b> bär bara med dig ett tal. När du har räknat ut 10 behöver du inte minnas 6 och + 4 längre.</p>',
      demo(host) { host.append(el('div', 'stage seq', '<span class="num">6</span><span class="arrow">+ 4</span><span class="num">10</span><span class="arrow">· 2</span><span class="num">20</span><span class="arrow">− 5</span><span class="num solved">15</span>')); },
      learned: 'räkna i flera steg i huvudet och bara bära med dig det du behöver (Lgr22: metoder för huvudräkning).' },
  ],
  mixed: { id: 'prov', glyph: 'Σ', name: 'Blandat prov', sub: 'åtta uppgifter från alla stationer', n: 8, make: (level, S) => MAKERS[S.i % 4](level, S),
    intro: '<p>Åtta uppgifter, två från varje station. Nivån klättrar när du svarar rätt på första försöket – ända upp till <b>Kluring</b>.</p><p>Använd knepen: sätt ord på det du ser, klumpa ihop, bär bara med dig det du behöver.</p>',
    learned: 'välja ett knep som passar – ord, klumpar eller bilder – när något ska hållas kvar i huvudet (Lgr22: strategier för att minnas och lära).' },
});
