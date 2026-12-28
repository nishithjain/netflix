// Use only a trusted, unpacked developer WGT. No server or file-origin overrides are needed.
const {chromium} = require('playwright');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

(async()=>{
  if (!process.argv[2]) throw new Error('Supply the directory of an extracted demo WGT.');
  const browser = await chromium.launch(process.env.TV_CHROME ? {executablePath:process.env.TV_CHROME} : {});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const errors = [], outbound = [];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',request=>{if(/^https?:/.test(request.url())) outbound.push(request.method());});
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(path.resolve(process.argv[2],'index.html')).href);
    await page.locator('#btn-demo').waitFor({timeout:6000});
    await page.keyboard.press('Enter');
    await page.locator('.hero [data-action=play]').waitFor({timeout:6000});
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('video').currentTime>.6,null,{timeout:8000});
    await page.keyboard.press('Enter');
    const video = page.locator('video');
    assert(await video.evaluate(v=>v.videoHeight===540 && v.paused));
    for(const k of ['ArrowDown','Enter','ArrowDown','Enter']) await page.keyboard.press(k);
    await page.waitForFunction(()=>document.querySelector('video').textTracks[0].cues?.length===2,null,{timeout:4000});
    await page.keyboard.press('Escape');
    assert.equal(await page.locator(':focus').getAttribute('data-action'),'play');
    assert.deepEqual(outbound,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS offline file launch, home, 540p decode, remote pause, two WebVTT cues, Back, zero HTTP requests');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
