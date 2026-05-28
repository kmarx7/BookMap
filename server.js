const express = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'signups.json');
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

app.use(express.json());
app.use(express.static(__dirname));

function loadSignups() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return []; }
}
function saveSignups(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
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
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: '당신은 독서 큐레이터입니다. 요청한 JSON 형식으로만 응답합니다.',
      messages: [{ role: 'user', content: prompt }]
    });
    const text = message.content[0].text.trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('JSON not found');
    res.json({ ok: true, data: JSON.parse(match[0]) });
  } catch (err) {
    console.error('Claude API error:', err.message);
    res.status(500).json({ error: '지도 생성에 실패했습니다. 다시 시도해주세요.' });
  }
});

app.listen(PORT, () => {
  console.log(`BookMap server → http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY)
    console.warn('⚠ ANTHROPIC_API_KEY not set');
});
