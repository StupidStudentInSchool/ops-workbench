const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('https://jimeng.jianying.com/s/5or0Nacyr_Q/?t=210', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(5000);

  const meta = await page.evaluate(() => {
    const v = document.querySelector('video');
    if (!v) return null;
    return { w: v.videoWidth, h: v.videoHeight, dur: v.duration };
  });
  console.log('Meta:', JSON.stringify(meta));

  const rect = await page.evaluate(() => {
    const v = document.querySelector('video');
    if (!v) return null;
    const r = v.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  });
  console.log('Rect:', JSON.stringify(rect));

  // Seek to 5s
  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (v) v.currentTime = 5;
  });
  await page.waitForTimeout(1500);

  // Screenshot method
  const out1 = '/tmp/jm_shot.png';
  await page.screenshot({ path: out1, clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h } });

  // rVFC method - capture using canvas
  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (!v) return;
    (window as any).__rvfcReady = false;
    function onFrame() {
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      (window as any).__rvfcData = c.toDataURL('image/png');
      (window as any).__rvfcReady = true;
      v.removeEventListener('seeked', onFrame);
    }
    v.addEventListener('seeked', onFrame);
    v.currentTime = 5;
  });
  await page.waitForFunction(() => (window as any).__rvfcReady, { timeout: 5000 });

  const rvfcData = await page.evaluate(() => (window as any).__rvfcData);
  const out2 = '/tmp/jm_rvfc.png';
  if (rvfcData) {
    const buf = Buffer.from(rvfcData.split(',')[1], 'base64');
    fs.writeFileSync(out2, buf);
  }

  const s1 = fs.statSync(out1).size;
  const s2 = fs.existsSync(out2) ? fs.statSync(out2).size : 0;
  console.log('Screenshot:', s1, 'rvfc:', s2);

  // Compare using ffmpeg PSNR
  const { execSync } = require('child_process');
  try {
    const r = execSync('ffmpeg -y -i /tmp/jm_shot.png -i /tmp/jm_rvfc.png -lavfi psnr -f null - 2>&1 | grep psnr');
    console.log('PSNR:', r.toString());
  } catch(e) { console.log('Compare err:', e.message.substring(0, 100)); }

  // Upload
  const { S3Storage } = require('coze-coding-dev-sdk');
  const storage = new S3Storage({
    endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
    bucketName: process.env.COZE_BUCKET_NAME,
    region: 'cn-beijing',
  });

  const k1 = await storage.uploadFile({ fileContent: fs.readFileSync(out1), fileName: 'test/shot.png', contentType: 'image/png' });
  const u1 = await storage.generatePresignedUrl({ key: k1, expireTime: 3600 });
  console.log('Screenshot URL:', u1);
  if (s2 > 0) {
    const k2 = await storage.uploadFile({ fileContent: fs.readFileSync(out2), fileName: 'test/rvfc.png', contentType: 'image/png' });
    const u2 = await storage.generatePresignedUrl({ key: k2, expireTime: 3600 });
    console.log('rVFC URL:', u2);
  }

  await browser.close();
  console.log('Done');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
