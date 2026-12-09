import {house, holdings, adjacent, attackBlock, allied, cost, needed, investments, roads, castleHarvest} from './sengoku-engine.js?v=012';
import {esc} from './chronicle-ui.js?v=032e';

const regions = [
  ['東北', '陸奥 出羽'],
  ['関東', '常陸 武蔵 相模 安房'],
  ['甲信・北陸', '越後 加賀 越前 信濃 甲斐'],
  ['東海', '美濃 尾張 三河 遠江 駿河 伊豆'],
  ['近畿', '近江 摂津 和泉 紀伊'],
  ['中国・四国', '備前 石見 出雲 安芸 周防 阿波 土佐'],
  ['九州', '豊前 筑前 肥前 肥後 豊後 日向 大隅 薩摩'],
].map(([region, provinces]) => [region, new Set(provinces.split(' '))]);
const provinceRegion = new Map(regions.flatMap(([region, provinces]) => [...provinces].map(p => [p, region])));
const geography = (a, b) => b.lat - a.lat || a.lon - b.lon;
const coastline = 'M412.6 106.9L413.2 143.0L400.0 171.0L406.1 188.5L387.9 213.2L343.1 229.6L281.6 231.8L231.8 271.7L208.2 258.3L206.8 232.1L145.9 239.8L104.5 256.3L63.5 257.0L99.0 282.8L75.6 342.2L54.1 356.2L52.1 356.2L36.1 343.4L44.7 311.8L22.5 301.6L8.3 277.6L41.4 266.9L59.7 244.9L94.9 226.8L120.6 202.8L190.3 192.4L227.7 199.6L264.3 137.3L287.7 154.0L339.0 119.0L358.9 105.4L380.9 62.6L374.9 23.3L384.0 9.7L432.8 9.7L443.8 37.6L443.8 73.0L412.6 106.9ZM131.4 250.9L151.3 254.9L165.6 240.2L191.3 247.8L195.8 259.8L176.1 281.0L161.8 269.7L143.8 277.9L134.5 298.3L111.7 288.4L112.0 271.8L131.4 250.9Z';

export function realmView(s, scope, region, target) {
  const owned = holdings(s, s.selected).sort(geography);
  const capital = owned.find(c => c.id === s.selected + '0');
  const neighbors = adjacent(s, s.selected);
  const nearby = new Set(neighbors.map(c => c.id));
  const blocks = new Map(neighbors.map(c => [c.id, attackBlock(s, c, s.selected, true)]));
  neighbors.sort((a, b) => Number(allied(s, s.selected, a.owner)) - Number(allied(s, s.selected, b.owner)) ||
    Number(Boolean(blocks.get(a.id))) - Number(Boolean(blocks.get(b.id))) || needed(a) - needed(b) || geography(a, b));
  const byRegion = Object.fromEntries([...regions.map(([label]) => label), 'その他'].map(label => [label, []]));
  for (const c of [...s.castles].sort(geography)) byRegion[provinceRegion.get(c.province) ?? 'その他'].push(c);

  const sections = scope === 'all'
    ? Object.entries(byRegion).filter(([label, cs]) => cs.length && (!region || region === label))
    : [['', scope === 'near' ? neighbors : capital ? [capital, ...owned.filter(c => c !== capital)] : owned]];
  const displayed = sections.flatMap(([, cs]) => cs);
  const castle = displayed.find(c => c.id === target) ?? displayed[0];
  return {castle, owned, neighbors, nearby, blocks, byRegion, sections, scope, region, capital};
}

function castleRows(s, view) {
  const scopes = [['owned', '自領', view.owned.length], ['near', '隣接', view.neighbors.length], ['all', '全国', s.castles.length]];
  return `<section class="castle-browser" aria-label="城の選択">
    <h2>城を選ぶ</h2>
    <div class="castle-scopes">${scopes.map(([id, label, count]) =>
      `<button type="button" data-castle-scope="${id}" aria-pressed="${view.scope === id}">
        ${label}<span>${count}</span>
      </button>`).join('')}</div>
    ${view.scope === 'all' ? `<label class="castle-region">地域
      <select id="castleRegion"><option value="">すべての地域</option>
        ${Object.entries(view.byRegion).filter(([, cs]) => cs.length).map(([region, cs]) =>
          `<option value="${esc(region)}" ${region === view.region ? 'selected' : ''}>${esc(region)}（${cs.length}）</option>`).join('')}
      </select></label>` : ''}
    <div id="castleList" class="castle-list" data-filter="${view.scope}/${esc(view.region)}">
      ${view.sections.some(([, cs]) => cs.length) ? view.sections.map(([label, cs]) =>
        `${label ? `<h3 class="castle-region-title">${esc(label)}</h3>` : ''}
        ${cs.map(c => castleRow(s, view, c)).join('')}`).join('')
        : `<p class="castle-empty">${view.scope === 'owned' ? '自領の城がありません。' : '自領と道でつながる敵城がありません。'}</p>`}
    </div>
  </section>`;
}

function castleRow(s, view, c) {
  const own = c.owner === s.selected;
  const neighbor = view.nearby.has(c.id);
  const state = c === view.capital ? '本拠' : own ? '自領' :
    neighbor ? view.blocks.get(c.id) || '出陣可' : '隣接外';
  const route = own || !neighbor ? '' : `<small>${needed(c)}勝先取 · ${cost(c)}金</small>`;
  return `<button type="button" class="castle-choice" data-castle-choice="${c.id}" aria-pressed="${c.id === view.castle?.id}">
    <span><strong>${esc(c.name)}</strong><small>${esc(c.province)} · ${esc(house(c.owner).name)}</small></span>
    <span class="castle-choice-state ${state === '出陣可' ? 'can-attack' : ''}">
      <span>${state}</span>${route}
    </span>
  </button>`;
}

function castleDetails(s, view) {
  const c = view.castle;
  if (!c) return '';
  const own = c.owner === s.selected;
  const near = view.nearby.has(c.id);
  const pact = allied(s, s.selected, c.owner);
  const block = attackBlock(s, c, s.selected, near);
  const planned = investments.find(option => option.id === c.plannedInvestment);
  return `<section id="castleDetails" class="castle-details" aria-labelledby="castleTitle" tabindex="-1">
    <div class="castle-heading">
      <div><small>${esc(c.province)} · ${esc(house(c.owner).name)}</small><h2 id="castleTitle">${esc(c.name)}</h2></div>
      <span class="castle-flag ${own ? 'flag-owned' : near && !block ? 'flag-attack' : ''}">
        ${c === view.capital ? '本拠' : own ? '自領' : pact ? '同盟中' : near ? '隣接' : '隣接外'}
      </span>
    </div>
    <dl class="castle-metrics">
      ${[['石高', c.koku], ['肥沃', c.fertility], ['商業', c.commerce], ['防御', c.defense], ['練習施設', 'Lv.' + c.level]]
        .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}
    </dl>
    <p class="castle-harvest">兵糧産出 <b>+${castleHarvest(c)}</b>／月</p>
    ${own ? `<div class="castle-actions"><button class="primary" id="domestic">内政</button>
      ${planned ? `<small class="investment-status">${planned.name}を予約済み</small>` : ''}
    </div>` : near ? `<div class="castle-actions">
      <button id="attack" class="attack-button" ${block ? 'disabled' : ''}>出陣（${cost(c)}金）</button>
      ${pact ? '' : `<button id="ally" ${s.pending || s.treasury[s.selected] < 50 ? 'disabled' : ''}>同盟（50金）</button>`}
    </div>
    <p class="castle-condition">${needed(c)}勝先取 · ${block || '敗戦で選手1名が相手方へ移籍'}</p>`
    : `<p class="castle-condition">${block}</p>`}
  </section>`;
}

function realmMap(s, view) {
  const point = c => [15 + (c.lon - 129.6) * 35, 15 + (40.8 - c.lat) * 35];
  const places = new Map(s.castles.map(c => [c.id, point(c)]));
  const owned = new Set(view.owned.map(c => c.id));
  const state = c => c.id === view.castle?.id ? 3 : owned.has(c.id) ? 2 : view.nearby.has(c.id) ? 1 : 0;
  const order = [...s.castles].sort((a, b) => state(a) - state(b));
  return `<section class="realm-map">
    <div class="realm-map-heading">
      <h2>領国地図</h2>
      <div class="map-legend" aria-label="地図凡例">
        <span><i class="map-dot-own"></i>自領</span>
        <span><i class="map-dot-near"></i>隣接</span>
        <span><i class="map-dot-far"></i>その他</span>
      </div>
    </div>
    <svg class="map" viewBox="0 0 455 365" xmlns="http://www.w3.org/2000/svg" aria-label="城の位置と自領からつながる道">
      <path d="${coastline}" class="map-land"/>
      ${roads.map(([a, b]) => {
        const [ax, ay] = places.get(a);
        const [bx, by] = places.get(b);
        return `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" class="${owned.has(a) || owned.has(b) ? 'map-road-near' : 'map-road'}"/>`;
      }).join('')}
      ${order.map(c => {
        const [x, y] = places.get(c.id);
        const selected = c.id === view.castle?.id;
        const kind = owned.has(c.id) ? 'own' : view.nearby.has(c.id) ? 'near' : 'far';
        const left = x > 383;
        return `<g class="node map-${kind}" data-castle-map="${c.id}" tabindex="${selected || kind !== 'far' ? 0 : -1}"
          role="button" aria-pressed="${selected}" aria-label="${esc(c.name)} ${esc(house(c.owner).name)}">
          <title>${esc(c.name)} · ${esc(house(c.owner).name)}</title>
          ${selected ? `<circle cx="${x}" cy="${y}" r="10" class="map-ring"/>` : ''}
          <circle cx="${x}" cy="${y}" r="9" class="map-hit"/>
          <circle cx="${x}" cy="${y}" r="${selected ? 5.5 : kind === 'far' ? 2.8 : 4.5}" class="map-point"/>
          ${selected ? `<text x="${x + (left ? -12 : 12)}" y="${Math.max(14, y - 7)}" text-anchor="${left ? 'end' : 'start'}">${esc(c.name)}</text>` : ''}
        </g>`;
      }).join('')}
    </svg>
  </section>`;
}

export function realmHTML(s, view, monthPanel) {
  return `<div class="realm-layout">
    <div class="realm-commands">${castleRows(s, view)}${castleDetails(s, view)}${monthPanel}</div>
    ${realmMap(s, view)}
  </div>`;
}
