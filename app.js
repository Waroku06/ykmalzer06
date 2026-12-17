'use strict';
const examples = [
  ['三色同顺 · 三面听', '3456788m234p234s'],
  ['平和 · 两面听', '234567m345p2278s'],
  ['七对子 · 赤五', '1105p3388s11226z'],
  ['切牌练习', '12469m34588p2367s'],
  ['四暗刻 · 双碰听', '111m33p77s555666z'],
  ['国士无双 · 十三面', '19m19p19s1234567z'],
  ['纯正九莲宝灯', '1112345678999p'],
  ['大三元 · 和牌', '123p88s555666777z'],
];
const KEY = 'ykm06-v2-';
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(KEY + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(KEY + key, JSON.stringify(value));
  } catch {
    /* private mode */
  }
}
function example(index) {
  return { ...M.empty(), tiles: M.parse(examples[index][1]) };
}
let hand = load('hand', example(0));
const past = [],
  future = [];
const view = { mode: 'hand', routes: false, riichi: true, tsumo: false, wait: 0, redChi: false };
let normal = null,
  routes = null,
  worker = null,
  revision = 0,
  timer,
  toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2200);
}
function remember(h) {
  if (M.size(h) < 13) return;
  const key = M.summary(h);
  const history = load('history', []).filter((x) => M.summary(x) !== key);
  save('history', [h, ...history].slice(0, 24));
}
function commit(next, reset = false) {
  const error = M.error(next);
  if (error) return toast(error);
  if (JSON.stringify(next) === JSON.stringify(hand)) return;
  past.push(hand);
  if (past.length > 80) past.shift();
  future.length = 0;
  hand = next;
  if (reset) {
    view.mode = 'hand';
    view.redChi = false;
  }
  render();
}
function restore(from, to) {
  if (!from.length) return;
  to.push(hand);
  hand = from.pop();
  render();
}
function renderRack() {
  const count = M.size(hand);
  $('#count').textContent = count + ' / 14 张';
  const last = count === 14 ? hand.tiles.at(-1) : null;
  const tiles = M.sorted(hand.tiles.filter((t) => t !== last));
  const slot = (t) =>
    `<button data-remove="${hand.tiles.indexOf(t)}" title="移除${label(t.id, t.red)}">${tile(t.id, t.red)}</button>`;
  let html = tiles.map(slot).join('');
  html += Array.from({ length: Math.max(0, 13 - count) }, () => '<span class="slot"></span>').join('');
  html += last
    ? '<div class="last">' + slot(last) + '</div>'
    : '<button id="plus" class="slot last" aria-label="输入手牌">' + icon('plus') + '</button>';
  $('#rack').innerHTML = html;
  $('#undo').disabled = !past.length;
  $('#redo').disabled = !future.length;
  $('#clear').disabled = !count && !hand.dora.length && !hand.kita;
  $('#copy').disabled = !count;
}
function renderPalette() {
  const { mode } = view;
  $('#modes').innerHTML = Object.entries(M.kinds)
    .map(
      ([key, text]) =>
        `<button data-mode="${key}"${active(mode === key)}${disabled(key === 'chi' && hand.sanma)}>${text}</button>`,
    )
    .join('');
  $('#hint').innerHTML =
    mode === 'chi'
      ? `选择顺子的起始牌<label><input type="checkbox" id="red-chi" ${view.redChi ? 'checked' : ''}> 含赤五</label>`
      : mode === 'dora'
        ? '直接选择宝牌，系统会反推指示牌。'
        : mode === 'hand'
          ? ''
          : '点击牌面添加整组' + M.kinds[mode] + '。';
  const button = (id, red = false) => {
    const why = M.add(structuredClone(hand), mode, id, red || (mode === 'chi' && view.redChi));
    const unavailable = !!why;
    const full = mode === 'hand' && M.size(hand) === 14;
    const off = unavailable && (!full || !C.allowedTile(id, hand.sanma));
    const title = why || label(id, red);
    return `<button class="pick${red ? ' red' : ''}${off ? ' unavailable' : ''}" data-id="${id}" data-red="${Number(red)}" aria-disabled="${unavailable}" title="${title}">${tile(id, red)}</button>`;
  };
  const redAllowed = ['hand', 'pon'].includes(mode);
  $('#palette').innerHTML = ['万', '筒', '索', '字']
    .map((name, s) => {
      const numbers = Array.from({ length: s === 3 ? 7 : 9 }, (_, i) => button(s * 9 + i)).join('');
      return `<div class="row"><strong>${name}</strong>${numbers}${s !== 3 && redAllowed ? button(s * 9 + 4, true) : ''}</div>`;
    })
    .join('');
  let extra = hand.melds
    .map(
      (m, i) =>
        `<button class="meld" data-meld="${i}" title="移除副露">${M.kinds[m.type]}${M.meldTiles(m)
          .map((t) => tile(t.id, t.red))
          .join('')}${icon('close')}</button>`,
    )
    .join('');
  if (hand.dora.length)
    extra +=
      '<div class="doras">宝牌 ' +
      hand.dora
        .map(
          (id, i) =>
            `<button data-dora="${i}" title="移除宝牌，指示牌为${label(C.indicatorForDora(id, hand.sanma))}">${tile(id)}</button>`,
        )
        .join('') +
      '</div>';
  $('#extras').innerHTML = extra;
}
function rules() {
  const group = (key, title, labels, values) =>
    `<div><h3>${title}</h3><div class="seg" role="group" aria-label="${title}">${labels.map((text, i) => `<button data-rule="${key}" data-value="${values[i]}"${active(hand[key] === values[i])}>${text}</button>`).join('')}</div></div>`;
  $('#rules').innerHTML =
    group('sanma', '人数', ['四麻', '三麻'], [false, true]) +
    group('roundWind', '场风', ['东', '南', '西'], [27, 28, 29]) +
    group('seatWind', '自风', hand.sanma ? ['东', '南', '西'] : ['东', '南', '西', '北'], [27, 28, 29, 30]) +
    (hand.sanma
      ? `<div><h3>拔北</h3><div class="seg"><button id="minus" aria-label="减少拔北"${disabled(!hand.kita)}>−</button>${hand.kita}<button id="increase" aria-label="增加拔北"${disabled(M.error({ ...hand, kita: hand.kita + 1 }))}>+</button></div></div>`
      : '');
}
function changeRule(key, value) {
  const next = structuredClone(hand);
  next[key] = JSON.parse(value);
  if (key === 'sanma') {
    next.kita = 0;
    if (next.sanma) {
      const ok = (id) => C.allowedTile(id, true);
      next.tiles = next.tiles.filter((t) => ok(t.id));
      next.melds = next.melds.filter((m) => m.type !== 'chi' && m.tiles.every(ok));
      next.dora = next.dora.filter(ok);
      if (next.seatWind === 30) next.seatWind = 27;
      if (M.size(next) !== M.size(hand) || next.dora.length !== hand.dora.length)
        toast('已移除三麻不使用的牌和吃牌，可撤销');
    }
    // The 1m/9m indicator cycle changes when switching rules.
    while (M.error(next) && next.dora.length) {
      const i = next.dora.findIndex((id) => id === 8 || id === 0);
      if (i < 0) break;
      next.dora.splice(i, 1);
      toast('已移除指示牌冲突的万子宝牌，可撤销');
    }
  }
  commit(next, key === 'sanma');
}
function render() {
  save('hand', hand);
  if (hand.sanma && view.mode === 'chi') view.mode = 'hand';
  if (hand.melds.some((m) => m.type !== 'ankan')) view.riichi = false;
  view.wait = 0;
  renderRack();
  renderPalette();
  rules();
  normal = null;
  routes = null;
  analyze();
}
function certainYakuman(result) {
  return result.kind === 'complete' && Object.values(result.analysis.cases).every((c) => c?.yakuman.length);
}
function analyze() {
  const id = ++revision;
  worker?.terminate();
  clearTimeout(timer);
  const count = M.size(hand);
  const route = view.routes;
  $('#result-title').innerHTML = icon(route ? 'crown' : 'chart') + (route ? '役满分析' : '分析结果');
  document
    .querySelectorAll('[data-tab]')
    .forEach((b) => b.setAttribute('aria-pressed', (b.dataset.tab === 'routes') === route));
  if (count < 13) {
    status('录入中');
    return emptyOutput('还需 ' + (13 - count) + ' 张牌', '13 张分析听牌与进张，14 张计算和牌或推荐切牌。');
  }
  if (normal && (!route || routes || certainYakuman(normal))) return renderResults();
  status('计算中');
  emptyOutput(route ? '正在搜索役满路线' : '正在分析牌型', '');
  const finish = ({ result, error }, isRoute) => {
    if (id !== revision) return;
    worker?.terminate();
    worker = null;
    if (error) {
      status('未完成');
      return emptyOutput('无法完成分析', '请检查牌型，或重新选择分析模式。');
    }
    if (isRoute) routes = result;
    else {
      normal = result;
      remember(hand);
      if (route) {
        // With an unconditional yakuman there is no reason to search for another discard.
        if (certainYakuman(result)) {
          routes = {};
          return renderResults();
        }
        return run(true);
      }
    }
    renderResults();
  };
  function run(isRoute) {
    const local = () => {
      if (id !== revision) return;
      let result;
      try {
        result = M.analyze(hand, isRoute);
      } catch (error) {
        return finish({ error: error.message }, isRoute);
      }
      finish({ result }, isRoute);
    };
    if (location.protocol === 'file:' || !window.Worker) return setTimeout(local, 0);
    try {
      worker = new Worker('analysis-worker.js');
      worker.onmessage = (e) => finish(e.data, isRoute);
      worker.onerror = () => setTimeout(local, 0);
      worker.postMessage({ hand, route: isRoute });
    } catch {
      setTimeout(local, 0);
    }
  }
  timer = setTimeout(() => run(Boolean(normal)), 75);
}
const dialog = $('#dialog');
function modal(title, contents) {
  $('#dialog-title').textContent = title;
  $('#body').innerHTML = contents;
  if (!dialog.open) dialog.showModal();
}
function typing() {
  modal(
    '牌谱输入',
    `<form id="notation"><p>万 m　筒 p　索 s　字 z　赤五 0</p><p>东南西北白发中依次为 1–7z。最后一张为和牌张。</p>
    <input id="code" aria-label="牌谱" autocomplete="off" placeholder="123m456p789s1122z" maxlength="180" value="${M.notation(hand.tiles)}">
    <p id="error" role="alert"></p><p>输入手牌可保留场况，也可以粘贴本站复制的完整牌谱。</p>
    <button class="primary">载入手牌</button></form>`,
  );
  $('#code').select();
  $('#notation').onsubmit = (e) => {
    e.preventDefault();
    try {
      const next = M.importRecord($('#code').value, hand);
      const error = M.error(next);
      if (error) throw Error(error);
      dialog.close();
      commit(next, true);
    } catch (err) {
      $('#error').textContent = err.message;
    }
  };
}
function showHistory() {
  const list = load('history', []);
  modal(
    '历史记录',
    list.length
      ? '<p>仅在本机保留最近 24 副已分析的牌。</p>' +
          list.map((h, i) => `<button class="sample" data-history="${i}">${M.summary(h)}</button>`).join('') +
          '<button class="link" id="forget">清除历史记录</button>'
      : '<p>完成一次分析后，牌谱会自动保存在这里。</p>',
  );
}
async function copy() {
  const str = M.summary(hand);
  try {
    await navigator.clipboard.writeText(str);
    toast('已复制牌谱和场况');
  } catch {
    modal('复制牌谱', '<textarea id="manual" readonly></textarea>');
    $('#manual').value = str;
    $('#manual').select();
  }
}
const actions = {
  examples: () =>
    modal(
      '示例牌型',
      '<p>选择示例将载入对应的四麻场况，可撤销。</p>' +
        examples
          .map(
            ([name, code], i) =>
              `<button class="sample" data-example="${i}">${name}<code>${code}</code></button>`,
          )
          .join(''),
    ),
  clear: () => commit(M.empty(hand.sanma, hand.roundWind, hand.seatWind), true),
  copy,
  undo: () => restore(past, future),
  redo: () => restore(future, past),
  typing,
  plus: typing,
  history: showHistory,
  forget: () => {
    save('history', []);
    showHistory();
  },
  increase: () => commit({ ...hand, kita: hand.kita + 1 }),
  minus: () => commit({ ...hand, kita: hand.kita - 1 }),
  close: () => dialog.close(),
  jump: () => $('#analysis').scrollIntoView({ behavior: 'smooth' }),
  help: () =>
    modal(
      '使用说明',
      `<h3>录入牌型</h3><p>首次打开会载入示例牌。点清空开始，点击下方牌面加入，点击手牌或整组副露移除。支持 Ctrl / ⌘ + Z 撤销，Shift + Z 配合修饰键重做。</p>
    <h3>算番与切牌</h3><p>13 张显示听牌或有效进张，14 张可切换和牌张，未和牌则推荐切牌。杠按 3 张计入牌型。普通五和赤五分开计分，合并统计种类。剩余张数只扣除已录入的可见牌。</p>
    <h3>场况与宝牌</h3><p>默认东场南家、立直荣和。直接选择宝牌，非指示牌。三麻不能吃，拔北每张算 1 番，北为宝牌时额外计番。</p>
    <h3>役满分析</h3><p>在顶部切换分析模式，搜索 6 向听内的役满和累计役满路线。路线会综合考虑立直、荣和与自摸，属于牌型建议，不预测牌山和对手。</p>
    <p>沿用原项目的雀魂常用规则，不含本场棒、供托、振听或一发、岭上等特殊场况。</p>`,
    ),
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  // Preserve keyboard focus when rebuilding the palette or the settings controls.
  if (e.detail === 0 && (d.id || d.mode || d.rule)) {
    const selector = d.id
      ? '[data-id="' + d.id + '"][data-red="' + d.red + '"]'
      : d.mode
        ? '[data-mode="' + d.mode + '"]'
        : '[data-rule="' + d.rule + '"][data-value="' + d.value + '"]';
    queueMicrotask(() => $(selector)?.focus({ preventScroll: true }));
  }
  if (actions[b.id]) return actions[b.id]();
  if (d.tab) {
    view.routes = d.tab === 'routes';
    return analyze();
  }
  if (d.mode) {
    view.mode = d.mode;
    return renderPalette();
  }
  if (d.rule) return changeRule(d.rule, d.value);
  if (d.example || d.history) {
    dialog.close();
    return commit(d.example ? example(+d.example) : load('history', [])[+d.history], true);
  }
  if (d.wait || d.action) {
    if (d.wait) view.wait = +d.wait;
    if (d.action === 'riichi') view.riichi = !view.riichi;
    if (['tsumo', 'ron'].includes(d.action)) view.tsumo = d.action === 'tsumo';
    renderResults();
    $('#output')
      .querySelector(d.wait ? '[data-wait="' + d.wait + '"]' : '[data-action="' + d.action + '"]')
      ?.focus({ preventScroll: true });
    return;
  }
  const next = structuredClone(hand);
  if (d.id) {
    const why = M.add(next, view.mode, +d.id, !!Number(d.red) || (view.mode === 'chi' && view.redChi));
    if (why) return toast(why);
  } else if (d.win) next.tiles.push(...next.tiles.splice(+d.win, 1));
  else if (d.remove) next.tiles.splice(+d.remove, 1);
  else if (d.meld) next.melds.splice(+d.meld, 1);
  else if (d.dora) next.dora.splice(+d.dora, 1);
  else return;
  commit(next);
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'red-chi') {
    view.redChi = e.target.checked;
    renderPalette();
  }
});
document.addEventListener('keydown', (e) => {
  if (dialog.open || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
  e.preventDefault();
  if (e.shiftKey) actions.redo();
  else actions.undo();
});
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    dialog.close();
});
new IntersectionObserver(([entry]) =>
  $('#jump').classList.toggle('visible', !entry.isIntersecting && entry.boundingClientRect.top > 0),
).observe($('#analysis'));
render();
