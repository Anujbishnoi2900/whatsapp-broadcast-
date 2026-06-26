# WhatsApp SaaS — AI Integration Complete

## What Was Added

### Backend: `backend/src/ai/`
```
ai/
├── providers/
│   └── openai.provider.js          ← Centralised OpenAI SDK wrapper
├── services/
│   ├── templateGeneration.service.js  ← Generate 3 template variants
│   ├── messageScoring.service.js      ← Rule-based spam scorer (free)
│   ├── campaignAnalytics.service.js   ← AI campaign insights
│   ├── smartReply.service.js          ← AI reply with confidence score
│   ├── leadScoring.service.js         ← Lead intent classifier
│   └── segmentation.service.js        ← Contact engagement scoring
├── queues/
│   └── aiQueues.js                    ← BullMQ queues for async AI
├── workers/
│   ├── aiReplyWorker.js               ← Processes incoming messages
│   └── segmentationWorker.js          ← Nightly segmentation
└── utils/
    ├── aiCache.js                     ← Redis caching for AI responses
    └── promptInjectionFilter.js       ← Security: sanitise user input
```

### New DB Tables (run `npm run migrate:ai`)
- `conversations` — inbox for incoming WhatsApp messages
- `conversation_messages` — message threads
- `contact_segments` — AI engagement scores per contact
- `lead_scores` — lead qualification results
- `ai_knowledge_base` — per-user knowledge documents
- `ai_audit_logs` — usage tracking for billing
- `ai_usage` — per-user plan and limits

### New API Routes: `/api/ai/*`
| Method | Path | Feature |
|--------|------|---------|
| POST | /ai/templates/generate | Generate 3 template variants |
| POST | /ai/messages/score | Score message for spam risk |
| GET  | /ai/analytics/insights | Campaign AI insights |
| GET  | /ai/conversations | Inbox list |
| GET  | /ai/conversations/:id/messages | Thread |
| POST | /ai/conversations/:id/human-reply | Send human reply |
| POST | /ai/conversations/:id/resolve | Mark resolved |
| GET  | /ai/knowledge | Knowledge base list |
| POST | /ai/knowledge | Add KB document |
| GET  | /ai/segments | Segmented contacts |
| POST | /ai/segments/trigger | Run segmentation |
| GET  | /ai/usage | Plan usage info |

### Frontend: New Pages
- `/ai/templates` — AI template generator + message scorer
- `/ai/insights` — Campaign AI insights dashboard
- `/ai/inbox` — Smart reply inbox with human takeover
- `/ai/segments` — Contact engagement intelligence

## Setup (5 Steps)

### 1. Install new dependencies
```bash
cd backend
npm install openai ioredis
```

### 2. Add your OpenAI key to .env
```
OPENAI_API_KEY=sk-your-key-here
```
Get your key at: https://platform.openai.com/api-keys

### 3. Run the AI schema migration
```bash
npm run migrate:ai
```

### 4. Start the AI reply worker (in a new terminal)
```bash
npm run worker:ai-reply
```

### 5. (Optional) Run initial contact segmentation
```bash
npm run worker:segment:run
```

## Running All Services
```bash
# Terminal 1: API server
npm run dev

# Terminal 2: Broadcast worker (existing)
npm run worker

# Terminal 3: AI reply worker (NEW)
npm run worker:ai-reply

# Terminal 4: Segmentation worker (NEW — optional, run manually)
npm run worker:segment
```

## Cost Estimates
| Feature | Model | Cost |
|---------|-------|------|
| Template generation | gpt-4o-mini | ~₹0.02/generation |
| Campaign insights | gpt-4o-mini | ~₹0.10/call (cached 24h) |
| Smart reply | gpt-4o-mini | ~₹0.03/reply |
| Lead scoring | gpt-4o-mini | ~₹0.01/message |
| Message scoring | Rule-based | Free |
| Contact segmentation | Math-based | Free |

## Free Tier Limits (configurable in aiUsage.repository.js)
- Template generation: 5/month
- Campaign insights: 1/week
- Smart replies: Not included (Pro only)

