import {
  createState, house, holdings, adjacent, startWar, quick, begin, match, commit,
  advance, invest, investmentCost, investments, investmentValue, ally, lineup, houses,
  initializeProvisions, provisionIncome, training, trainingBlock, trainingOptions, trainPlayer,
  preparation, preparationBlock, prepareGame, matchState,
} from './sengoku-engine.js?v=012';
import {assignRosterNames} from './sengoku-roster.js?v=012';
import {realmView, realmHTML} from './realm-ui.js?v=012';
import {selectLineup,metrics,teamPlayers} from './engine.js?v=032e';import {AB,POS} from './roster.js?v=030';import {esc,mountLive,boxScore,lineupSummary,wireOrder,posBadge} from './chronicle-ui.js?v=032e';import {eventConfig,eventSettingsHTML,bindEventSettings,gameCelebration,skillLabels} from './chronicle-events.js?v=032e';

const key = 'sengoku-chronicle-v01:' + location.pathname.replace(/index\.html$/, '');
const app = document.querySelector('#app');
const warlords = './art-warlords.webp?v=011';
let s = null, target = null, tab = 'map';
let castleScope = 'owned', castleRegion = '';

function readState(raw) {
  const state = JSON.parse(raw);
  if (state?.version !== 1 || !state.castles || !state.players || !house(state.selected) || !state.treasury) {
    throw Error('保存形式不正');
  }
  return assignRosterNames(initializeProvisions(state));
}

try {
  const raw = localStorage.getItem(key);
  if (raw) s = readState(raw);
} catch (e) {
  app.textContent = '保存読込エラー ' + e.message;
  throw e;
}
const save = (state = s) => localStorage.setItem(key, JSON.stringify(state));
const q=id=>document.getElementById(id),on=(id,f)=>{if(q(id))q(id).onclick=f;};const options=(arr,v)=>arr.map(([k,n])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`).join('');const labels=['ミート','パワー','走力','肩力','守備','捕球','選球眼'];const name=id=>house(id)?.name??id;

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

function chooseMapCastle(c) {
  target = c.id;
  castleScope = c.owner === s.selected ? 'owned' :
    adjacent(s, s.selected).some(x => x.id === c.id) ? 'near' : 'all';
  castleRegion = '';
}

function changeState(change) {
  const next = structuredClone(s);
  change(next);
  save(next);
  const previousOwner = s.castles.find(c => c.id === target)?.owner;
  s = next;
  const castle = s.castles.find(c => c.id === target);
  if (castle && castle.owner !== previousOwner && castleScope !== 'all') chooseMapCastle(castle);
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
    castleScope = 'owned';
    castleRegion = '';
    target = null;
    tab = 'map';
    save();
    render();
  });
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
  const involved = w.attacker === s.selected || w.defender === s.selected;
  const prepBlock = preparationBlock(s);
  const prepared = w.preparedFor === s.selected;
  return `<section id="warPanel" class="war ${showArt ? 'has-art' : ''}" tabindex="-1" aria-labelledby="warTitle">
    ${showArt ? `<img class="war-art" src="${warlords}" alt="">` : ''}
    <div class="war-info">
      <h2 id="warTitle">${esc(c.name)} ${w.attacker === s.selected ? '攻略戦' : '防衛戦'} · ${w.need * 2 - 1}戦${w.need}勝</h2>
      <h1>${name(w.attacker)} ${w.wins.join(' − ')} ${name(w.defender)}</h1>
      <p>第${w.games.length + 1}戦 ${name(m.away)} vs ${name(m.home)}</p>
      <div class="bar">
        <button id="live" class="primary">1球采配</button><button id="quick">1試合高速</button><button id="all">決着まで</button>
      </div>
      ${involved ? `<div class="war-prep">
        <div><strong>次戦の支度</strong><small>ミート・制球 ＋${preparation.bonus}（上限120）</small></div>
        ${prepared ? '<span class="prep-status">支度済み</span>' : `<div>
          <button id="prepare" ${prepBlock ? 'disabled' : ''}>支度（${preparation.gold}金・兵糧${preparation.provisions}）</button>
          ${prepBlock ? `<small class="prep-status">${prepBlock}</small>` : ''}
        </div>`}
      </div>` : ''}
      <small class="war-stakes">合戦の決着で勝者が選手1名を獲得</small>
      ${w.games.length ? `<p>${w.games.map(g => `${name(g.teams[0])} ${g.score.join('−')} ${name(g.teams[1])}`).join(' / ')}</p>` : ''}
    </div>
  </section>`;
}

function render() {
  if (!s) return setup();
  const cs = holdings(s, s.selected);
  const wealth = cs.reduce((a, c) => a + c.koku, 0);
  const previousFilter = q('castleList')?.dataset.filter;
  const previousScroll = q('castleList')?.scrollTop ?? 0;
  const view = tab === 'map' ? realmView(s, castleScope, castleRegion, target) : null;
  if (view) target = view.castle?.id ?? null;
  const monthPanel = `<section class="month-tools">
    <label>月間育成 <select id="focus">${options([...AB.map((k, i) => [k, labels[i]]),
      ['velocity', '球速'], ['control', '制球'], ['stamina', 'スタミナ'], ['break', '変化量']], s.focus)}</select></label>
    <button id="month" class="primary" ${s.pending || !cs.length ? 'disabled' : ''}>翌月へ</button>
  </section>`;

  app.innerHTML = `
    <section class="campaign">
      <div class="campaign-title">
        <small>${s.year}年目 ${s.month}月</small>
        <h1>${esc(name(s.selected))} ${cs.length === s.castles.length ? '（天下統一！）' : cs.length ? '' : '（滅亡）'}</h1>
      </div>
      <dl class="campaign-metrics">
        ${[['拠点', cs.length + '/' + s.castles.length], ['石高指数', wealth], ['資金', s.treasury[s.selected] + '金'],
          ['兵糧', s.provisions[s.selected], '+' + provisionIncome(s, s.selected) + '/月'],
          ['攻略勝', s.wars.filter(w => w.attacker === s.selected && w.won).length]]
          .map(([label, value, gain]) => `<div><dt>${label}</dt><dd>${value}${gain ? `<small> ${gain}</small>` : ''}</dd></div>`).join('')}
      </dl>
    </section>
    <nav class="game-nav" aria-label="ゲーム画面">
      ${[['map', '領国'], ['roster', '選手・采配'], ['stats', '成績'], ['record', '戦歴'], ['settings', '設定']]
        .map(([id, label]) => `<button data-tab="${id}" aria-pressed="${tab === id}">${label}</button>`).join('')}
    </nav>
    <p class="err" id="err" role="alert"></p>
    ${s.pending ? warPanel() : ''}
    ${view ? `${realmHTML(s, view, monthPanel)}
      <section class="realm-news"><h2>情勢</h2><div class="log">${s.log.slice(0, 8).map(esc).join('<br>') || 'まだ合戦なし'}</div></section>`
    : tab === 'roster' ? roster() : tab === 'stats' ? stats() : tab === 'record' ? records() : settings()}
    <footer>非公式・仮想戦国野球。歴史上の城や武将の実際の能力を表すものではない。年代混成・拠点制。</footer>`;

  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    tab = b.dataset.tab;
    render();
    app.querySelector(`[data-tab="${tab}"]`)?.focus({preventScroll: true});
  });
  document.querySelectorAll('[data-castle-scope]').forEach(b => b.onclick = () => {
    castleScope = b.dataset.castleScope;
    castleRegion = '';
    render();
    app.querySelector(`[data-castle-scope="${castleScope}"]`)?.focus({preventScroll: true});
  });
  if (q('castleRegion')) q('castleRegion').onchange = e => {
    castleRegion = e.target.value;
    render();
    q('castleRegion').focus({preventScroll: true});
  };
  document.querySelectorAll('[data-castle-choice]').forEach(b => b.onclick = () => {
    target = b.dataset.castleChoice;
    render();
    app.querySelector(`[data-castle-choice="${target}"]`)?.focus({preventScroll: true});
  });
  document.querySelectorAll('[data-castle-map]').forEach(b => {
    const select = () => {
      chooseMapCastle(s.castles.find(c => c.id === b.dataset.castleMap));
      render();
      q('castleDetails')?.focus();
    };
    b.onclick = select;
    b.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select();
      }
    };
  });
  const list = q('castleList');
  if (list) {
    if (previousFilter === list.dataset.filter) list.scrollTop = previousScroll;
    const selected = list.querySelector('[aria-pressed="true"]');
    if (selected) {
      const top = selected.offsetTop;
      const bottom = top + selected.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    }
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
  on('prepare', () => {
    if (act(prepareGame)) q('live')?.focus({preventScroll: true});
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
    const state = matchState(s);
    app.innerHTML = '<div id="liveHost" class="live-host"></div>';
    mountLive(q('liveHost'), {
      s: state, match: m, gen: begin(s, state), title: '野球合戦',
      onFinish: async g => {
        changeState(next => commit(next, g));
        render();
        showResult();
      },
      onExit: () => render(),
    });
  });
  on('edit', edit);
  on('train', openTraining);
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
      const x = readState(await file.text());
      if (confirm('現在の保存を置き換える？')) {
        save(x);
        s = x;
        target = null;
        castleScope = 'owned';
        castleRegion = '';
        render();
      }
    } catch (e) {
      q('err').textContent = e.message;
    }
  };
  bindEventSettings(app, s, async x => { s.eventSettings = x; save(); });
}
function roster() {
  const ps = teamPlayers(s, s.selected);
  const starters = selectLineup(s, s.selected, 1);
  return `<section>
    <div class="row"><h2>スターティングオーダー</h2>
      <div class="roster-actions">
        <button id="train" class="primary">個別特訓</button>
        <button id="edit" ${s.pending ? 'disabled' : ''}>采配編集</button>
      </div>
    </div>
    <p id="trainingStatus" class="training-message" role="status"></p>
    ${lineupSummary(s, starters)}
  </section><section>
    <h2>武将名鑑（${ps.length}名）</h2>
    <div class="scroll"><table>
      <tr><th>選手</th><th>守備</th>${labels.map(k => `<th>${k}</th>`).join('')}<th>球速</th></tr>
      ${ps.map(p => `<tr><td>${esc(p.name)}</td>
        <td>${[...(p.pitch ? ['P'] : []), ...Object.keys(p.positions)].map(posBadge).join('')}</td>
        ${AB.map(k => `<td>${p.ratings[k]}</td>`).join('')}<td>${p.pitch?.velocity ?? '–'}</td></tr>`).join('')}
    </table></div>
  </section>`;
}

function openTraining() {
  const ps = teamPlayers(s, s.selected);
  const blocked = trainingBlock(s);
  popup('武将の個別特訓', `
    <p>1か月に1人。選んだ能力を上限まで最大＋${training.gain}上げます。</p>
    <p>手持ち ${s.treasury[s.selected]}金・兵糧${s.provisions[s.selected]}</p>
    <div class="training-fields">
      <label>選手 <select id="trainee">${options(ps.map(p => [p.id, p.name]))}</select></label>
      <label>能力 <select id="trainingSkill"></select></label>
    </div>
    <button id="confirmTraining" class="primary">特訓する（${training.gold}金・兵糧${training.provisions}）</button>
    ${blocked ? `<p class="training-message">${blocked}</p>` : ''}
    <p id="trainingError" class="err" role="alert"></p>`, d => {
    const player = d.querySelector('#trainee');
    const ability = d.querySelector('#trainingSkill');
    const confirmTraining = d.querySelector('#confirmTraining');
    const enable = () => {
      confirmTraining.disabled = Boolean(blocked || !ability.value || ability.selectedOptions[0]?.disabled);
    };
    const showSkills = () => {
      ability.innerHTML = '<option value="">能力を選ぶ</option>' + trainingOptions(s.players[player.value]).map(option => {
        const canImprove = option.after > option.current;
        return `<option value="${option.skill}" ${canImprove ? '' : 'disabled'}>
          ${skillLabels[option.skill]} ${option.current}${canImprove ? ` → ${option.after}` : '（上限）'}
        </option>`;
      }).join('');
      enable();
    };
    player.onchange = showSkills;
    ability.onchange = enable;
    showSkills();
    confirmTraining.onclick = () => {
      let result;
      try {
        changeState(next => { result = trainPlayer(next, player.value, ability.value); });
      } catch (e) {
        d.querySelector('#trainingError').textContent = e.message;
        return;
      }
      d.close();
      render();
      q('trainingStatus').textContent = `${s.players[player.value].name} · ${skillLabels[result.skill]} ${result.current} → ${result.after}`;
      q('train').focus();
    };
  });
}
function edit(){const ps=Object.values(s.players).filter(p=>p.team===s.selected),l=selectLineup(s,s.selected,1),cfg=s.lineups[s.selected],order=cfg.order??l.slots.map(x=>x.pos==='P'?'DH':x.pos),d=popup('采配編集',`<p>守備・打順・先発ローテーション（DH自動）</p>${POS.map(pos=>`<div class="row">${posBadge(pos)}<select data-pos="${pos}">${options([['','自動'],...ps.filter(p=>pos==='DH'||p.positions[pos]).map(p=>[p.id,p.name])],cfg[pos]??'')}</select><select data-ord="${pos}">${options(Array.from({length:9},(_,i)=>[String(i+1),String(i+1)]),String(order.indexOf(pos)+1))}</select></div>`).join('')}<h3>先発ローテーション</h3>${Array.from({length:5},(_,i)=>`<label>${i+1} <select data-rot>${options([['','自動'],...ps.filter(p=>p.pitch).map(p=>[p.id,p.name])],cfg.rotation?.[i]??'')}</select></label>`).join('')}<button id="saveLine" class="primary">保存</button><p id="lineErr" class="err"></p>`);wireOrder(d,d.querySelectorAll('[data-ord]'));d.querySelector('#saveLine').onclick=()=>{try{lineup(s,[...d.querySelectorAll('[data-ord]')].sort((a,b)=>+a.value-+b.value).map(x=>x.dataset.ord),Object.fromEntries([...d.querySelectorAll('[data-pos]')].map(x=>[x.dataset.pos,x.value])),[...d.querySelectorAll('[data-rot]')].map(x=>x.value).filter(Boolean));save();d.close();render();}catch(e){d.querySelector('#lineErr').textContent=e.message;}};}
function stats(){const f=v=>v==null?'–':v.toFixed(3);let ps=Object.values(s.players).filter(p=>p.team===s.selected);return `<section><h2>通算野球成績</h2><div class="scroll"><table><tr><th>選手</th><th>打率</th><th>HR</th><th>OPS</th><th>勝</th><th>奪三振</th><th>RA9</th></tr>${ps.sort((a,b)=>(s.stats[b.id]?.b[3]??0)-(s.stats[a.id]?.b[3]??0)).map(p=>{let st=s.stats[p.id],m=metrics(st);return `<tr><td>${esc(p.name)}</td><td>${f(m.avg)}</td><td>${st?.b[6]??0}</td><td>${f(m.ops)}</td><td>${st?.p[11]??0}</td><td>${st?.p[7]??0}</td><td>${f(m.ra9)}</td></tr>`}).join('')}</table></div></section>`;}
function transferDetails(t) {
  return `<strong>${esc(t.name)}</strong> <span>${esc(name(t.from))} → ${esc(name(t.to))}</span>`;
}

function records() {
  const recent = s.wars.slice(0, 40).map(w => `<li>
    <div class="war-record-title">
      <span>${w.year}年目 ${w.month}月</span>
      <strong>${esc(w.castle)}</strong>
      <span>${esc(name(w.attacker))} ${w.wins.join(' − ')} ${esc(name(w.defender))}</span>
      <span>${w.won ? '攻略成功' : '防衛成功'}</span>
    </div>
    ${w.transfer ? `<p class="war-record-move">移籍　${transferDetails(w.transfer)}</p>` : ''}
  </li>`).join('');
  return `<section>
    <div class="row"><h2>合戦の記録</h2><button id="last" ${s.last ? '' : 'disabled'}>直近試合詳細</button></div>
    ${recent ? `<ul class="war-records">${recent}</ul>` : '<p>まだ記録なし</p>'}
  </section><section>
    <h2>勢力ランキング</h2><div class="scroll"><table><tr><th>勢力</th><th>拠点</th><th>資金</th></tr>
    ${[...houses].sort((a, b) => holdings(s, b.id).length - holdings(s, a.id).length)
      .map(h => `<tr><td>${esc(h.name)}</td><td>${holdings(s, h.id).length}</td><td>${s.treasury[h.id]}</td></tr>`).join('')}
    </table></div>
  </section>`;
}
function settings(){return `<section><h2>演出</h2>${eventSettingsHTML(s)}<p>育成イベント設定はパイロットでは未適用。</p><h2>保存管理</h2><div class="bar"><button id="backup">バックアップ</button><label>復元<input id="file" type="file" accept=".json"></label><button id="reset">初期化</button></div></section>`;}
function showResult() {
  if (!s.last) return;
  const war = s.wars.find(w => w.index === s.last.index);
  const move = war?.transfer;
  const tookPlayer = move?.to === s.selected;
  const lostPlayer = move?.from === s.selected;
  const banner = move ? `<div class="transfer-result ${lostPlayer ? 'transfer-loss' : ''}">
    <small>${esc(war.castle)} · ${tookPlayer ? '選手を獲得' : lostPlayer ? '選手が流出' : '選手が移籍'}</small>
    <div>${transferDetails(move)}</div>
    ${move.reserve ? `<p>${esc(name(move.from))}が${esc(move.reserve.name)}を補充</p>` : ''}
  </div>` : '';
  const preparedCount = war?.games.filter(g => g.preparedFor === s.selected).length;
  const prep = preparedCount ? `<p class="training-message">試合支度を使用 · ${preparedCount}試合</p>` :
    s.last.preparedFor ? `<p class="training-message">${esc(name(s.last.preparedFor))}の試合支度が有効</p>` : '';
  popup('野球合戦結果', banner + prep + gameCelebration(s.last, s) + boxScore(s.last));
}
render();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
