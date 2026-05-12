const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

async function test() {
  const pageUrl = 'https://jimeng.jianying.com/s/5or0Nacyr_Q/?t=210';
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();

  await page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(5000);

  const meta = await page.evaluate(() => {
    const v = document.querySelector('video');
    if (!v || !v.src) return null;
    return { src: v.src, duration: v.duration, w: v.videoWidth, h: v.videoHeight, title: document.title };
  });
  if (!meta) { console.error('No video'); await browser.close(); return; }
  console.log('Meta:', meta);

  // Create frame dir
  const sessionId = 'jm_' + Date.now();
  const frameDir = path.join(os.tmpdir(), sessionId);
  fs.mkdirSync(frameDir, { recursive: true });

  // Collect timestamps using rVFC
  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (!v) return;
    v.playbackRate = 0.25;
    v.play().catch(() => {});
    let lastT = -1;
    const times = [];
    function cb(_now, meta) {
      if (meta.mediaTime !== lastT) {
        lastT = meta.mediaTime;
        times.push(meta.mediaTime);
      }
      if (!v.ended) v.requestVideoFrameCallback(cb);
    }
    v.requestVideoFrameCallback(cb);
    window._jm_times = times;
  });

  await page.waitForTimeout(65000); // Wait for slow playback to finish
  const times = await page.evaluate(() => window._jm_times || []);
  console.log('Collected', times.length, 'timestamps, range:', times[0]?.toFixed(2), '-', times[times.length-1]?.toFixed(2));

  // Get video display rect
  const rect = await page.evaluate(() => {
    const v = document.querySelector('video');
    if (!v) return null;
    const r = v.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  });
  console.log('Video display rect:', rect);

  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (v) { v.pause(); v.currentTime = 0; }
  });
  await page.waitForTimeout(500);

  if (times.length === 0) { await browser.close(); return; }

  // Deduplicate and sample every 0.5s
  const unique = [...new Set(times)].sort((a, b) => a - b);
  const samples = unique.filter((t, i) => i === 0 || t - unique[i-1] >= 0.5).slice(0, 31);
  console.log('Sampling', samples.length, 'frames...');

  // Capture frames
  for (const t of samples) {
    try {
      await page.evaluate((targetT) => {
        const v = document.querySelector('video');
        if (!v) return;
        v.currentTime = targetT;
      }, t);

      // Wait for seeked event + buffer
      await page.waitForFunction(
        (targetT) => {
          const v = document.querySelector('video');
          return v && Math.abs(v.currentTime - targetT) < 0.05 && v.readyState >= 3;
        },
        { timeout: 5000 },
        t
      );

      const fname = String(t.toFixed(3)).padStart(8, '0') + '.png';
      await page.screenshot({ path: path.join(frameDir, fname), clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h } });
      
      const size = fs.statSync(path.join(frameDir, fname)).size;
      console.log(`  [${t.toFixed(2)}s] ${fname}: ${(size/1024).toFixed(0)}KB`);
    } catch (e) {
      console.error(`  FAIL t=${t}:`, e.message.substring(0, 100));
    }
  }

  // Count actual files
  const files = fs.readdirSync(frameDir).filter(f => f.endsWith('.png')).sort();
  console.log('\nTotal frame files:', files.length);

  if (files.length >= 2) {
    // Stitch with ffmpeg
    const out = path.join(os.tmpdir(), 'jm_clean_' + Date.now() + '.mp4');
    const fps = 30 / 0.5; // 30 output fps, 0.5s per frame
    const cmd = `ffmpeg -y -framerate ${fps} -i "${frameDir}/%08.3f.png" -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -r 30 "${out}" 2>&1 | tail -5`;
    console.log('\nFFmpeg cmd:', cmd);
    try {
      const r = execSync(cmd, { timeout: 60000 });
      console.log(r.toString());
    } catch (e) {
      console.error('FFmpeg err:', e.stdout?.toString() || e.message);
    }

    if (fs.existsSync(out)) {
      const size = fs.statSync(out).size;
      console.log(`Output: ${(size/1024/1024).toFixed(2)}MB`);
      
      // Upload
      const { S3Storage } = require('coze-coding-dev-sdk');
      const storage = new S3Storage({
        endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
        bucketName: process.env.COZE_BUCKET_NAME,
        region: 'cn-beijing',
      });
      const key = await storage.uploadFile({
        fileContent: fs.readFileSync(out),
        fileName: 'jimeng/watermark_free_' + Date.now() + '.mp4',
        contentType: 'video/mp4',
      });
      const url = await storage.generatePresignedUrl({ key, expireTime: 86400 * 7 });
      console.log('Video URL:', url);
      fs.unlinkSync(out);
    }
  }

  // Cleanup
  try { fs.rmSync(frameDir, { recursive: true, force: true }); } catch {}
  await browser.close();
  console.log('Done!');
}

test().catch(e => { console.error(e.message); process.exit(1); });
