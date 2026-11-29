/**
 * Runner chạy 1 lần/ngày lúc 20h00 (GitHub Actions) để quét Fanpage Facebook công khai & RSS,
 * lọc bài ĐRL thông minh theo QĐ 1714 rồi gửi sang Google Apps Script lưu Inbox + gửi 1 Email Digest.
 *
 * Chạy thử cục bộ (không cần API key): node hunter/run_digest.mjs --dry-run
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { processPostsForDigest } from './filter_and_score.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDryRun = process.argv.includes('--dry-run');

async function fetchApifyFacebookPosts(fbSources, apifyToken) {
  if (!fbSources.length) return [];
  if (!apifyToken) {
    console.warn('⚠️ Thiếu APIFY_TOKEN — bỏ qua nguồn Facebook.');
    return [];
  }

  const startUrls = fbSources.map((s) => ({ url: s.url }));
  const sourceByUrl = new Map(fbSources.map((s) => [s.url.toLowerCase().replace(/\/$/, ''), s.name]));

  const endpoint = `https://api.apify.com/v2/acts/apify~facebook-posts-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(apifyToken)}&timeout=120`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      startUrls,
      resultsLimit: Math.max(5, fbSources.length * 4),
      onlyPostsNewerThan: '2 days'
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Apify HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const items = await res.json();
  return (Array.isArray(items) ? items : []).map((p) => {
    const pageUrl = String(p.facebookUrl || p.pageUrl || '').toLowerCase().replace(/\/$/, '');
    return {
      postId: String(p.postId || p.url || p.topLevelUrl || ''),
      url: String(p.url || p.topLevelUrl || p.facebookUrl || ''),
      sourceName: sourceByUrl.get(pageUrl) || p.pageName || 'Fanpage Facebook',
      text: String(p.text || p.message || ''),
      publishedAt: p.time || p.timestamp || new Date().toISOString()
    };
  });
}

async function fetchRssPosts(rssSources) {
  const results = [];
  for (const src of rssSources) {
    try {
      const res = await fetch(src.url);
      if (!res.ok) continue;
      const xml = await res.text();
      const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
      for (const block of itemMatches.slice(0, 8)) {
        const title = (block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>|<title>([\s\S]*?)<\/title>/i) || [])[1] ||
          (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
        const link = (block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || '';
        const desc = (block.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>|<description>([\s\S]*?)<\/description>/i) || [])[1] ||
          (block.match(/<description>([\s\S]*?)<\/description>/i) || [])[1] || '';
        const cleanText = `${title}\n${desc.replace(/<[^>]+>/g, ' ')}`.trim();
        if (cleanText) {
          results.push({
            postId: link || `${src.url}#${title.slice(0, 40)}`,
            url: link || src.url,
            sourceName: src.name,
            text: cleanText,
            publishedAt: new Date().toISOString()
          });
        }
      }
    } catch (err) {
      console.warn(`⚠️ Không đọc được RSS ${src.url}: ${err.message}`);
    }
  }
  return results;
}

async function main() {
  if (isDryRun) {
    const defaultSources = JSON.parse(fs.readFileSync(path.join(__dirname, 'sources.example.json'), 'utf8'));
    const mockPosts = [
      {
        postId: 'fb_demo_1',
        url: 'https://www.facebook.com/PIRC.uphcm/posts/1001',
        sourceName: 'CLB Quan hệ Quốc tế Trường Dược (PIRC)',
        text: '🔥 [PIRC] WORKSHOP HỌC THUẬT: KỸ NĂNG ĐỌC BÀI BÁO KHOA HỌC 2027\n⏰ Thời gian: 18h30 ngày 20/03/2027\n📍 Địa điểm: Giảng đường 3B\n📌 Hạn chót đăng ký: 18/03/2027 (Giới hạn 80 bạn đầu tiên!)\n👉 Link đăng ký: https://forms.gle/pirc2027'
      },
      {
        postId: 'fb_demo_2',
        url: 'https://www.facebook.com/TuoiTreTruongDuoc/posts/1002',
        sourceName: 'Đoàn - Hội Trường Dược ĐHYD TP.HCM',
        text: 'Chúc các bạn sinh viên Dược một tuần học tập thật nhiều năng lượng!'
      },
      {
        postId: 'fb_demo_3',
        url: 'https://www.facebook.com/TuoitreYDuoc/posts/1003',
        sourceName: 'Đoàn Thanh niên - Hội Sinh viên ĐHYD TP.HCM',
        text: '🩸 NGÀY HỘI HIẾN MÁU NHÂN ĐẠO CẤP ĐẠI HỌC ĐỢT 1/2027\n⏰ Thời gian: 07h30 ngày 25/03/2027\n📍 Địa điểm: Sảnh A ĐHYD TP.HCM\n👉 Đăng ký tại: https://forms.gle/hienmauump2027'
      }
    ];

    const out = await processPostsForDigest(mockPosts, [], [], {
      semester: '26-27.HK2',
      nowDate: new Date('2027-03-17T13:00:00Z')
    });
    console.log(`🧪 Dry-run thành công với ${defaultSources.length} nguồn mặc định.`);
    console.log(`   - Tổng bài thô: ${mockPosts.length} | Bài lọc ĐRL: ${out.matchedItems.length}`);
    for (const item of out.matchedItems) {
      console.log(`   • [${item.priorityTag}] Mục ${item.muc} (+${item.points}đ) — ${item.program}`);
      console.log(`     ${item.capAdvice} | Link: ${item.regUrl}`);
    }
    return;
  }

  const apiUrl = (process.env.APPS_SCRIPT_URL || '').trim();
  const pin = (process.env.APPS_SCRIPT_PIN || '').trim();
  const apifyToken = (process.env.APIFY_TOKEN || '').trim();

  if (!apiUrl) {
    throw new Error('Thiếu biến môi trường APPS_SCRIPT_URL trong GitHub Secrets.');
  }

  // Chế độ gửi thử Email ngay lập tức (khi bật checkbox send_test_email trên GitHub Actions)
  if (String(process.env.SEND_TEST_EMAIL || '').toLowerCase() === 'true') {
    const testRes = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'sendTestDigest', pin })
    });
    if (!testRes.ok) throw new Error(`sendTestDigest HTTP ${testRes.status}`);
    const testData = await testRes.json();
    if (testData.error) throw new Error(testData.error);
    console.log(`📧 Test Email: ${testData.emailSent ? 'ĐÃ GỬI' : 'THẤT BẠI'} (${testData.itemCount} bài -> ${testData.recipient})`);
    return;
  }

  // 1. Kéo ngữ cảnh hiện tại từ Google Sheets (Sources, Activities, SeenPosts)
  const ctxUrl = new URL(apiUrl);
  ctxUrl.searchParams.set('action', 'hunterContext');
  if (pin) ctxUrl.searchParams.set('pin', pin);

  const ctxRes = await fetch(ctxUrl.toString());
  if (!ctxRes.ok) throw new Error(`hunterContext HTTP ${ctxRes.status}`);
  const ctx = await ctxRes.json();
  if (ctx.error) throw new Error(ctx.error);

  const sources = (ctx.sources || []).filter((s) => s.enabled !== false && s.url);
  const fbSources = sources.filter((s) => (s.type || '').toLowerCase() === 'facebook' || /facebook\.com/i.test(s.url));
  const rssSources = sources.filter((s) => !fbSources.includes(s));

  console.log(`🔎 Đang quét ${fbSources.length} Fanpage Facebook & ${rssSources.length} nguồn RSS/Web...`);

  const [fbPosts, rssPosts] = await Promise.all([
    fetchApifyFacebookPosts(fbSources, apifyToken),
    fetchRssPosts(rssSources)
  ]);

  const allRaw = [...fbPosts, ...rssPosts];
  const activeSemester = ctx.activeSemester || '26-27.HK2';
  const semActivities = (ctx.activities || []).filter((a) => a.semester === activeSemester);

  const { matchedItems, newSeenIds, scores } = await processPostsForDigest(
    allRaw,
    semActivities,
    ctx.seenIds || [],
    {
      semester: activeSemester,
      geminiApiKey: (process.env.GEMINI_API_KEY || '').trim()
    }
  );

  console.log(`📊 Bài thô: ${allRaw.length} | Bài mới lọc ĐRL: ${matchedItems.length}`);

  // 2. Đẩy sang Apps Script lưu Inbox + SeenPosts + gửi 1 Email Digest cuối ngày (nếu có bài mới)
  const pushRes = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'saveInboxAndEmail',
      pin,
      semester: activeSemester,
      items: matchedItems,
      newSeenIds,
      sourceCount: sources.length,
      rawPostCount: allRaw.length,
      scoreSummary: {
        grandTotal: scores.grandTotal,
        p1: scores.parts.p1.score,
        p2: scores.parts.p2.score,
        p3: scores.parts.p3.score,
        p4: scores.parts.p4.score,
        p5: scores.parts.p5.score
      }
    })
  });
  if (!pushRes.ok) throw new Error(`saveInboxAndEmail HTTP ${pushRes.status}`);
  const pushData = await pushRes.json();
  if (pushData.error) throw new Error(pushData.error);

  console.log(`✅ Hoàn tất! Đã lưu ${pushData.savedInbox ?? 0} bài vào Inbox. Email gửi: ${pushData.emailSent ? 'CÓ' : 'KHÔNG (không có bài mới)'}`);
}

main().catch((err) => {
  console.error('❌ Lỗi run_digest:', err);
  process.exit(1);
});
