/* Fixtures are confined to Playwright. The test server never requests a third party. */
const { test, expect } = require('@playwright/test');
const sample = require('../../../assets/catalog.json');
function catalog() {
  const data = JSON.parse(JSON.stringify(sample));
  data.name = 'Local QA';
  data.hero.streamUrl = 'assets/flower.mp4';
  data.hero.genres = ['Drama','Thriller'];
  data.hero.cast = ['Test name'];
  data.hero.crew = ['Test crew'];
  data.hero.relatedIds = ['m-002'];
  data.rows[0].items.forEach(x => {
    delete x.streamUrl;
    (x.seasons || []).forEach(s=>s.episodes.forEach(e=>{e.streamUrl='assets/flower.mp4';}));
  });
  return data;
}
async function bundled(page,data) {
  await page.route('**/assets/start.json',r=>r.fulfill({json:{mode:'package'}}));
  await page.route('**/assets/library.json',r=>r.fulfill({json:data}));
  await page.goto('/');
}
test('Bundled feed is isolated and uses supplied credits, related IDs, genres and real media',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('nmtv_auth','legacy');
    localStorage.setItem('nmtv_mylist',JSON.stringify([{id:'demo-hero-1'}]));
  });
  await bundled(page,catalog());
  await expect(page.locator('#content-source-banner')).toHaveText('Local QA');
  await expect(page.locator('#btn-demo')).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem('nmtv_auth'))).toBeNull();
  await page.locator('[data-nav=mylist]').click();
  await expect(page.locator('.empty-state')).toBeVisible();
  await page.locator('[data-nav=movies]').click();
  await page.locator('[data-value=Drama]').click();
  await expect(page.locator('.poster-card')).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('.credits')).toContainText('Test name');
  await expect(page.locator('.credits')).toContainText('Test crew');
  await expect(page.locator('.poster-card strong')).toHaveText('Elephant Dream');
  await page.keyboard.press('Enter');
  await expect.poll(()=>page.locator('video').evaluate(v=>v.currentTime)).toBeGreaterThan(.1);
  await expect(page.locator('#player-source-badge')).toHaveText('Local QA');
  for(const action of ['quality','audio','subs']) await expect(page.locator('[data-player-action='+action+']')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.locator('.poster-card').click();
  await expect(page.locator('.unavailable')).toBeVisible();
  await expect(page.locator('[data-action=play]')).toHaveCount(0);
  await page.locator('[data-nav=search]').click();
  await page.fill('#search-input','test crew');
  await expect(page.locator('#results .poster-card strong')).toHaveText('Midnight Signal');
  await page.fill('#search-input','zzz');
  await expect(page.locator('#results')).toContainText('No matches');
});
test('Escaping, URL restrictions, artwork fallback, deduplication and grid paging',async({page})=>{
  const data = catalog();
  data.hero.title = '<img onerror="bad()" src="x">';
  data.hero.poster = 'javascript:void(0)';
  data.hero.backdrop = 'data:text/html,broken';
  data.hero.streamUrl = 'file:///etc/test';
  delete data.hero.qualities;
  data.rows[0].items.push(...Array.from({length:30},(_,i)=>({id:'test'+i,title:'Item '+i})));
  data.rows[0].items.push(data.rows[0].items[0]);
  await bundled(page,data);
  await expect(page.locator('.hero-title')).toHaveText(data.hero.title);
  await expect(page.locator('.hero-title img')).toHaveCount(0);
  await expect(page.locator('.feature-image')).toHaveAttribute('src',/placeholder.svg/);
  await expect(page.locator('[data-action=play]')).toHaveCount(0);
  await page.locator('.row-title [data-action=all]').first().click();
  await expect(page.locator('.poster-card')).toHaveCount(24);
  await page.locator('[data-action=more]').click();
  await expect(page.locator('.poster-card')).toHaveCount(34);
  await expect(page.locator('.poster-card').nth(24)).toBeFocused();
});
test('Bad and empty catalog recovery never switches to demo',async({page})=>{
  let n=0;
  await page.route('**/assets/start.json',r=>r.fulfill({json:{mode:'package'}}));
  await page.route('**/assets/library.json',r=>{
    n++;
    return n===1 ? r.fulfill({body:'{'}) : r.fulfill({json:n===2 ? {rows:[]} : catalog()});
  });
  await page.goto('/');
  await expect(page.locator('#dialog-message')).toContainText('JSON');
  await page.keyboard.press('Enter');
  await expect(page.locator('.empty-state')).toContainText('empty');
  await expect(page.locator('[data-action=refresh]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#content-source-banner')).toHaveText('Local QA');
});
test('Connect a public HTTPS catalog, reject private URL parts and cancel pending errors',async({page})=>{
  const addr='https://example.invalid/catalog.json';
  const data=catalog();
  delete data.hero.streamUrl;
  data.rows=[];
  delete data.hero.poster;
  delete data.hero.backdrop;
  const calls=[];
  await page.route(addr,async r=>{
    calls.push(r.request().method());
    if(calls.length>1) {
      await new Promise(resolve=>setTimeout(resolve,350));
      return r.fulfill({status:503,headers:{'access-control-allow-origin':'*'}});
    }
    return r.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto('/');
  await page.locator('#btn-catalog').click();
  for (const value of ['http://example.invalid/',addr+'?q=1',addr+'#part','https://user@example.invalid/']) {
    await page.fill('#address',value);
    await page.keyboard.press('Enter');
    await expect(page.locator('#editor-note')).toContainText('Use HTTPS');
  }
  await page.fill('#address',addr);
  await page.keyboard.press('Enter');
  await expect(page.locator('#content-source-banner')).toHaveText('Local QA');
  await page.locator('[data-nav=settings]').click();
  await page.locator('[data-setting=refresh]').click();
  await expect(page.locator('#busy')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-setting=refresh]')).toBeFocused();
  await page.waitForTimeout(580);
  await expect(page.locator('#dialog-overlay')).toBeHidden();
  expect(calls).toEqual(['GET','GET']);
});
test('Unsupported media opens actionable retry, Back restores the play button',async({page})=>{
  const data=catalog();
  data.hero.streamType='dash';
  await bundled(page,data);
  await page.locator('.hero [data-action=play]').click();
  await expect(page.locator('#dialog-message')).toContainText('AVPlay');
  await page.keyboard.press('Enter');
  await expect(page.locator('#dialog-confirm')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.hero [data-action=play]')).toBeFocused();
});
test('AVPlay adapter contract only — preparation, track IDs, seek units, retry and stale events',async({page})=>{
  // No Samsung runtime is loaded here. Record the calls at the API boundary.
  await page.addInitScript(()=>{
    window.calls=[];
    window.sessions=[];
    const api={
      setListener(o){window.sessions.push(o);},
      prepareAsync(ok){Promise.resolve().then(ok);},
      getDuration(){return 90000;},
      getTotalTrackInfo(){return [{type:'AUDIO',index:2},{type:'AUDIO',index:4},{type:'TEXT',index:9}];},
      getCurrentStreamInfo(){return [{type:'AUDIO',index:2}];},
      seekTo(ms,ok){calls.push(['seek',ms]);ok();}
    };
    for(const k of ['open','play','pause','stop','close','setDisplayRect','setDisplayMethod','setSilentSubtitle','setSelectTrack']) {
      api[k]=(...a)=>{calls.push([k,...a]);};
    }
    window.webapis={avplay:api};
  });
  const data=catalog();
  data.hero.streamType='hls'; // Only the adapter sees the local test URI.
  await bundled(page,data);
  await page.locator('.hero [data-action=play]').click();
  await page.locator('[data-player-action=audio]').click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.locator('[data-player-action=subs]').click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.evaluate(()=>sessions[0].oncurrentplaytime(17000));
  await page.locator('[data-player-action=forward]').click();
  const calls=await page.evaluate(()=>window.calls);
  expect(calls).toContainEqual(['setDisplayRect',0,0,1920,1080]);
  expect(calls).toContainEqual(['setSelectTrack','AUDIO',4]);
  expect(calls).toContainEqual(['setSelectTrack','TEXT',9]);
  expect(calls).toContainEqual(['seek',27000]);
  await page.evaluate(()=>sessions[0].onerror('PLAYER_ERROR_CONNECTION_FAILED'));
  await expect.poll(()=>page.evaluate(()=>sessions.length)).toBe(2);
  await page.evaluate(()=>sessions[0].onstreamcompleted());
  await expect(page.locator('#screen-player')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>window.calls.slice(-2))).toEqual([['stop'],['close']]);
});

test('Season transition and auto-next use the selected series, with no keyboard dependency',async({page})=>{
  const data=catalog(), series=data.rows[0].items.find(x=>x.type==='series');
  series.seasons.push({name:'Season 2',episodes:[series.seasons[0].episodes.pop()]});
  data.hero=series;
  await page.addInitScript(()=>localStorage.setItem('nmtv_prefs',JSON.stringify({autoNext:true})));
  await bundled(page,data);
  await expect(page.locator('[data-action=seasons]')).toBeFocused();
  for(const key of ['Enter','ArrowRight','Enter'])await page.keyboard.press(key);
  await expect(page.locator('.episode-card')).toContainText('Dead Freight');
  for(const key of ['ArrowLeft','Enter','ArrowDown','Enter'])await page.keyboard.press(key);
  await expect(page.locator('#player-title')).toContainText('Pilot');
  await expect(page.locator('#player-title')).toContainText('Dead Freight',{timeout:11000});
  await expect(page.locator('#dialog-overlay')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-ep=s1e1]')).toBeFocused();
});

test('Long synopsis and credit lists open with a scrollable remote dialog',async({page})=>{
  const data=catalog();
  data.hero.description=data.hero.description.repeat(20);
  await bundled(page,data);
  await page.locator('.hero [data-action=detail]').click();
  for(const key of ['ArrowRight','ArrowRight','ArrowRight','Enter'])await page.keyboard.press(key);
  await expect(page.locator('#dialog-overlay')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  expect(await page.locator('#dialog-message').evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-action=about]')).toBeFocused();
});
