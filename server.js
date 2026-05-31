require('dotenv').config({ path: '.env.local' });
const express = require('express');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'signups.json');
const MAPS_FILE = path.join(__dirname, 'maps.json');
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: 'https://openrouter.ai/api/v1',
});

const NAVER_CLIENT_ID = process.env.NAVER_CLIENT_ID || '';
const NAVER_CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET || '';

const bookCache = new Map();

app.use(express.json());
app.use(express.static(__dirname));

function loadSignups() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return []; }
}
function saveSignups(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function loadMaps() {
  try { return JSON.parse(fs.readFileSync(MAPS_FILE, 'utf8')); } catch { return {}; }
}
function saveMaps(data) {
  fs.writeFileSync(MAPS_FILE, JSON.stringify(data, null, 2));
}
function generateId() {
  return crypto.randomBytes(3).toString('hex'); // 6자리
}

app.post('/api/signup', (req, res) => {
  const { email, keyword } = req.body;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ error: '유효한 이메일을 입력해주세요' });
  const signups = loadSignups();
  if (signups.some(s => s.email === email))
    return res.json({ ok: true, message: '이미 등록된 이메일입니다' });
  signups.push({ email, keyword: keyword || '', date: new Date().toISOString() });
  saveSignups(signups);
  res.json({ ok: true, message: '베타 대기 명단에 등록되었습니다' });
});

function naverBookSearch(query) {
  return new Promise((resolve, reject) => {
    const encoded = encodeURIComponent(query);
    const options = {
      hostname: 'openapi.naver.com',
      path: `/v1/search/book.json?query=${encoded}&display=1&start=1`,
      headers: {
        'X-Naver-Client-Id': NAVER_CLIENT_ID,
        'X-Naver-Client-Secret': NAVER_CLIENT_SECRET,
      },
    };
    https.get(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { reject(new Error('parse error')); }
      });
    }).on('error', reject);
  });
}

app.get('/api/book-info', async (req, res) => {
  const title = (req.query.title || '').trim();
  if (!title) return res.status(400).json({ error: '제목이 필요합니다' });
  if (!NAVER_CLIENT_ID) return res.status(503).json({ error: 'NAVER_CLIENT_ID not set' });
  if (bookCache.has(title)) return res.json({ ok: true, book: bookCache.get(title) });

  try {
    const result = await naverBookSearch(title);
    const item = result.items && result.items[0];
    if (!item) return res.json({ ok: false, error: '검색 결과 없음' });
    const book = {
      title: item.title.replace(/<[^>]+>/g, ''),
      author: item.author.replace(/<[^>]+>/g, ''),
      publisher: item.publisher,
      pubdate: item.pubdate,
      description: item.description.replace(/<[^>]+>/g, ''),
      image: item.image,
      link: item.link,
    };
    bookCache.set(title, book);
    res.json({ ok: true, book });
  } catch (err) {
    console.error('Naver API error:', err.message);
    res.status(500).json({ error: '책 정보를 가져올 수 없습니다' });
  }
});

// 지도 저장
app.post('/api/save-map', (req, res) => {
  const { keyword, data } = req.body;
  if (!keyword || !data) return res.status(400).json({ error: '데이터가 없습니다' });

  const maps = loadMaps();
  let id = generateId();
  while (maps[id]) id = generateId(); // 충돌 방지

  maps[id] = { keyword, data, createdAt: new Date().toISOString() };
  saveMaps(maps);
  res.json({ ok: true, id });
});

// 지도 불러오기
app.get('/api/map/:id', (req, res) => {
  const maps = loadMaps();
  const entry = maps[req.params.id];
  if (!entry) return res.status(404).json({ error: '지도를 찾을 수 없습니다' });
  res.json({ ok: true, keyword: entry.keyword, data: entry.data, createdAt: entry.createdAt });
});

// 연관 키워드 추천
app.post('/api/related-keywords', async (req, res) => {
  const { keyword } = req.body;
  if (!keyword) return res.status(400).json({ error: '키워드가 필요합니다' });

  const prompt = `독서 큐레이터로서 "${keyword.trim()}"와 지적으로 연관된 탐구 키워드 5개를 추천해주세요.
각 키워드는 "${keyword}"를 읽은 사람이 자연스럽게 다음에 탐구할 만한 주제여야 합니다.
반드시 아래 JSON 형식으로만 응답하세요. JSON 외 텍스트는 절대 포함하지 마세요.

{"keywords": [
  {"keyword": "키워드1", "reason": "한 줄 이유(20자 이내)"},
  {"keyword": "키워드2", "reason": "한 줄 이유(20자 이내)"},
  {"keyword": "키워드3", "reason": "한 줄 이유(20자 이내)"},
  {"keyword": "키워드4", "reason": "한 줄 이유(20자 이내)"},
  {"keyword": "키워드5", "reason": "한 줄 이유(20자 이내)"}
]}`;

  try {
    const MODELS = ['moonshotai/kimi-k2.6:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3-super-120b-a12b:free'];
    let completion, lastErr;
    for (const model of MODELS) {
      try {
        completion = await client.chat.completions.create({
          model, max_tokens: 512,
          messages: [
            { role: 'system', content: '당신은 독서 큐레이터입니다. 요청한 JSON 형식으로만 응답합니다.' },
            { role: 'user', content: prompt }
          ]
        });
        break;
      } catch (e) { lastErr = e; }
    }
    if (!completion) throw lastErr;
    const text  = completion.choices[0].message.content.trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('JSON not found');
    res.json({ ok: true, data: JSON.parse(match[0]) });
  } catch (err) {
    console.error('Related keywords error:', err.message);
    res.status(500).json({ error: '추천에 실패했습니다' });
  }
});

app.post('/api/generate-map', async (req, res) => {
  const { keyword } = req.body;
  if (!keyword || !keyword.trim())
    return res.status(400).json({ error: '키워드를 입력해주세요' });

  const prompt = `당신은 독서 큐레이터입니다. 키워드 "${keyword.trim()}"를 중심으로 독서 지도를 만들어주세요.

반드시 아래 JSON 형식으로만 응답하세요. JSON 외 텍스트는 절대 포함하지 마세요.

{
  "keyword": "${keyword.trim()}",
  "depth": [
    { "level": "입문", "branch": "BR-01", "label": "분야명(10자이내)", "books": ["책1","책2","책3"] },
    { "level": "심화", "branch": "BR-02", "label": "분야명(10자이내)", "books": ["책1","책2","책3"] },
    { "level": "응용", "branch": "BR-03", "label": "분야명(10자이내)", "books": ["책1","책2","책3"] }
  ],
  "expansion": [
    { "genre": "novel",  "label": "소설",    "book": "책 제목", "author": "저자명" },
    { "genre": "essay",  "label": "에세이",  "book": "책 제목", "author": "저자명" },
    { "genre": "human",  "label": "인문",    "book": "책 제목", "author": "저자명" },
    { "genre": "social", "label": "사회과학","book": "책 제목", "author": "저자명" },
    { "genre": "phil",   "label": "철학",    "book": "책 제목", "author": "저자명" }
  ]
}`;

  try {
    const MODELS = [
      'moonshotai/kimi-k2.6:free',
      'google/gemma-4-31b-it:free',
      'nvidia/nemotron-3-super-120b-a12b:free',
    ];
    let completion, lastErr;
    for (const model of MODELS) {
      try {
        completion = await client.chat.completions.create({
          model,
          max_tokens: 1024,
          messages: [
            { role: 'system', content: '당신은 독서 큐레이터입니다. 요청한 JSON 형식으로만 응답합니다.' },
            { role: 'user', content: prompt }
          ]
        });
        console.log(`Map generated with: ${model}`);
        break;
      } catch (e) {
        console.warn(`Model ${model} failed: ${e.message}`);
        lastErr = e;
      }
    }
    if (!completion) throw lastErr;
    const text = completion.choices[0].message.content.trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('JSON not found');
    res.json({ ok: true, data: JSON.parse(match[0]) });
  } catch (err) {
    console.error('OpenAI API error:', err.message);
    res.status(500).json({ error: '지도 생성에 실패했습니다. 다시 시도해주세요.' });
  }
});

app.listen(PORT, () => {
  console.log(`BookMap server → http://localhost:${PORT}`);
  if (!process.env.OPENAI_API_KEY)
    console.warn('⚠ OPENAI_API_KEY not set');
});
