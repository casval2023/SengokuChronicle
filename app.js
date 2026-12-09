import {
  createState, house, holdings, adjacent, cost, needed, allied, startWar, quick, begin, match, commit,
  advance, invest, investmentCost, investments, investmentValue, ally, lineup, houses, roads,
} from './sengoku-engine.js?v=011';
import {selectLineup,metrics} from './engine.js?v=032e';import {AB,POS} from './roster.js?v=030';import {esc,mountLive,boxScore,lineupSummary,wireOrder,posBadge} from './chronicle-ui.js?v=032e';import {eventConfig,eventSettingsHTML,bindEventSettings,gameCelebration} from './chronicle-events.js?v=032e';

const key = 'sengoku-chronicle-v01:' + location.pathname.replace(/index\.html$/, '');
const app = document.querySelector('#app');
const warlords = './art-warlords.webp?v=011';
let s = null, target = null, tab = 'map';
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    s = JSON.parse(raw);
    if (s.version !== 1 || !s.castles || !s.players) throw Error('保存形式不正');
  }
} catch (e) {
  app.textContent = '保存読込エラー ' + e.message;
  throw e;
}
const save = (state = s) => localStorage.setItem(key, JSON.stringify(state));
const q=id=>document.getElementById(id),on=(id,f)=>{if(q(id))q(id).onclick=f;};const options=(arr,v)=>arr.map(([k,n])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`).join('');const labels=['ミート','パワー','走力','肩力','守備','捕球','選球眼'];const name=id=>house(id)?.name??id;const pxy=c=>[15+(c.lon-129.6)*35,15+(40.8-c.lat)*35];

function popup(title, html, bind) {
  document.querySelector('dialog')?.remove();
  const d = document.createElement('dialog');
  d.setAttribute('aria-labelledby', 'dialogTitle');
  d.innerHTML = `<div class="dialog-head"><h2 id="dialogTitle">${esc(title)}</h2><button id="closeD" aria-label="閉じる">×</button></div><div class="dialog-body">${html}</div>`;
  document.body.append(d);
  d.querySelector('#closeD').onclick = () => d.close();
  d.onclose = () => d.remove();
  d.showModal();
  bind?.(d);
  return d;
}

function changeState(change) {
  const next = structuredClone(s);
  change(next);
  save(next);
  s = next;
}

function act(change) {
  try {
    changeState(change);
  } catch (e) {
    q('err').textContent = e.message;
    return false;
  }
  render();
  return true;
}

function setup() {
  app.innerHTML = `
    <section class="opening">
      <div class="opening-art">
        <img src="${warlords}" alt="バットと野球ボールを構えた戦国武将" fetchpriority="high">
        <h1>戦国の覇者は、野球で決まる。</h1>
      </div>
      <div class="opening-controls">
        <p>26勢力・56拠点。野球で城を争う群雄集結。</p>
        <label>大名家 <select id="choose">
          ${options(houses.map(h => [h.id, `${h.name}（${h.province}・${h.capital}）`]), 'oda')}
        </select></label>
        <button id="new" class="primary">新規開始</button>
      </div>
    </section>`;
  on('new', () => {
    s = createState(q('choose').value, Date.now() >>> 0);
    save();
    render();
  });
}
function map(){const coords=Object.fromEntries(s.castles.map(c=>[c.id,pxy(c)]));const can=new Set(adjacent(s,s.selected).map(c=>c.id));const sorted=[...s.castles].sort((a,b)=>Number(a.id===target)-Number(b.id===target));return `<svg class="map" viewBox="0 0 445 355" xmlns="http://www.w3.org/2000/svg"><path d="M412.6 106.9L413.2 143.0L400.0 171.0L406.1 188.5L387.9 213.2L343.1 229.6L281.6 231.8L231.8 271.7L208.2 258.3L206.8 232.1L145.9 239.8L104.5 256.3L63.5 257.0L99.0 282.8L75.6 342.2L54.1 356.2L52.1 356.2L36.1 343.4L44.7 311.8L22.5 301.6L8.3 277.6L41.4 266.9L59.7 244.9L94.9 226.8L120.6 202.8L190.3 192.4L227.7 199.6L264.3 137.3L287.7 154.0L339.0 119.0L358.9 105.4L380.9 62.6L374.9 23.3L384.0 9.7L432.8 9.7L443.8 37.6L443.8 73.0L412.6 106.9ZM131.4 250.9L151.3 254.9L165.6 240.2L191.3 247.8L195.8 259.8L176.1 281.0L161.8 269.7L143.8 277.9L134.5 298.3L111.7 288.4L112.0 271.8L131.4 250.9Z" fill="#526951" stroke="#81947a" stroke-width=".7"/> ${roads.map(([a,b])=>`<line x1="${coords[a][0]}" y1="${coords[a][1]}" x2="${coords[b][0]}" y2="${coords[b][1]}" stroke="#b5c2a9" stroke-opacity=".37" stroke-dasharray="2 3"/>`).join('')}${sorted.map(c=>{let [x,y]=coords[c.id];return `<g class="node" data-castle="${c.id}" tabindex="0" role="button" aria-label="${esc(c.name)} ${esc(name(c.owner))}"><circle cx="${x}" cy="${y}" r="${c.id===target?8:5}" fill="${house(c.owner).color}" stroke="${c.owner===s.selected?'#ffe099':can.has(c.id)?'#fff':'#33463a'}" stroke-width="${c.owner===s.selected||c.id===target?2:1}"/><title>${esc(c.name)}・${esc(name(c.owner))}</title>${c.id.endsWith('0')||c.id===target?`<text x="${x+6}" y="${y-5}">${esc(c.name)}</text>`:''}</g>`}).join('')}</svg><small>拠点の位置に基づく簡易図。道路・勢力境界は近似。</small>`;}
function castlePanel() {
  const c = s.castles.find(x => x.id === target) ?? holdings(s, s.selected)[0] ?? s.castles[0];
  target = c.id;
  const own = c.owner === s.selected;
  const neighbors = adjacent(s, s.selected);
  const near = neighbors.some(x => x.id === c.id);
  const pact = allied(s, s.selected, c.owner);
  const planned = investments.find(option => option.id === c.plannedInvestment);

  return `<h2>${esc(c.name)} · ${esc(c.province)}</h2>
    <p>${esc(name(c.owner))} ${pact ? '（同盟）' : ''}</p>
    <div class="summary">
      ${[['石高', c.koku], ['肥沃', c.fertility], ['商業', c.commerce], ['防御', c.defense]]
        .map(([label, value]) => `<div><small>${label}</small><b>${value}</b></div>`).join('')}
    </div>
    <p>練習施設 Lv.${c.level}　攻略 ${needed(c) * 2 - 1}戦${needed(c)}勝</p>
    ${own ? `<div class="bar"><button id="domestic">内政</button></div>
      ${planned ? `<p class="investment-status">${planned.name}を予約済み · 翌月完了</p>` : ''}`
      : `<div class="bar">
        <button id="attack" class="primary" ${s.pending || s.lastAttackTurn === s.turn || !near || pact || s.treasury[s.selected] < cost(c) ? 'disabled' : ''}>出陣（${cost(c)}金）</button>
        <button id="ally" ${!near || pact || s.treasury[s.selected] < 50 ? 'disabled' : ''}>同盟（50金）</button>
      </div>`}
    <label>拠点選択<select id="pickCastle">${options(s.castles.map(c => [c.id, `${c.name} / ${name(c.owner)}`]), target)}</select></label>
    <label>隣接攻略候補<select id="neighbor">${options([['', '選択'], ...neighbors.map(c => [c.id, c.name + ' / ' + name(c.owner)])], '')}</select></label>`;
}

function openDomestic() {
  const c = holdings(s, s.selected).find(c => c.id === target);
  const funds = s.treasury[s.selected];
  const planned = investments.find(option => option.id === c.plannedInvestment);
  const block = planned ? `${planned.name}を予約済みです。` : s.pending ? '合戦中は予約できません。' :
    funds < investmentCost ? '資金が不足しています。' : '';

  popup(`${c.name}の内政`, `
    <p>資金 ${funds}金 · 1拠点につき月1件。予約した投資は翌月に反映します。</p>
    ${block ? `<p class="investment-status">${block}</p>` : ''}
    <div class="investments">${investments.map(option => {
      const before = c[option.field];
      const after = investmentValue(c, option);
      const atLimit = after <= before;
      return `<div class="investment-row">
        <div><strong>${option.name}</strong><small>${option.label} ${before}${atLimit ? '（上限）' : ` → ${after}`}</small></div>
        <button class="primary" data-invest="${option.id}" aria-label="${option.name}を予約（${investmentCost}金）" ${block || atLimit ? 'disabled' : ''}>予約（${investmentCost}金）</button>
      </div>`;
    }).join('')}</div>
    <p id="investmentError" class="err" role="alert"></p>`, d => {
    d.querySelectorAll('[data-invest]').forEach(button => {
      button.onclick = () => {
        try {
          changeState(next => invest(next, c.id, button.dataset.invest));
        } catch (e) {
          d.querySelector('#investmentError').textContent = e.message;
          return;
        }
        d.close();
        render();
        q('domestic')?.focus();
      };
    });
  });
}

function warPanel() {
  const w = s.pending;
  const c = s.castles.find(c => c.id === w.target);
  const m = match(s);
  const showArt = eventConfig(s).effect !== 'off';
  return `<section id="warPanel" class="war ${showArt ? 'has-art' : ''}" tabindex="-1" aria-labelledby="warTitle">
    ${showArt ? `<img class="war-art" src="${warlords}" alt="">` : ''}
    <div class="war-info">
      <h2 id="warTitle">${esc(c.name)} ${w.attacker === s.selected ? '攻略戦' : '防衛戦'} · ${w.need * 2 - 1}戦${w.need}勝</h2>
      <h1>${name(w.attacker)} ${w.wins.join(' − ')} ${name(w.defender)}</h1>
      <p>第${w.games.length + 1}戦 ${name(m.away)} vs ${name(m.home)}</p>
      <div class="bar">
        <button id="live" class="primary">1球采配</button><button id="quick">1試合高速</button><button id="all">決着まで</button>
      </div>
      ${w.games.length ? `<p>${w.games.map(g => `${name(g.teams[0])} ${g.score.join('−')} ${name(g.teams[1])}`).join(' / ')}</p>` : ''}
    </div>
  </section>`;
}

function render() {
  if (!s) return setup();
  const cs = holdings(s, s.selected);
  const wealth = cs.reduce((a, c) => a + c.koku, 0);
  app.innerHTML = `
    <section>
      <small>${s.year}年目 ${s.month}月 · 群雄集結</small>
      <h1>${esc(name(s.selected))} ${cs.length === s.castles.length ? '（天下統一！）' : cs.length ? '' : '（滅亡）'}</h1>
      <div class="summary">
        <div><small>拠点</small><b>${cs.length}/${s.castles.length}</b></div>
        <div><small>石高指数</small><b>${wealth}</b></div>
        <div><small>資金</small><b>${s.treasury[s.selected]}</b></div>
        <div><small>攻略勝</small><b>${s.wars.filter(w => w.attacker === s.selected && w.won).length}</b></div>
      </div>
    </section>
    <div class="bar">
      ${[['map', '領国'], ['roster', '選手・采配'], ['stats', '成績'], ['record', '戦歴'], ['settings', '設定']]
        .map(([id, label]) => `<button data-tab="${id}" class="${tab === id ? 'primary' : ''}">${label}</button>`).join('')}
    </div>
    ${s.pending ? warPanel() : ''}
    ${tab === 'map' ? `<div class="grid">
      <section>${map()}</section>
      <section>${castlePanel()}<hr>
        <label>月間育成<select id="focus">${options([...AB.map((k, i) => [k, labels[i]]),
          ['velocity', '球速'], ['control', '制球'], ['stamina', 'スタミナ'], ['break', '変化量']], s.focus)}</select></label>
        <button id="month" class="primary" ${s.pending || !cs.length ? 'disabled' : ''}>翌月へ（内政・収入・育成）</button>
      </section>
    </div>
    <section><b>情勢</b><div class="log">${s.log.slice(0, 8).map(esc).join('<br>') || 'まだ記録なし'}</div></section>`
    : tab === 'roster' ? roster() : tab === 'stats' ? stats() : tab === 'record' ? records() : settings()}
    <p class="err" id="err" role="alert"></p>
    <footer>非公式・仮想戦国野球。歴史上の城や武将の実際の能力を表すものではない。年代混成・拠点制。</footer>`;

  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    tab = b.dataset.tab;
    render();
  });
  document.querySelectorAll('[data-castle]').forEach(b => {
    const select = () => {
      target = b.dataset.castle;
      render();
    };
    b.onclick = select;
    b.onkeydown = e => { if (e.key === 'Enter') select(); };
  });
  for (const id of ['pickCastle', 'neighbor']) {
    if (q(id)) q(id).onchange = e => {
      if (e.target.value) {
        target = e.target.value;
        render();
      }
    };
  }
  if (q('focus')) q('focus').onchange = e => { s.focus = e.target.value; save(); };
  on('domestic', openDomestic);
  on('attack', () => {
    if (act(next => startWar(next, target))) q('warPanel')?.focus();
  });
  on('ally', () => act(next => ally(next, next.castles.find(c => c.id === target).owner)));
  on('month', () => {
    if (act(advance)) q('warPanel')?.focus();
  });
  on('quick', () => { if (act(quick) && s.last) showResult(); });
  on('all', () => {
    if (act(next => {
      let n = 0;
      while (next.pending && n++ < 25) quick(next);
    }) && s.last) showResult();
  });
  on('live', () => {
    const m = match(s);
    app.innerHTML = '<div id="liveHost" class="live-host"></div>';
    mountLive(q('liveHost'), {
      s, match: m, gen: begin(s), title: '野球合戦',
      onFinish: async g => {
        changeState(next => commit(next, g));
        render();
        showResult();
      },
      onExit: () => render(),
    });
  });
  on('edit', edit);
  on('last', showResult);
  on('backup', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
    a.download = 'Sengoku-save.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  on('reset', () => {
    if (confirm('保存を消去して開始しますか？')) {
      localStorage.removeItem(key);
      s = null;
      setup();
    }
  });
  if (q('file')) q('file').onchange = async e => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      const x = JSON.parse(await file.text());
      if (x.version !== 1 || !x.castles || !x.players || !house(x.selected) || !x.treasury) throw Error('形式不正');
      if (confirm('現在の保存を置き換える？')) {
        save(x);
        s = x;
        render();
      }
    } catch (e) {
      q('err').textContent = e.message;
    }
  };
  bindEventSettings(app, s, async x => { s.eventSettings = x; save(); });
}
function roster(){const l=selectLineup(s,s.selected,1);return `<section><div class="row"><h2>スターティングオーダー</h2><button id="edit" ${s.pending?'disabled':''}>采配編集</button></div>${lineupSummary(s,l)}</section><section><h2>武将名鑑</h2><div class="scroll"><table><tr><th>選手</th><th>守備</th>${labels.map(k=>`<th>${k}</th>`).join('')}<th>球速</th></tr>${Object.values(s.players).filter(p=>p.team===s.selected).map(p=>`<tr><td>${esc(p.name)}</td><td>${[...(p.pitch?['P']:[]),...Object.keys(p.positions)].map(posBadge).join('')}</td>${AB.map(k=>`<td>${p.ratings[k]}</td>`).join('')}<td>${p.pitch?.velocity??'–'}</td></tr>`).join('')}</table></div></section>`;}
function edit(){const ps=Object.values(s.players).filter(p=>p.team===s.selected),l=selectLineup(s,s.selected,1),cfg=s.lineups[s.selected],order=cfg.order??l.slots.map(x=>x.pos==='P'?'DH':x.pos),d=popup('采配編集',`<p>守備・打順・先発ローテーション（DH自動）</p>${POS.map(pos=>`<div class="row">${posBadge(pos)}<select data-pos="${pos}">${options([['','自動'],...ps.filter(p=>pos==='DH'||p.positions[pos]).map(p=>[p.id,p.name])],cfg[pos]??'')}</select><select data-ord="${pos}">${options(Array.from({length:9},(_,i)=>[String(i+1),String(i+1)]),String(order.indexOf(pos)+1))}</select></div>`).join('')}<h3>先発ローテーション</h3>${Array.from({length:5},(_,i)=>`<label>${i+1} <select data-rot>${options([['','自動'],...ps.filter(p=>p.pitch).map(p=>[p.id,p.name])],cfg.rotation?.[i]??'')}</select></label>`).join('')}<button id="saveLine" class="primary">保存</button><p id="lineErr" class="err"></p>`);wireOrder(d,d.querySelectorAll('[data-ord]'));d.querySelector('#saveLine').onclick=()=>{try{lineup(s,[...d.querySelectorAll('[data-ord]')].sort((a,b)=>+a.value-+b.value).map(x=>x.dataset.ord),Object.fromEntries([...d.querySelectorAll('[data-pos]')].map(x=>[x.dataset.pos,x.value])),[...d.querySelectorAll('[data-rot]')].map(x=>x.value).filter(Boolean));save();d.close();render();}catch(e){d.querySelector('#lineErr').textContent=e.message;}};}
function stats(){const f=v=>v==null?'–':v.toFixed(3);let ps=Object.values(s.players).filter(p=>p.team===s.selected);return `<section><h2>通算野球成績</h2><div class="scroll"><table><tr><th>選手</th><th>打率</th><th>HR</th><th>OPS</th><th>勝</th><th>奪三振</th><th>RA9</th></tr>${ps.sort((a,b)=>(s.stats[b.id]?.b[3]??0)-(s.stats[a.id]?.b[3]??0)).map(p=>{let st=s.stats[p.id],m=metrics(st);return `<tr><td>${esc(p.name)}</td><td>${f(m.avg)}</td><td>${st?.b[6]??0}</td><td>${f(m.ops)}</td><td>${st?.p[11]??0}</td><td>${st?.p[7]??0}</td><td>${f(m.ra9)}</td></tr>`}).join('')}</table></div></section>`;}
function records(){return `<section><h2>勢力ランキング</h2><div class="scroll"><table><tr><th>勢力</th><th>拠点</th><th>資金</th></tr>${[...houses].sort((a,b)=>holdings(s,b.id).length-holdings(s,a.id).length).map(h=>`<tr><td>${esc(h.name)}</td><td>${holdings(s,h.id).length}</td><td>${s.treasury[h.id]}</td></tr>`).join('')}</table></div></section><section><h2>攻略戦歴</h2>${s.wars.slice(0,40).map(w=>`<p>${w.year}年${w.month}月 ${esc(name(w.attacker))} → ${esc(w.castle)} ${w.wins.join('−')} ${w.won?'攻略':'撤退'}</p>`).join('')||'まだ記録なし'}<button id="last" ${s.last?'':'disabled'}>直近試合詳細</button></section>`;}
function settings(){return `<section><h2>演出</h2>${eventSettingsHTML(s)}<p>育成イベント設定はパイロットでは未適用。</p><h2>保存管理</h2><div class="bar"><button id="backup">バックアップ</button><label>復元<input id="file" type="file" accept=".json"></label><button id="reset">初期化</button></div></section>`;}
function showResult(){if(s.last)popup('野球合戦結果',gameCelebration(s.last,s)+boxScore(s.last));}
render();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
