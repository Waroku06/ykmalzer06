'use strict';
const M = HandModel,
  C = MahjongCore;
const $ = (selector) => document.querySelector(selector);
const active = (on) => ' aria-pressed="' + Boolean(on) + '"';
const disabled = (on) => (on ? ' disabled' : '');
const label = (id, red = false) =>
  id > 26 ? C.tileLabel(id) : (red ? '赤五' : '一二三四五六七八九'[id % 9]) + '万筒索'[Math.floor(id / 9)];
const tile = (id, red = false) =>
  `<span class="tile"><img draggable="false" src="${C.tileAsset(id, red)}" alt="${label(id, red)}"></span>`;
const times = (items) => items.reduce((sum, x) => sum + x.remaining, 0);
const shanten = (n) => (n < 0 ? '和牌' : n === 0 ? '听牌' : n + ' 向听');
const points = (n) => n.toLocaleString('zh-CN');
const waitType = {
  ryanmen: '两面',
  penchan: '边张',
  kanchan: '嵌张',
  shanpon: '双碰',
  tanki: '单骑',
  kokushi: '单面',
  kokushi13: '十三面',
  chuuren13: '九面',
};
const names = (items) => items.map((x) => x.label || x.name).join('、');
function chips(items, select = -1) {
  return (
    '<div class="chips">' +
    items
      .map(({ id, red, remaining }, i) => {
        const contents = tile(id, red) + '<small>×' + remaining + '</small>';
        return select === -1
          ? `<span>${contents}</span>`
          : `<button data-wait="${i}"${active(i === select)}>${contents}</button>`;
      })
      .join('') +
    '</div>'
  );
}
function heading(title, note = '') {
  return `<div class="sub"><h3>${title}</h3><span class="muted">${note}</span></div>`;
}
function status(text, ready = false) {
  $('#status').className = ready ? 'good' : '';
  $('#status').textContent = text;
  $('#jump').textContent = (view.routes ? '役满分析' : '分析结果') + ' · ' + text;
}
function emptyOutput(title, text) {
  $('#output').innerHTML =
    `<div class="empty">${icon(view.routes ? 'crown' : 'layers')}<h3>${title}</h3><p>${text}</p></div>`;
}
function selectCase(analysis) {
  return analysis.cases[(view.riichi ? 'riichi' : 'dama') + (view.tsumo ? 'Tsumo' : 'Ron')];
}
function methodSwitch(hand) {
  const open = hand.melds.some((m) => m.type !== 'ankan');
  return `<div class="methods"><div class="seg">
    <button data-action="ron"${active(!view.tsumo)}>荣和</button>
    <button data-action="tsumo"${active(view.tsumo)}>自摸</button>
    </div><button role="switch" aria-checked="${view.riichi}" data-action="riichi"${disabled(open)}>${open ? '副露不可立直' : '立直'}<span class="toggle"></span></button></div>`;
}
function scorePanel(result) {
  if (!result?.score) return '<div class="score"><h3>无役，无法和牌</h3><p>宝牌不能单独构成和牌役。</p></div>';
  const { score, yakuman, yaku, han, fu, dora } = result;
  const limit = yakuman.length && fu ? '累计' + score.limit : score.limit;
  const total = `<div class="total">${points(score.total)}<small>点</small></div>`;
  const tags = (fu ? `<b>${han} 番</b><b>${fu} 符</b>` : '') + (limit ? `<strong>${limit}</strong>` : '');
  let html = `<div class="score"><div class="flex">${total}<div class="badges">${tags}</div></div>
    <div class="pay">${score.tsumo ? C.formatScore(score) : '荣和'} · ${waitType[result.waitType] || '和牌'}听牌</div></div>`;
  const rows = fu ? [...yaku] : yakuman;
  if (fu && dora) rows.push({ name: '宝牌', han: dora });
  html += heading('役种明细', rows.length + ' 项');
  html += rows
    .map(
      (item) =>
        `<div class="line"><span>${item.label || item.name}</span><b>${item.han ? item.han + ' 番' : item.multiplier > 1 ? item.multiplier + ' 倍役满' : '役满'}</b></div>`,
    )
    .join('');
  return html;
}
function comparisons(analysis, hand) {
  const open = hand.melds.some((m) => m.type !== 'ankan');
  return (
    '<details><summary>点数对照</summary>' +
    Object.entries(analysis.cases)
      .filter(([key]) => !open || key.startsWith('dama'))
      .map(([key, r]) => {
        const method =
          (open ? '' : key.startsWith('riichi') ? '立直 · ' : '默听 · ') +
          (key.endsWith('Ron') ? '荣和' : '自摸');
        return `<div class="line"><span>${method}</span><b>${r?.score ? points(r.score.total) + ' 点' : '无役'}</b></div>`;
      })
      .join('') +
    '</details>'
  );
}
function scoring(data, hand) {
  let html = '',
    analysis;
  if (data.kind === 'wait') {
    status('听牌', true);
    const { waits } = data;
    const types = new Set(waits.map((w) => w.id)).size;
    html = heading('听牌张', `<b>${types}</b> 种 · 共 <b>${times(waits)}</b> 张`) + chips(waits, view.wait);
    analysis = waits[view.wait].analysis;
  } else {
    analysis = data.analysis;
    status(selectCase(analysis)?.score ? '和牌' : '无役', !!selectCase(analysis)?.score);
    html = heading('和牌张', '点击切换和牌张') + '<div class="winners">';
    const seen = new Set();
    hand.tiles.forEach(({ id, red }, i) => {
      const key = String(id) + red;
      if (!seen.has(key))
        html += `<button data-win="${i}"${active(id === hand.tiles.at(-1).id && red === hand.tiles.at(-1).red)}>${tile(id, red)}</button>`;
      seen.add(key);
    });
    html += '</div>';
  }
  return html + methodSwitch(hand) + scorePanel(selectCase(analysis)) + comparisons(analysis, hand);
}
function efficiency(data) {
  status(shanten(data.shanten), data.shanten === 0);
  if (data.kind === 'draw') {
    const list = data.improvements;
    if (!list.length) return heading('暂无有效进张');
    return (
      heading('有效进张', list.length + ' 种 · 共 ' + times(list) + ' 张') +
      chips(list) +
      heading('摸牌后建议') +
      list
        .map(
          (item) =>
            `<div class="line"><span>摸 ${tile(item.id)}</span><span>打 ${item.discards.map((id) => tile(id)).join('')}</span></div>`,
        )
        .join('')
    );
  }
  return (
    heading('推荐切牌', '按进张数排序') +
    data.discards
      .map(
        (d, i) => `
    <details${i ? '' : ' open'}><summary>打 ${tile(d.id)}　${d.ukeire.length} 种 · ${times(d.ukeire)} 张</summary>
    ${chips(d.ukeire)}</details>`,
      )
      .join('')
  );
}
function routePanel(data, hand, normal) {
  const direct = normal.kind === 'complete' && selectCase(normal.analysis)?.yakuman;
  if (direct?.length) {
    status('役满和牌', true);
    return heading(names(direct)) + methodSwitch(hand) + scorePanel(selectCase(normal.analysis));
  }
  const rows = (data.improvements || [])
    .filter((x) => x.remaining > 0 || x.shanten < 0)
    .sort((a, b) => a.shanten - b.shanten);
  status(data.impossible ? '暂无路线' : shanten(data.shanten), data.shanten === 0);
  const wins = normal.kind === 'wait' ? normal.waits.filter((w) => selectCase(w.analysis)?.yakuman.length) : [];
  let html = normal.kind === 'wait' || normal.kind === 'complete' ? methodSwitch(hand) : '';
  if (wins.length) {
    html +=
      heading('当前可和的役满') +
      wins
        .map(
          (w) =>
            `<div class="line"><span>${tile(w.id, w.red)}${names(selectCase(w.analysis).yakuman)}</span><b>${points(selectCase(w.analysis).score.total)} 点</b></div>`,
        )
        .join('');
  } else if (data.yakumanOpportunity && normal.kind === 'wait')
    html += '<p>当前和法没有役满，可切换自摸或立直查看。</p>';
  if (!rows.length) return html + '<p>未找到 6 向听以内的役满路线。</p>';
  html += heading('役满路线', '含累计役满');
  for (const row of rows) {
    const cuts = (row.discards || []).map((id) => tile(id)).join('');
    const kan = Number.isInteger(row.kanAction) ? '暗杠 ' + tile(row.kanAction) : '';
    const draws = row.anyDraw ? '任意牌' : chips(row.draws || []);
    html += `<article><div class="flex"><b>${row.route || '役满'}</b><strong>${shanten(row.shanten)}</strong></div>
      ${kan ? '<div class="cuts">' + kan + '</div>' : ''}
      ${cuts ? '<div class="cuts">' + (M.size(hand) === 14 ? '先打' : '进张后打') + cuts + '</div>' : ''}
      <p>有效进张 · ${row.remaining} 张</p>${draws}</article>`;
  }
  return html + '<p>路线综合考虑各和法。剩余张数只扣除已录入的可见牌。</p>';
}
function renderResults() {
  if (!normal) return;
  $('#output').innerHTML = view.routes
    ? routePanel(routes, hand, normal)
    : ['wait', 'complete'].includes(normal.kind)
      ? scoring(normal, hand)
      : efficiency(normal);
}
