import { parseVideoUrl } from './src/lib/video-parsers/index';

async function test() {
  console.log('Testing jimeng parseVideoUrl...');
  try {
    const result = await parseVideoUrl('https://jimeng.jianying.com/s/5or0Nacyr_Q/?t=210');
    console.log('SUCCESS:', JSON.stringify(result, null, 2));
  } catch (e: any) {
    console.error('FAILED:', e.message);
  }
  process.exit(0);
}

test();
