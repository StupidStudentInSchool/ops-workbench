import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import os from 'os';

async function test() {
  const pageUrl = 'https://jimeng.jianying.com/s/5or0Nacyr_Q/?t=210';
  
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();

  await page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(5000);

  // Get video metadata
  const videoMeta = await page.evaluate(() => {
    const video = document.querySelector('video');
    if (!video || !video.src) return null;
    return {
      src: video.src,
      duration: video.duration,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      title: document.title,
    };
  });

  if (!videoMeta) {
    console.error('No video found');
    await browser.close();
    return;
  }

  console.log('Video metadata:', videoMeta);

  const { duration, videoWidth: width, videoHeight: height } = videoMeta;

  // Create temp directory
  const sessionId = `jimeng_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const frameDir = path.join(os.tmpdir(), sessionId);
  fs.mkdirSync(frameDir, { recursive: true });

  // Collect frame timestamps using rVFC
  await page.evaluate(() => {
    const v = document.querySelector('video') as HTMLVideoElement;
    if (!v) return;

    v.playbackRate = 0.25;
    v.play().catch(() => {});

    let lastTime = -1;
    (window as any).__jimengFrameTimes = (window as any).__jimengFrameTimes || [];

    (v as any).requestVideoFrameCallback(function onFrame(_now: number, meta: any) {
      if (meta.mediaTime !== lastTime) {
        lastTime = meta.mediaTime;
        (window as any).__jimengFrameTimes.push(meta.mediaTime);
      }
      if (!v.ended && !v.paused) {
        (v as any).requestVideoFrameCallback(onFrame);
      }
    });
  });

  // Wait for video to complete (slow 0.25x)
  const maxWait = Math.min(duration * 4 * 1000 + 15000, 120000);
  console.log(`Waiting ${Math.round(maxWait / 1000)}s for video playback...`);
  await page.waitForTimeout(maxWait);

  const times: number[] = await page.evaluate(() => (window as any).__jimengFrameTimes || []);
  console.log(`Collected ${times.length} frame timestamps`);

  if (times.length === 0) {
    console.error('No frame timestamps collected');
    await browser.close();
    return;
  }

  // Clean up playback
  await page.evaluate(() => {
    const v = document.querySelector('video') as HTMLVideoElement;
    if (v) { v.pause(); v.currentTime = 0; }
  });

  // Get video element position
  const videoRect = await page.evaluate(() => {
    const v = document.querySelector('video') as HTMLVideoElement;
    if (!v) return null;
    const rect = v.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  });

  if (!videoRect) {
    console.error('Cannot get video rect');
    await browser.close();
    return;
  }

  console.log('Video rect:', videoRect);

  // Capture frames at each timestamp
  const uniqueTimes = [...new Set(times)].sort((a, b) => a - b);
  let captured = 0;

  // Take sample frames every 0.5 seconds to save time
  const sampleTimes = uniqueTimes.filter((t, i) => 
    i === 0 || t - uniqueTimes[i - 1] >= 0.5
  ).slice(0, 10); // Limit to 10 frames for quick test

  console.log(`Capturing ${sampleTimes.length} sample frames...`);

  for (let i = 0; i < sampleTimes.length; i++) {
    const t = sampleTimes[i];
    try {
      await page.evaluate((time: number) => {
        const v = document.querySelector('video') as HTMLVideoElement;
        if (v) v.currentTime = time;
      }, t);

      await page.waitForTimeout(300);

      const filename = `${String(t.toFixed(3)).padStart(8, '0')}.png`;
      const filepath = path.join(frameDir, filename);

      await page.screenshot({
        path: filepath,
        clip: {
          x: videoRect.left + 10,
          y: videoRect.top + 10,
          width: Math.min(videoRect.width - 20, width),
          height: Math.min(videoRect.height - 20, height),
        },
      });

      const stats = fs.statSync(filepath);
      console.log(`Captured frame at t=${t.toFixed(3)}s: ${stats.size} bytes`);
      captured++;
    } catch (e: any) {
      console.error(`Failed to capture frame at t=${t}:`, e.message);
    }
  }

  console.log(`\nTotal captured: ${captured}/${sampleTimes.length} frames`);
  console.log(`Frame dir: ${frameDir}`);

  if (captured > 0) {
    // Stitch frames with ffmpeg
    const outputPath = path.join(os.tmpdir(), `jimeng_result_${Date.now()}.mp4`);
    const { execSync } = await import('child_process');

    try {
      const inputPattern = path.join(frameDir, '%08.3f.png');
      console.log('\nRunning ffmpeg...');
      execSync(
        `ffmpeg -y -framerate 2 -i "${inputPattern}" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p -r 30 "${outputPath}"`,
        { stdio: 'inherit', timeout: 60000 }
      );

      if (fs.existsSync(outputPath)) {
        const size = fs.statSync(outputPath).size;
        console.log(`\nFFmpeg output: ${(size / 1024 / 1024).toFixed(2)}MB`);
        console.log(`Output path: ${outputPath}`);
      }
    } catch (e) {
      console.error('ffmpeg failed:', e);
    }
  }

  // Cleanup
  try { fs.rmSync(frameDir, { recursive: true, force: true }); } catch {}
  
  await browser.close();
  console.log('\nDone!');
}

test().catch(console.error);
