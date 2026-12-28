const {test,expect} = require('@playwright/test');
const path = require('path');
const go = async (page,sequence) => {
  for (const key of sequence.split(' ')) {
    if (/^\d+$/.test(key)) {
      await page.evaluate(code => {
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{keyCode:code,bubbles:true,cancelable:true}));
      },Number(key));
    } else await page.keyboard.press(({R:'ArrowRight',D:'ArrowDown',U:'ArrowUp',L:'ArrowLeft',OK:'Enter'})[key] || key);
  }
};
const focused = (page,selector) => expect(page.locator(selector).first()).toBeFocused({timeout:3000});
async function enter(page) {
  await page.goto('/');
  await focused(page,'#btn-demo');
  await go(page,'OK');
  await focused(page,'.hero [data-action=play]');
}
const errors = new WeakMap();
test.beforeEach(async ({page}) => {
  const caught = [];
  errors.set(page,caught);
  page.on('pageerror',e => caught.push(e.message));
});
test.afterEach(async ({page}) => { expect(errors.get(page)).toEqual([]); });

test('D-pad navigates the launcher, cancels the site handoff and confirms exit safely',async ({page})=>{
  await page.goto('/');
  await focused(page,'#btn-demo');
  await go(page,'L OK');
  await focused(page,'#dialog-cancel');
  await go(page,'10009 R R OK');
  await focused(page,'#editor [data-char=a]');
  await go(page,'OK');
  await expect(page.locator('#address')).toHaveValue('https://a');
  await go(page,'10009 L OK');
  await focused(page,'.hero [data-action=play]');
  await go(page,'10009');
  await focused(page,'#dialog-cancel');
  await go(page,'OK');
  await focused(page,'.hero [data-action=play]');
  await page.addScriptTag({path:path.join(__dirname,'../../navigation.test.js')});
});

test('HD remote search, series grid, details, saves, likes, history and focus return',async({page})=>{
  await page.setViewportSize({width:1280,height:720});
  await enter(page);
  await go(page,'U R OK');
  await focused(page,'#screen-series .poster-card');
  await go(page,'U R OK');
  await focused(page,'#screen-movies .poster-card');
  await go(page,'U R R OK');
  await focused(page,'[data-char=A]');
  await go(page,'R OK');
  await expect(page.locator('#search-input')).toHaveValue('B');
  await go(page,'U OK');
  await focused(page,'#results .poster-card');
  await go(page,'OK');
  await expect(page.locator('.hero-title')).toHaveText('Big Buck Bunny');
  await go(page,'R OK R OK');
  await expect(page.locator('[aria-pressed=true]')).toHaveCount(2);
  await go(page,'10009');
  await focused(page,'#results .poster-card');
  await expect(page.locator('[data-action=recent]')).toHaveText('B');
  await go(page,'U U L OK');
  await focused(page,'[data-value=mylist]');
  await expect(page.locator('.poster-card strong')).toHaveText('Big Buck Bunny');
  await go(page,'R OK D D OK');
  await expect(page.locator('.hero-title')).toHaveText('Big Buck Bunny');
  await go(page,'Escape U U U R R OK');
  await focused(page,'[data-value=history]');
  await expect(page.locator('.empty-state')).toContainText('15 days');
});

test('Settings remote, persistence across reload and safe cancel',async({page})=>{
  await enter(page);
  await go(page,'U R R R R R R OK');
  await focused(page,'[data-setting=theme]');
  await go(page,'OK D OK D OK');
  await expect(page.locator('html')).toHaveAttribute('data-theme','nothing');
  await expect(page.locator('html')).toHaveClass(/still/);
  await go(page,'R');
  await focused(page,'[data-setting=catalog]');
  await go(page,'OK');
  await expect(page.locator('#address')).toBeVisible();
  await go(page,'10009');
  await focused(page,'[data-setting=catalog]');
  await go(page,'D D D D D D');
  await focused(page,'[data-setting=clear-history]');
  await page.reload();
  await focused(page,'#btn-demo');
  await expect(page.locator('html')).toHaveAttribute('data-theme','nothing');
  expect(await page.evaluate(()=>window.NetMirrorTV.Storage.getPrefs().playerFitMode)).toBe('fill');
});

test('HTML5 video decodes, responds to remote keys, switches files and displays WebVTT',async({page})=>{
  await enter(page);
  await go(page,'OK');
  const video = page.locator('video');
  await expect.poll(()=>video.evaluate(v=>v.currentTime),{timeout:8000}).toBeGreaterThan(.65);
  await go(page,'19');
  expect(await video.evaluate(v=>v.paused)).toBeTruthy();
  await focused(page,'[data-player-action=playpause]');
  await go(page,'D');
  await focused(page,'[data-player-action=subs]');
  await go(page,'OK D OK');
  await expect.poll(()=>video.evaluate(v=>v.textTracks[0].cues?.length)).toBe(2);
  expect(await video.evaluate(v=>v.textTracks[0].mode)).toBe('showing');
  await go(page,'L OK D OK');
  await expect.poll(()=>video.evaluate(v=>v.videoHeight)).toBe(360);
  await expect.poll(()=>video.evaluate(v=>v.currentTime)).toBeGreaterThan(.5);
  expect(await video.evaluate(v=>v.paused)).toBeTruthy();
  await go(page,'D R OK');
  await expect(video).toHaveCSS('object-fit','cover');
  await go(page,'D');
  await focused(page,'#player-progress');
  await go(page,'R');
  await expect.poll(()=>video.evaluate(v=>v.currentTime)).toBeGreaterThan(4);
  await go(page,'412');
  await expect.poll(()=>video.evaluate(v=>v.currentTime)).toBeLessThan(.2);
  await go(page,'415');
  await expect.poll(()=>video.evaluate(v=>v.currentTime)).toBeGreaterThan(.6);
  await go(page,'10252');
  expect(await video.evaluate(v=>v.paused)).toBeTruthy();
  await go(page,'417 412 413');
  await expect(page.locator('#screen-player')).toBeHidden();
  await focused(page,'.hero [data-action=play]');
  expect(await video.evaluate(v=>v.getAttribute('src'))).toBeNull();
});

test('Episode resume retains parent and episode, prompt/next episode and Back restore the rail',async({page})=>{
  await enter(page);
  await go(page,'D R R OK OK D');
  await focused(page,'[data-ep=s1e1]');
  await go(page,'OK');
  await expect.poll(()=>page.locator('video').evaluate(v=>v.currentTime)).toBeGreaterThan(.7);
  await go(page,'19 10009');
  await focused(page,'[data-ep=s1e1]');
  await go(page,'OK');
  await expect(page.locator('#dialog-title')).toHaveText('Resume playback?');
  await go(page,'10009 10009 10009');
  await focused(page,'.content-row .poster-card[data-id="s-001"][data-action=detail]');
  await go(page,'U');
  await focused(page,'[data-action=resume][data-ep=s1e1]');
  await go(page,'OK');
  await expect(page.locator('#player-title')).toContainText('Pilot');
  await expect.poll(()=>page.locator('video').evaluate(v=>v.currentTime)).toBeGreaterThan(.55);
  await expect(page.locator('#dialog-title')).toHaveText('Next episode',{timeout:10000});
  await go(page,'OK');
  await expect(page.locator('#player-title')).toContainText('Dead Freight');
  await expect.poll(()=>page.locator('video').evaluate(v=>v.currentTime)).toBeGreaterThan(.75);
  await go(page,'10009');
  await expect(page.locator('[data-action=resume][data-ep=s1e2]')).toHaveCount(1);
  await expect(page.locator('[data-action=resume][data-ep=s1e1]')).toHaveCount(0);
  expect(await page.evaluate(()=>NetMirrorTV.Storage.getHistory().map(x=>[x.episodeId,x.completed]))).toEqual([['s1e2',false],['s1e1',true]]);
});

test('Offline sample works, visibility release saves position and clears timers',async({page,context})=>{
  await enter(page);
  await context.setOffline(true);
  await expect(page.locator('#global-toast')).toContainText('Offline');
  await context.setOffline(false); // HTTP harness serves package assets locally.
  await go(page,'OK');
  await expect.poll(()=>page.locator('video').evaluate(v=>v.currentTime)).toBeGreaterThan(.6);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await focused(page,'.hero [data-action=play]');
  await go(page,'OK');
  await focused(page,'#dialog-confirm');
  await go(page,'OK');
  await expect.poll(()=>page.locator('video').evaluate(v=>v.currentTime)).toBeGreaterThan(.6);
  await go(page,'19 D OK 10009');
  await focused(page,'[data-player-action=subs]');
  await go(page,'10009');
  await focused(page,'.hero [data-action=play]');
});

test('4K scaling, remote speed setting, control timeout, reveal and stop',async({page})=>{
  await page.setViewportSize({width:3840,height:2160});
  await enter(page);
  const bounds=await page.locator('#app-scale').boundingBox();
  expect([bounds.width,bounds.height]).toEqual([3840,2160]);
  await go(page,'OK');
  await expect.poll(()=>page.locator('video').evaluate(v=>v.currentTime)).toBeGreaterThan(.2);
  await go(page,'19 U R OK U U OK');
  expect(await page.locator('video').evaluate(v=>v.playbackRate)).toBe(.5);
  await go(page,'D 412 415');
  await expect(page.locator('#player-controls')).toBeHidden({timeout:7200});
  await go(page,'L');
  await focused(page,'[data-player-action=playpause]');
  await go(page,'413');
  await expect(page.locator('#screen-player')).toBeHidden();
});

test('Unavailable storage, stale history and legacy episode identifiers',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('nmtv_continue',JSON.stringify([{id:'s1e2',parentId:'s-001',position:1,duration:5}]));
    localStorage.setItem('nmtv_history',JSON.stringify([{id:'demo-hero-1',watchedAt:Date.now()-17*86400000}]));
    Storage.prototype.setItem=()=>{throw new DOMException('Unavailable','QuotaExceededError');};
  });
  await enter(page);
  await expect(page.locator('[data-action=resume]')).toHaveAttribute('data-ep','s1e2');
  await go(page,'R R OK');
  await expect(page.locator('.hero [data-action=mylist]')).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>NetMirrorTV.Storage.getHistory().length)).toBe(0);
  await go(page,'U R R R OK');
  await expect(page.locator('.poster-card strong')).toHaveText('Midnight Signal');
});
