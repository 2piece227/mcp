// 편의점·약국 아이템 테스트: 조리(컵라면·즉석밥·소시지), 약마다 맞는 병만 낫는지, 구급상자, 진통제·비타민·에너지 드링크
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=3'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const g = game, S = g.status, out = {};
    const use = id => { g.bag.add(id, 1); const i = g.bag.slots.findIndex(s => s && s.id === id); return useItem(g, i); };
    // 병 걸기
    const sickAll = () => { S.sick = 12; S.flu = 24; S.wound = 10; S.infect = true; };
    sickAll(); use('coldmed'); out.coldmed = [S.sick > 0, S.flu > 0, S.infect];
    sickAll(); use('digestive'); out.digestive = [S.sick > 0, S.flu > 0, S.infect];
    sickAll(); use('antiseptic'); out.antiseptic = [S.sick > 0, S.flu > 0, S.infect];
    sickAll(); g.stats.hp = 30; use('firstaid'); out.firstaid = [S.sick, S.flu, S.wound, S.infect, g.stats.hp];
    S.infect = false; S.wound = 5; use('antiseptic'); out.clean = S.clean;
    use('painkiller'); out.pain = S.painkill; use('vitamin'); out.vit = S.vitamin;
    g.player.stamina = 10; S.tired = true; use('energy'); out.energy = [g.player.stamina, S.tired, g.bag.has('bottle')];
    const m0 = g.mind.v; use('chocolate'); out.choco = +(g.mind.v - m0).toFixed(1);
    // 조리: 모닥불 앞
    const o = makeObject('campfire', g.player.x, g.player.y + 1); o.lit = true; g.objects.push(o);
    g.bag.add('water', 3);
    for (const id of ['cupramen', 'instantrice', 'sausage']) { g.bag.add(id, 1); const i = g.bag.slots.findIndex(s => s && s.id === id); g.quick[0] = i; g.quickSel = 0; out['label_' + id] = objectLabel(g, o); useObject(g, o); }
    out.cooked = ['cupramen_cooked', 'rice_hot', 'sausage_grilled'].map(id => id + ':' + g.bag.count(id)).join(' ');
    // 루팅표에 상비약이 더는 없는지
    out.noMedicine = !Object.values(LOOT_DBG()).some(L => L.table.some(t => t[0] === 'medicine'));
    return out;
  }).catch(e => 'ERR ' + e.message);
  console.log(JSON.stringify(r, null, 1));
  await p.screenshot({ path: SP + '/items_hud.png' });
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
