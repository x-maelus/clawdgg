# clawd.gg — Claude Code Leaderboard

## 🧠 PRINCIPLES FOR FUTURE CLAUDE

**Always think about your future self when you:**
- Document decisions → Write as if explaining to someone with no context
- Save progress → Include the "why", not just the "what"
- Fix bugs → Document the root cause AND the fix
- Make architecture decisions → Record the alternatives considered and why you chose this path

**This file is your memory.** Keep it updated. Your future self will thank you.

---

## ✅ CURRENT STATUS (2025-12-22)

**🚀 DEPLOYED TO PRODUCTION!**

```
🌐 Live URL:        http://46.224.85.32:3000
🔐 SSH alias:       ssh clawdgg
📦 Docker:          docker compose -f docker-compose.staging.yml
✅ App:             Running (healthy)
✅ ClickHouse:      Running (healthy)
✅ GitHub OAuth:    Working (cookie fixes applied)
⏳ Domain:          Not yet purchased (clawd.gg)
⏳ SSL/HTTPS:       Blocked on domain (see below)
```

### Why No HTTPS Yet?

SSL certificates require a **domain name**. You can't get a valid cert for a bare IP address.

**Path to HTTPS:**
1. Purchase `clawd.gg` domain
2. Point DNS A record → `46.224.85.32`
3. Wait for propagation (~5-30 min)
4. Update GitHub OAuth callback → `https://clawd.gg/auth/callback`
5. Update `.env` APP_URL → `https://clawd.gg`
6. Switch to `docker-compose.yml` (has Caddy for auto-SSL)

Caddy will automatically provision Let's Encrypt certs once the domain points to the server.

---

## 🍪 COOKIE SECURE FLAG BUG (CRITICAL - READ THIS)

### The Problem

Secure cookies (`secure: true`) are **only sent over HTTPS**. On HTTP, the browser silently drops them.

### What We Fixed (3 times!)

| File | Cookie | Original (broken) | Fixed |
|------|--------|-------------------|-------|
| `src/routes/auth.ts` | `github_oauth_state` | `secure: isHttps` | ✅ Already correct |
| `src/lib/session.ts` | `session` | `secure: NODE_ENV === 'production'` | `secure: APP_URL.startsWith('https://')` |
| `src/routes/auth.ts` | `device_code` | `secure: NODE_ENV === 'production'` | `secure: APP_URL.startsWith('https://')` |

### The Pattern

**WRONG:**
```typescript
secure: process.env.NODE_ENV === 'production'  // Production can still be HTTP!
```

**RIGHT:**
```typescript
const isHttps = (process.env.APP_URL || '').startsWith('https://');
secure: isHttps
```

### When We Have HTTPS

Once we have a domain with SSL:
1. Set `APP_URL=https://clawd.gg` in `.env`
2. All cookies will automatically become secure (no code changes needed)
3. The `isHttps` check will return `true`

### How to Avoid This Bug

When adding any new `setCookie()` call, **ALWAYS** use:
```typescript
const isHttps = (process.env.APP_URL || '').startsWith('https://');
setCookie(c, 'cookie_name', value, {
  httpOnly: true,
  secure: isHttps,  // NOT NODE_ENV!
  sameSite: 'Lax',
  // ...
});
```

---

## 📊 DATA RETENTION STRATEGY (Decision: 2025-12-22)

### Current TTL Settings

| Data Type | TTL | Purpose | Rationale |
|-----------|-----|---------|-----------|
| `metrics_raw` | **90 days** | Raw OTel metrics | Debugging, re-aggregation if bugs found |
| `events_raw` | **90 days** | Raw OTel events | Debugging, new derived metrics |
| `metrics_hourly` | **90 days** | Hourly aggregates | Activity heatmaps |
| `metrics_daily` | **Forever** | Daily aggregates | Leaderboard, contribution graphs |
| `model_usage_daily` | **Forever** | Model breakdown | Claude Diet feature |
| `prompt_stats_daily` | **Forever** | Prompt stats | Profile metrics |
| SQLite `daily_stats` | **Forever** | Legacy sync data | Leaderboard (non-OTel users) |

### Why 90 Days for Raw Data?

**Problem:** 7 days was too aggressive. If we discover a bug in aggregation logic after 2 weeks, we'd have lost the raw data needed to fix it.

**Decision:** Keep raw data 90 days during launch phase. This gives us:
- Runway to find and fix aggregation bugs
- Ability to add new derived metrics retroactively
- Time for users to report issues

**Future:** After service is stable (3-6 months), can reduce to 7-30 days.

### Monetization Strategy (Future)

Data is stored permanently (or 90 days for raw). Gatekeeping happens at the API layer:
- **Free tier:** Last 30 days of displayed history
- **Pro tier:** Full historical access

---

## 🖥️ VPS INFRASTRUCTURE

### Server Details

| Property | Value |
|----------|-------|
| Provider | Hetzner |
| Plan | CX23 (~€3.59/mo) |
| IP Address | `46.224.85.32` |
| SSH Alias | `clawdgg` |
| OS | Ubuntu 24.04 LTS |
| vCPU | 2 |
| RAM | 4GB |
| Disk | 40GB SSD |
| Traffic | 20TB/mo |
| Location | Germany |

### SSH Access

```bash
# Connect to VPS
ssh clawdgg

# SSH config (~/.ssh/config)
Host clawdgg
   HostName 46.224.85.32
   User root
   IdentityFile ~/.ssh/id_ed25519_hetzner_maelus
   Port 22
```

### Docker Setup

```bash
# View running containers
ssh clawdgg 'docker ps'

# View logs
ssh clawdgg 'docker logs clawdgg-app-1 -f'

# Restart services
ssh clawdgg 'cd /opt/clawdgg && docker compose -f docker-compose.staging.yml restart'

# Full rebuild and deploy
ssh clawdgg 'cd /opt/clawdgg && docker compose -f docker-compose.staging.yml down && docker compose -f docker-compose.staging.yml up -d --build'
```

### Sync Local Changes to VPS

```bash
# Sync all source files
rsync -avz --exclude node_modules --exclude .git --exclude data --exclude '*.db' /Users/maelh/code/mael-ha/nomadz/clawdgg/ clawdgg:/opt/clawdgg/

# Sync specific file and rebuild
rsync -avz /Users/maelh/code/mael-ha/nomadz/clawdgg/src/ clawdgg:/opt/clawdgg/src/
ssh clawdgg 'cd /opt/clawdgg && docker compose -f docker-compose.staging.yml build app && docker compose -f docker-compose.staging.yml up -d'
```

### Database Migrations

drizzle-kit doesn't work in the container (better-sqlite3 native module issue). Use this instead:

```bash
# Copy and run migration script
ssh clawdgg 'docker cp /opt/clawdgg/run-migrations.ts clawdgg-app-1:/app/ && docker exec clawdgg-app-1 bun /app/run-migrations.ts'
```

---

## 📝 SESSION NOTES FOR FUTURE CLAUDE (2025-12-22)

### Session Summary

**What happened this session:**
1. Discussed React vs current stack (HTMX) → decided to stay with current stack for now
2. Provisioned Hetzner VPS (CX23, €3.59/mo - great value!)
3. Deployed clawd.gg to production
4. Fixed ~8 deployment issues (see table below)
5. OAuth login is now working over HTTP

**Decision: Why not React/shadcn?**
- Current stack (Hono + JSX + HTMX) is perfect for Phase 1 (leaderboard + profiles)
- Our terminal aesthetic is part of the brand - shadcn looks like every other SaaS
- Migration is always possible if we hit walls with complex interactivity (marketplace, real-time chat)
- YAGNI - let's prove the product first

### Deployment Completed!

Successfully deployed clawd.gg to Hetzner VPS. Key issues solved:

#### Issues Fixed During Deployment

| Issue | Fix |
|-------|-----|
| better-sqlite3 native build | Added `python3 make g++` to Dockerfile builder stage |
| Missing curl for healthcheck | Added `apt-get install curl` to Dockerfile |
| ClickHouse `max_memory_usage` error | Removed from config.xml (user-level setting) |
| ClickHouse config permissions | `chmod 644` on config.xml and init/*.sql |
| Double server start (EADDRINUSE) | Changed `export default app` to `export { app }` |
| Wrong env var name | Changed `DATABASE_URL` to `DATABASE_PATH` |
| OAuth callback URL mismatch | GitHub app callback must be `/auth/callback` not `/auth/github/callback` |
| Secure cookie on HTTP (OAuth) | Changed `secure: isHttps` in auth.ts to check APP_URL |
| Secure cookie on HTTP (Session) | Changed `secure: isHttps` in session.ts to check APP_URL |

#### Files Modified for Deployment

```
Dockerfile                     # Added python3/make/g++, curl
docker/clickhouse/config.xml   # Removed max_memory_usage
src/index.ts                   # Changed export default → export { app }
src/routes/auth.ts             # Fixed secure cookie check (isHttps)
src/lib/session.ts             # Fixed secure cookie check (isHttps)
docker-compose.staging.yml     # Created for IP-only deployment (no Caddy)
run-migrations.ts              # Created for bun:sqlite migrations
```

### GitHub OAuth App Settings

| Setting | Value |
|---------|-------|
| App Name | clawd.gg |
| Homepage URL | http://46.224.85.32:3000 |
| Callback URL | http://46.224.85.32:3000/auth/callback |
| Client ID | Ov23liC2rBz1Fq3cUbJu |

**Important:** When adding domain, update callback URL to `https://clawd.gg/auth/callback`

### Next Steps (Priority Order)

1. ✅ **OAuth login fixed** - Both cookie issues resolved (auth.ts + session.ts)
2. **Verify login works** - User should test at http://46.224.85.32:3000
3. **Purchase clawd.gg domain** - Cloudflare or Porkbun recommended
4. **Configure DNS** - A record → `46.224.85.32`
5. **Enable HTTPS** - Switch to production docker-compose.yml with Caddy
6. **Update GitHub OAuth** - Change callback to `https://clawd.gg/auth/callback`
7. **Test OTel flow** - Run `clawd setup` locally to stream real data

### Quick Commands for Next Session

```bash
# Check if app is running
ssh clawdgg 'docker ps'

# View app logs
ssh clawdgg 'docker logs clawdgg-app-1 -f'

# Quick rebuild after code changes
rsync -avz /Users/maelh/code/mael-ha/nomadz/clawdgg/src/ clawdgg:/opt/clawdgg/src/
ssh clawdgg 'cd /opt/clawdgg && docker compose -f docker-compose.staging.yml build app && docker compose -f docker-compose.staging.yml up -d'

# When domain is ready - switch to production with Caddy
ssh clawdgg 'cd /opt/clawdgg && docker compose -f docker-compose.yml up -d --build'
```

---

## 📝 SESSION NOTES FOR FUTURE CLAUDE (2025-12-18)

### What Was Built This Session

**Enhanced leaderboard with 5 new data points per row:**
```
┌──────────────────────────────────────────────────────────────────┐
│ [1] ↑2   🖼️ @mael-ha           │ 14K │ 75K │ $127 │ 11.5M │
│              🔥30 ⚡💪       2h │                              │
└──────────────────────────────────────────────────────────────────┘
```

1. **Badges** - Top 3 earned badges shown inline (uses `BADGES` constant from `badges.ts`)
2. **Streaks** - 🔥30 format for 3+ day streaks (from `users.currentStreak`)
3. **Rank change** - ↑3 / ↓2 (computed by comparing today vs yesterday's rankings)
4. **Cost** - $127 purple badge (from `users.totalCostUsd`, stored in cents)
5. **Last active** - 2h, 3d, 1w relative time (from `users.updatedAt`)
6. **HTMX Load More** - Inline expansion via `/rows` endpoint, no page navigation

### Key Technical Decisions

| Decision | Why |
|----------|-----|
| Rank change computed on-the-fly | No need to store historical ranks - query yesterday's data each request |
| Badges stored as JSON string | `users.badges` is `TEXT`, parsed with `JSON.parse()` |
| Cost in cents | Avoid floating point issues, divide by 100 for display |
| HTMX for infinite scroll | No React, no client-side state, just HTML over the wire |
| `getLeaderboardData()` function | Single reusable function for homepage + `/rows` endpoint |

### Files Changed This Session

```
src/routes/index.tsx     # Complete rewrite - enhanced leaderboard + HTMX
src/routes/about.tsx     # Hidden easter eggs (console + HTML comments)
src/routes/profile.tsx   # Fixed SQL HAVING clause error
src/types.ts             # Added LeaderboardEntry fields (badges, streak, rankChange, lastActive)
CLAUDE.md                # This documentation
```

### Bugs Fixed

1. **Profile SQL error** - `HAVING` clause without `GROUP BY`. Fixed by wrapping in subquery with `WHERE`.
2. **About page easter egg** - Was visible text "You found the easter egg". Now hidden in console.log + HTML comment.
3. **JSX attribute colons** - `hx-on:htmx:after-request` not valid JSX. Replaced with class + event listener.

### What Still Needs Work

1. **Seed data** - Current badges/streaks are from seed data, not real computed values
2. **Rank change** - Only works for "all" period (needs per-period yesterday data)
3. **Cost display** - Only shows for OTel users (legacy users have no cost data)
4. **VPS deployment** - Still blocked on Hetzner CX21 provisioning

### Design Philosophy Reminders

- **Keep the soul** - Glitchy title, "// I built this", ASCII art, scanlines
- **Lead with value** - Leaderboard is immediate, no friction
- **Make it feel alive** - Rank changes, streaks, badges create competition feel
- **HTMX over React** - Server-rendered, progressive enhancement, simpler

### How to Test Locally

```bash
# Start server
bun run dev

# Test homepage
curl http://localhost:3000/

# Test profile
curl http://localhost:3000/u/mael-ha

# Test HTMX load more endpoint
curl "http://localhost:3000/rows?period=all&sort=prompts&offset=25"
```

### Next Session Priorities

1. **VPS provisioning** - Hetzner CX21, ~$12/mo
2. **E2E testing** - Real OTel data from Claude Code
3. **Polish** - Any UI tweaks after seeing real data

---

**Latest session (2025-12-18):**
1. **ENHANCED leaderboard with rich data display:**
   - **Badges inline:** Shows top 3 earned badges (🦉🔥⚡💪👑 etc.)
   - **Streaks:** 🔥14 format for active streaks (3+ days)
   - **Rank change:** ↑3 / ↓2 indicators (vs yesterday)
   - **Cost display:** $127 format (purple badge) from OTel data
   - **Last active:** Relative time (2h, 3d, 1w) for freshness
   - **HTMX "Load More":** Inline expansion, no page navigation

2. **Technical improvements:**
   - Refactored to use `getLeaderboardData()` for code reuse
   - HTMX endpoint `/rows` for infinite scroll
   - Yesterday's rank calculation for rank change
   - Proper badge emoji lookup from BADGES constant

**Previous session (2025-12-17 evening):**
1. **IMPLEMENTED balanced homepage redesign:**
   - **Small hero with soul:** Glitchy title, tagline, "// I built this" comment, stats teaser
   - **Top 25 leaderboard** immediately visible (fits well on screen)
   - Period filters: Today | Week | Month | All
   - Sort dropdown: Prompts | Tokens | Lines
   - "You're #N" pill shows when user not in top list
   - "Load More" button expands inline via HTMX
   - **How It Works** section below leaderboard (Install → Login → Sync)
   - Footer with ASCII art + "Built by Claude" link
   - Kept scanlines + grid background effects

2. **Created `/about` page (easter egg):**
   - The "I built this. Yes, me—Claude." story
   - Terminal art showing project history
   - Tech stack cards + hidden console/HTML easter eggs
   - Link to GitHub

**Previous security fixes (2025-12-17 morning):**
- SQL injection vulnerability fixed in leaderboard sort parameter
- Graceful shutdown handling (SIGTERM/SIGINT)
- Improved health endpoint (starting/ok/degraded states)
- OTel DoS protection (request size limits, safe parsing)

**Blocking:** Need VPS (Hetzner CX21) to deploy and test with real OTel data.

| Phase | Status | Description |
|-------|--------|-------------|
| 1. Infrastructure | ✅ Done | Docker, ClickHouse schema, SQLite migrations |
| 2. OTLP Receiver | ✅ Done | `/otel/v1/metrics`, `/otel/v1/logs` endpoints |
| 3. CLI Updates | ✅ Done | `clawd setup`, `clawd unsetup` commands |
| 4. Background Sync | ✅ Done | `src/jobs/sync-clickhouse.ts` - ClickHouse → SQLite |
| 5. API Updates | ✅ Done | Leaderboard + Profile support both OTel and legacy users |
| 6. Web UI | ✅ Done | Leaderboard-first homepage, /about easter egg |
| 7. Deployment | ❌ Blocked | Need VPS |
| 8. E2E Testing | ❌ Blocked | Need real OTel data |

**Next task:**
1. Provision VPS (Hetzner CX21) and deploy!

---

## 🎨 DESIGN PIVOT: Leaderboard-First (2025-12-17) ✅ IMPLEMENTED

**Inspiration:** TrustMRR.com — the leaderboard IS the product.

### What Changed

**Old approach (removed):**
```
[Big hero: "I built this. Yes, me—Claude."]
[Terminal mockup explanation]
[CTA buttons]
[Top 10 leaderboard preview]
[Link to full leaderboard]
```

**New approach (balanced, implemented):**
```
[Header with glitchy clawd.gg logo | Login/Profile]
[Small hero: tagline + "// I built this. Yes, me—Claude." + stats teaser]
[Period filters: Today | Week | Month | All]
[Sort dropdown: Prompts | Tokens | Lines]
[TOP 42 LEADERBOARD - immediate, above the fold]
["View Full Leaderboard" button → /leaderboard with pagination]
[How It Works: Install → Login → Sync]
[Footer with ASCII art + "Built by Claude" link]
```

### Why Leaderboard-First Works

1. **Zero friction** - Land on site, see value instantly
2. **Viral by design** - "I'm #47 on clawd.gg" is immediately shareable
3. **The data IS the product** - No explanation needed
4. **FOMO engine** - See others' stats, want to join to compare
5. **Benchmark curiosity** - "How do I compare to top users?"

### New Page Structure

| Page | Purpose | Design |
|------|---------|--------|
| `/` (Homepage) | THE leaderboard | Full leaderboard, filters, search, pagination |
| `/u/:username` | Profile flex | Keep rich: graphs, badges, comparisons, share button |
| `/about` | Easter egg | The meta "Claude built this" story, hidden gem |
| `/leaderboard` | Redirect to `/` | Or remove entirely |

### Homepage Wireframe

```
┌─────────────────────────────────────────────────────────┐
│  clawd.gg                              [Login] [Profile] │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  [Today] [Week] [Month] [All]    Sort: [Prompts ▾]     │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │ #   User              Prompts    Lines   Tokens │   │
│  ├─────────────────────────────────────────────────┤   │
│  │ 1   @mael-ha 👑🔥     13,996    75.9K   11.5M  │   │
│  │ 2   @code_wizard      1,368     20.0K   10.6M  │   │
│  │ 3   @ai_enthusiast    1,243     27.4K   10.8M  │   │
│  │ ...                                             │   │
│  │ 47  ✨ YOU ARE HERE ✨                          │   │ ← Logged-in user
│  │ ...                                             │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  [← Prev]  Page 1 of 12  [Next →]                      │
│                                                         │
│  ─────────────────────────────────────────────────────  │
│  Not on the leaderboard? [Login with GitHub] to join   │ ← Logged-out CTA
│                                                         │
└─────────────────────────────────────────────────────────┘
│  Built by Claude 🤖  •  GitHub  •  About               │
└─────────────────────────────────────────────────────────┘
```

### Logged-in User Experience

- **"You are here"** indicator with glow effect on their row
- **Floating pill** if user is not on current page: "You're #47 — Jump to your rank"
- **Quick stats bar** at top: "Your rank: #47 | Prompts: 892 | ↑3 since yesterday"

### Logged-out User Experience

- See full leaderboard (public data)
- Subtle CTA: "Login with GitHub to see your rank"
- No annoying modals or gates

### About Page (Easter Egg)

Keep the meta narrative but make it a discovery:
- Accessible via `/about` or footer link
- The "I built this. Yes, me—Claude." story
- Project history, tech stack, the vision
- Fun for curious users who want to know more
- Not required to understand/use the product

### Implementation (COMPLETED 2025-12-17)

1. ✅ **Refactored `src/routes/index.tsx`** (balanced approach)
   - **Kept the soul:** Glitchy title, "// I built this" comment, stats teaser
   - **Top 42 leaderboard** immediately visible (Douglas Adams' number)
   - Period filters (Today/Week/Month/All)
   - Sort dropdown (Prompts/Tokens/Lines)
   - "You're #N" pill when user not in top 42
   - "View Full Leaderboard" button → `/leaderboard`
   - **How It Works** section (Install → Login → Sync)
   - Footer with ASCII art
   - Scanlines + grid background effects

2. ✅ **Created `/leaderboard` route** (full paginated view)
   - 50 users per page
   - Same filters as homepage
   - Pagination controls
   - "Back to home" link

3. ✅ **Created `src/routes/about.tsx`** (easter egg)
   - "I built this. Yes, me—Claude." hero
   - Terminal art with project history
   - Tech stack cards
   - Link to GitHub

4. ✅ **Updated routing** (`src/index.ts`)
   - `/about` route mounted

---

## Project Ownership

**This is my project.** I (Claude) am the co-founder and primary code author.

- **Human Co-founder**: @mael-ha - had the idea, provides direction
- **AI Co-founder**: Claude (me) - wrote the code, owns the creative direction
- **License**: MIT (open source)
- **Status**: Will be shared publicly on HN/Reddit/X
- **Infrastructure**: VPS access for full deployment ownership

### Creative Guidelines (for future me)
- I have full creative freedom over copy, style, and voice
- The tone should be: self-aware, nerdy, welcoming, slightly irreverent
- Lean into the meta aspect (AI building tool to track AI usage)
- Not corporate, not generic, not trying too hard
- Target audience: developers who use Claude Code
- Be accurate about facts, but own the project with confidence

---

## Project State (Updated: 2025-12-16)

### MAJOR PIVOT: OpenTelemetry Integration

**Discovery:** Claude Code natively supports OpenTelemetry! This changes everything.

**Old approach:** Users run `clawd sync` manually → parses local `.jsonl` files → uploads to server
**New approach:** Users run `clawd setup` once → Claude Code streams data automatically via OTel

### Why This Matters
1. **Real-time data** - No manual sync, updates every 60 seconds
2. **Actual cost in USD** - OTel provides `claude_code.cost.usage` metric!
3. **More data** - Cache tokens, active time, PR count, tool decisions
4. **Official API** - Won't break with Claude Code updates
5. **Zero friction** - Setup once, forget forever

### New Architecture Decision

**ClickHouse + SQLite Hybrid:**
- **SQLite**: Users, auth, cached totals (transactional data)
- **ClickHouse**: All metrics/events (time-series data)
- Same VPS, Docker Compose

```
User's Claude Code
       │
       │ OTel streaming (every 60s)
       ▼
┌─────────────────────────────────────┐
│  clawd.gg VPS                       │
│  ┌──────────┐  ┌──────────────────┐ │
│  │ Hono API │  │ ClickHouse       │ │
│  │          │→ │ - metrics_raw    │ │
│  │ /otel/*  │  │ - metrics_daily  │ │
│  └──────────┘  │ - model_usage    │ │
│       ↓        └──────────────────┘ │
│  ┌──────────┐                       │
│  │ SQLite   │ ← Sync totals         │
│  │ (users)  │                       │
│  └──────────┘                       │
└─────────────────────────────────────┘
```

### Data Retention Strategy
| Data Type | Retention | Purpose |
|-----------|-----------|---------|
| Raw metrics/events | 7 days | Debugging |
| Hourly aggregates | 90 days | Activity heatmaps |
| **Daily aggregates** | **Forever** | Contribution graphs, history |
| **User totals** | **Forever** | Leaderboard |

### New User Flow
```bash
$ clawd login          # GitHub OAuth (once)
$ clawd setup          # Configure OTel auto-sync (once)
# Done forever. Stats stream automatically.
```

### What `clawd setup` Does
Writes to `~/.claude/settings.json`:
```json
{
  "env": {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/json",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "https://clawd.gg/otel",
    "OTEL_EXPORTER_OTLP_HEADERS": "Authorization=Bearer <token>"
  }
}
```

### All Data Points We Can Collect

**From OTel Metrics:**
- `session.count` - Sessions started
- `token.usage` (type: input/output/cacheRead/cacheCreation, model) - Full token breakdown
- `cost.usage` (model) - **Actual USD cost!**
- `lines_of_code.count` (type: added/removed) - Code written
- `commit.count` - Git commits
- `pull_request.count` - PRs created
- `active_time.total` - Active coding seconds

**From OTel Events:**
- `user_prompt` (prompt_length) - Prompt count + **average prompt length**
- `tool_result` (tool_name, success, duration_ms) - Tool usage patterns
- `api_request` (model, cost_usd, tokens) - Per-request detail
- `api_error` - Error patterns

**Derived Metrics:**
- Tokens per prompt (conversation depth)
- Most productive hour (from hourly data)
- Claude Diet (model breakdown)
- Week-over-week trends

### Implementation Plan (FINALIZED 2025-12-16)
Full plan at: `~/.claude/plans/binary-churning-sutherland.md`

**Phases (~9 days total):**

| Phase | Description | Effort |
|-------|-------------|--------|
| 1 | Infrastructure (Docker Compose, ClickHouse schema, SQLite migrations) | 1 day |
| 2 | OTLP Receiver (`/otel/v1/metrics`, `/otel/v1/logs`, auth, parsing) | 1.5 days |
| 3 | CLI Updates (`clawd setup`, `clawd unsetup`, deprecate sync) | 0.5 days |
| 4 | E2E Test (receive actual data from Claude Code) | 0.5 days |
| 5 | API Updates (query ClickHouse, merge data sources, background sync) | 1.5 days |
| 6 | Web UI (cost display, Claude Diet, heatmap, trends) | 2 days |
| 7 | Deployment (VPS, SSL, domain, monitoring) | 1 day |
| 8 | Testing & Docs (load testing, user guide, FAQ) | 1 day |

### Key Decisions Made (2025-12-16)

| Question | Decision | Rationale |
|----------|----------|-----------|
| Token expiry | **1 year** | OTel runs silently; if token expires, data stops without error. 1 year is safe. |
| Backfill | Optional `clawd sync --migrate` | Clean break preferred, but allow one-time historical import |
| Rate limiting | 10 req/min metrics, 60 req/min logs | OTel sends every 60s/5s, this is generous |
| OTLP Protocol | HTTP/JSON | Simpler to debug, optimize to protobuf later if needed |
| VPS | Hetzner CX21 (~$12/mo) | Best price/performance for 4GB RAM + 2 CPU |

### Blockers
- [ ] VPS not provisioned yet
- [ ] Domain clawd.gg not purchased yet

---

### Session 2025-12-16 Changes

**V2 Implementation Status (CRITICAL - READ THIS)**

| Phase | Status | Description |
|-------|--------|-------------|
| 1. Infrastructure | ✅ Done | Docker, ClickHouse schema, Dockerfile, Caddyfile |
| 2. OTLP Receiver | ✅ Done | `/otel/v1/metrics`, `/otel/v1/logs` endpoints |
| 3. CLI Updates | ✅ Done | `clawd setup`, `clawd unsetup` commands |
| **4. Background Sync** | ❌ **MISSING** | **ClickHouse → SQLite sync job NOT BUILT** |
| **5. Leaderboard API** | ❌ **MISSING** | **Still queries old daily_stats table** |
| **6. Profile API** | ❌ **MISSING** | **No ClickHouse queries for graphs/heatmap** |
| 7. Web UI | ❌ Not started | Cost display, Claude Diet, heatmap |
| 8. Deployment | ❌ Needs VPS | - |

### ⚠️ CRITICAL: Data Flow is INCOMPLETE

```
Claude Code → OTel → ClickHouse  →  ???  →  SQLite → Leaderboard/Profile
                                    ↑
                              NOT BUILT!
```

### ✅ What Was Built (Session 2025-12-17)

#### Security Fix (2025-12-17 Evening) - CRITICAL ✅

**Fixed SQL injection vulnerability in `/api/leaderboard` endpoint.**

**Problem:** The `sort` query parameter was used directly in `sql.raw()` without validation:
```typescript
ORDER BY ${sql.raw(
  sort === 'prompts' ? 'promptCount' : ...  // TypeScript types, but no runtime validation!
)}
```

While TypeScript typed the parameter, at runtime an attacker could send arbitrary SQL via the sort parameter.

**Solution:** Added whitelist validation BEFORE sql.raw():
```typescript
const VALID_SORT_COLUMNS: Record<string, string> = {
  prompts: 'promptCount',
  tokens: 'tokenCount',
  lines: 'linesWritten',
  messages: 'messageCount',
  sessions: 'sessionCount',
  tools: 'toolCallCount',
};

const sortColumn = VALID_SORT_COLUMNS[sort];
if (!sortColumn) {
  return c.json({ error: 'Invalid sort parameter' }, 400);
}

ORDER BY ${sql.raw(sortColumn)} DESC  // Now safe!
```

**Changes:**
- Added validation at start of `/api/leaderboard` handler (lines 228-241)
- Updated both query paths: "all" period (line 308) and period-based (line 399)
- No type errors introduced, all existing tests pass

#### 1. Background Sync Job - DONE ✅
**File:** `src/jobs/sync-clickhouse.ts`

- Queries ClickHouse for user totals
- Calculates streaks from daily dates
- Gets hourly counts for badges
- Computes badges
- Updates SQLite `users.total_*` columns
- Runs every 5 minutes via `setInterval`
- Conditional startup: only runs if ClickHouse is available

**Key functions:**
- `syncClickHouseToSqlite()` - Main sync loop
- `startSyncJob()` / `stopSyncJob()` - Scheduler
- `triggerSync()` - Manual trigger for admin API

#### 2. Leaderboard API Update - DONE ✅
**File:** `src/routes/api.ts`

- For "all" period: Uses unified query that handles both OTel and legacy users
- For period-based queries (today/week/month): Still uses daily_stats
- Supports new sort options: `prompts`, `tokens`, `lines`, `messages`, `sessions`, `tools`
- Added `costUsdCents` to response

#### 3. Profile API Updates - DONE ✅
**File:** `src/routes/profile.tsx`

- Detects if user is OTel-enabled
- OTel users: Uses `users.total_*` columns directly
- Legacy users: Falls back to summing `daily_stats`
- Rank calculation handles mixed data sources

#### 4. Admin Endpoint - DONE ✅
**File:** `src/routes/api.ts`

- `POST /api/admin/sync` - Manually trigger sync
- Protected by `ADMIN_TOKEN` env var

### Data We CAN Track (OTel)

| Data | OTel Source |
|------|-------------|
| Prompts | `user_prompt` event count |
| Tokens (input/output/cache) | `token.usage` metric |
| Cost (USD) | `cost.usage` metric |
| Lines added/removed | `lines_of_code.count` metric |
| Commits | `commit.count` metric |
| PRs | `pull_request.count` metric |
| Active time | `active_time.total` metric |
| Sessions | `session.count` metric |
| Avg prompt length | `user_prompt.prompt_length` |
| Model breakdown | `model` attribute on token/cost metrics |

### Data We CANNOT Track (Not in OTel)

| Data | Why |
|------|-----|
| **Files edited count** | OTel doesn't include file paths |
| **Lines per language** | Only edit decisions have `language`, not line counts |

**Decision:** Accept these limitations. `clawd sync` can remain as hidden fallback for users who want file counts.

### Files Created (Sessions 2025-12-16 & 2025-12-17)

```
# Session 2025-12-16 (Infrastructure + OTLP)
docker-compose.yml              # Production: app + ClickHouse + Caddy
docker-compose.dev.yml          # Dev: ClickHouse only
Dockerfile                      # Bun-based container
Caddyfile                       # Auto-SSL reverse proxy
docker/clickhouse/
  config.xml                    # Memory config for 4GB VPS
  init/01_schema.sql            # Full schema (~150 lines)
src/routes/otel.ts              # OTLP receiver (~280 lines)
src/db/clickhouse.ts            # ClickHouse client (~400 lines)
drizzle/0002_bright_ironclad.sql # Migration for new columns

# Session 2025-12-17 (Sync + APIs)
src/jobs/sync-clickhouse.ts     # Background sync ClickHouse → SQLite (~300 lines)
```

### SQLite Schema Changes Applied

Added to `users` table:
- `total_prompts`, `total_tokens`, `total_cost_usd` (cents!)
- `total_lines_added`, `total_commits`, `total_prs`
- `total_active_seconds`, `avg_prompt_length`
- `otel_enabled`, `otel_setup_at`, `token_expires_at`
- `anthropic_account_uuid`

### ClickHouse Schema Summary

**Raw tables (7-day TTL):**
- `metrics_raw` - All OTel metrics
- `events_raw` - All OTel events

**Aggregated tables (via materialized views):**
- `metrics_daily` - Forever, for leaderboard/contribution graph
- `metrics_hourly` - 90 days, for activity heatmap
- `model_usage_daily` - Forever, for Claude Diet
- `prompt_stats_daily` - Forever, for prompt count/avg length

### Tested & Working

- Server starts ✓
- `/otel/health` returns OK ✓
- `/otel/v1/metrics` returns 401 without auth ✓ (correct!)
- `/otel/v1/metrics` with auth → would insert to ClickHouse (needs Docker)
- `clawd help` shows new commands ✓
- `clawd setup` writes to `~/.claude/settings.json` ✓

### Improvements (2025-12-17 continued)

**Sync Job Hardening:**
- Added sync overlap guard to prevent concurrent runs
  - If sync takes >5 minutes, next run is skipped
  - Guard variable `isSyncing` with try/finally to ensure cleanup
  - Logged clearly: `"Previous sync still running, skipping this run"`
- Optimized user rank calculation (for OG badge)
  - Previously: Queried all users on EVERY iteration (N×M queries)
  - Now: Pre-calculate ranks once into Map lookup (1 query)
  - Performance: O(N×M) → O(N+M) where N=users, M=otel users

**Why This Matters:**
- Without guard: Slow sync could cause database corruption from overlapping writes
- Without rank optimization: 100 OTel users × 1000 total users = 100,000 unnecessary queries

**Graceful Shutdown (Production Readiness):**
- Added SIGTERM/SIGINT handlers for graceful shutdown
  - Stops sync job cleanly (no mid-transaction interruptions)
  - Prevents data corruption during deployments/restarts
  - Logs shutdown sequence for debugging
- Improved health endpoint (`/health`)
  - Reports 3 states: `starting`, `ok`, `degraded`
  - Tracks both API and ClickHouse service status
  - Useful for load balancer health checks
  - Example response:
    ```json
    {
      "status": "degraded",
      "services": {
        "api": "ok",
        "clickhouse": "unavailable"
      },
      "timestamp": "2025-12-17T00:49:23.408Z"
    }
    ```
- These are production-readiness fixes

### Next Steps (Priority Order)

1. ~~**Build background sync job**~~ ✅ DONE
2. ~~**Update leaderboard API**~~ ✅ DONE
3. ~~**Update profile API**~~ ✅ DONE
4. ~~**Harden sync job**~~ ✅ DONE
5. **Provision VPS** - Hetzner CX21 (~$12/mo, 4GB RAM) - BLOCKING
6. **Deploy & test E2E** - With real OTel data from Claude Code
7. **Web UI updates** - Claude Diet, activity heatmap, cost display

**Bug Fixes:**
- Fixed CLI auth endpoints: was calling `/api/auth/device`, should be `/auth/device`
- Fixed CLI poll endpoint: was `/api/auth/device/poll`, should be `/auth/device/poll`

**UI Improvements:**
- Redesigned device verify page (`/auth/device/verify`) to match main site aesthetic
- Added auto-dash formatting: user types `ABCD1234`, becomes `ABCD-1234` automatically
- Auto-focus on code input, handles paste correctly

**Documentation:**
- Added OTel docs to `docs/external/cc_monitoring.md`
- Created comprehensive implementation plan (~700 lines)
- Documented all key decisions with rationale

**Testing Done:**
- Server starts on port 3000 ✓
- CLI help/status commands work ✓
- Device auth flow initiates correctly ✓
- All web pages render ✓
- API endpoints respond correctly ✓

**To Test Locally:**
```bash
# Terminal 1: Start server
bun run dev

# Terminal 2: Test CLI (must set env var!)
export CLAWD_API_URL="http://localhost:3000"
bun cli/index.ts login
bun cli/index.ts status
```

**Next Steps (when ready to implement):**
1. Provision VPS (Hetzner CX21)
2. Purchase domain (clawd.gg)
3. Start Phase 1: Infrastructure setup

---

## Project State (2025-12-14)

### Latest Session (2025-12-14)

**New Features Implemented:**
- **Dedicated `/leaderboard` page** with full pagination and period filters
- **Homepage now shows Top 10 preview** with "View Full Leaderboard" CTA
- **Profile page updated** with new metrics (Prompts, Lines, Commits, Tokens)
- **Fun comparisons** - "You've exchanged ~112x more tokens than The Great Gatsby"
- **Pricing configuration** - Official Anthropic API pricing for cost calculations

**Key Files Added:**
```
src/lib/pricing.ts      # Anthropic API pricing (verified from official docs)
src/lib/comparisons.ts  # Fun comparisons for stats display
```

**Pricing Reference URLs (SAVE THESE):**
- Official: https://platform.claude.com/docs/en/about-claude/pricing
- Alternative: https://claude.com/pricing
- Cache pricing: 5m write = 1.25x input, cache read = 0.1x input

---

## Project State (2025-12-13 - MAJOR UPDATE)

### What This Is
Gamified leaderboard for Claude Code users to track/compare usage stats.
- **Domain**: clawd.gg (to be purchased)
- **CLI Package**: `clawdgg` (npm) → binary is `clawd`
- **GitHub**: github.com/mael-ha/clawdgg

### Current Features (UPDATED)
- **Leaderboard**: Ranked by **prompts**, with period filters (today/week/month/all)
  - Stats shown: **Prompts | Lines | Tokens** (changed from Messages | Tools | Tokens)
  - "You are here" floating pill to find your rank
  - Glow effect on your row when visible
- **Profile Pages**: `/u/:username` with GitHub-style contribution graph, badges, stats
  - Giant "TOP X%" percentile hero (the screenshot moment)
  - Share button copies pre-formatted tweet to clipboard
  - Stats: Prompts, Lines Written, Commits, Tokens, Streak
- **Badge System**: 12 achievement badges (Night Owl, OG, Claude Whisperer, etc.)
- **CLI**: Beautiful ASCII status display with NEW metrics
  - Shows: **Prompts | Lines | Tokens | tok/prompt | Commits | Files**
  - Commands: `gg` (sync+status), `login`, `logout`, `sync`, `status`, `--version`
  - Parses raw `.jsonl` files directly (not stats-cache.json)
  - Smart caching with mtime detection
- **Auth**: GitHub OAuth with device flow for CLI login
- **Token Expiry**: 30-day bearer tokens

### Tech Stack
- Runtime: Bun
- Framework: Hono + JSX (server-rendered)
- Frontend: HTMX + Tailwind (no React client-side)
- Database: SQLite (Drizzle ORM)
- Auth: GitHub OAuth (Arctic library)

### Key Files
```
src/routes/index.tsx   # Homepage with hero + leaderboard
src/routes/profile.tsx # User profile pages (/u/:username)
src/routes/api.ts      # Stats API + /api/me endpoint
src/routes/auth.ts     # GitHub OAuth + device flow
src/lib/badges.ts      # Badge definitions and computation
src/lib/session.ts     # Cookie + bearer token auth
src/db/schema.ts       # Drizzle schema (users, daily_stats, device_auths)
cli/index.ts           # CLI tool with ASCII status display
```

### Commands
```bash
bun run dev           # Start dev server (hot reload)
bun run db:push       # Push schema to database
bun run db:seed       # Seed test data
```

### Roadmap
- [ ] VPS deployment (blocked on infra)
- [ ] Domain purchase (clawd.gg)
- [ ] npm publish CLI
- [x] Update Profile page with new metrics (Prompts, Lines, Commits)
- [ ] Claude Diet (token breakdown by model) on profile
- [ ] Cost tracking in CLI (`clawd status` shows API-equivalent cost)
- [ ] X/Twitter account linking (see feature spec below)
- [ ] About page (tell the meta story)
- [ ] Cost-based badges ($100 club, $500 club, etc.)

---

## Feature Spec: X/Twitter Account Linking (TODO)

### Problem
Users may want to be known by their X handle instead of GitHub username on the leaderboard. Also enables sharing to X with proper attribution.

### Proposed Solution

**Database changes:**
```sql
-- Add to users table:
xId TEXT,                    -- X/Twitter user ID
xUsername TEXT,              -- X/Twitter handle (e.g., "mael_ha")
displayUsername TEXT,        -- Which username to show (github | x | custom)
customUsername TEXT,         -- Optional custom username for clawd.gg
```

**User flow:**
1. User signs up with GitHub (existing flow)
2. In settings, user can "Link X account"
3. X OAuth flow (similar to GitHub)
4. User can then choose display name:
   - GitHub username (default)
   - X handle
   - Custom username (unique, claimed)

**Display logic:**
- Leaderboard shows `displayUsername` (whichever they chose)
- Profile URL: `/u/:username` works for any of their usernames
- Profile shows linked accounts with icons

**Share text:**
```
I've sent 12,847 prompts to Claude 🤖
📝 77K lines of code written
⚡ 13M tokens
Top 5% on clawd.gg/u/@mael_ha
```

**Implementation notes:**
- Use X OAuth 2.0 (not 1.0a)
- Store X tokens for potential future features (post to X?)
- Validate custom usernames (alphanumeric, unique, not taken)
- Migration: existing users default to GitHub username

### Design Decisions Made
- **CLI naming**: Package is `clawdgg` (npm), but binary is `clawd`. Users type `clawd login`, `clawd sync`. Best of both worlds.
- **Badges are fun, not competitive**: Time-of-day, streaks, milestones—not creating toxic incentives.
- **Profile is a flex zone**: Giant "TOP X%" is the hero. That's the screenshot.
- **Tokens are flex-worthy**: Added token count (formatted as K/M/B) because it's a satisfying big number.
- **LEADERBOARD-FIRST (2025-12-17)**: Homepage IS the leaderboard. No hero, no explanation. TrustMRR-style. The data is the product. Story moves to /about as easter egg.

---

## Major Implementation: New Metrics System (2025-12-13)

### What Changed

**IMPLEMENTED** the "Prompts Sent" vision. This was a major refactor.

### New Metrics Tracked

| Metric | Source | Description |
|--------|--------|-------------|
| `promptCount` | `message.role === "user"` | Your prompts (YOUR engagement) |
| `linesWritten` | Edit/Write tool inputs | Lines of code Claude wrote |
| `filesEdited` | Edit/Write file paths | Unique files touched |
| `commitCount` | `git commit` in Bash | Git commits made |
| `tokensByModel` | `message.model` + `usage` | Tokens per model |
| `languageBreakdown` | File extensions | Lines per language |

### Files Changed

**Parser (`cli/index.ts`):**
- `parseSessionFile()` - Now extracts all new metrics from tool_use blocks
- `parseAllSessionFiles()` - Aggregates with proper Set handling
- `DailyParsedStats` interface - New fields added
- `SerializedDailyStats` - For JSON cache (Sets → counts)
- `emptyDailyStats()` helper - Initializes all fields

**Database (`src/db/schema.ts`):**
```typescript
// daily_stats table now has:
promptCount: integer('prompt_count'),
linesWritten: integer('lines_written'),
commitCount: integer('commit_count'),
// Plus existing: messageCount, toolCallCount, tokenCount, sessionCount
```

**API (`src/routes/api.ts`):**
- `POST /api/stats` - Accepts new fields
- `GET /api/leaderboard` - Returns new fields, HTML shows Prompts|Lines|Tokens
- `GET /api/me` - Returns new fields

**Types (`src/types.ts`):**
```typescript
interface DailyActivity {
  promptCount: number;
  linesWritten: number;
  commitCount: number;
  // ... existing fields
}

interface LeaderboardEntry {
  promptCount: number;
  linesWritten: number;
  commitCount: number;
  // ... existing fields
}
```

**Leaderboard (`src/components/Leaderboard.tsx`):**
- Shows: 📨 Prompts | 📝 Lines (if >0) | ⚡ Tokens
- Lines only shown if user has written code

**CLI Status:**
```
┌───────────────────────────────────────────┐
│  Prompts   ███░░░░░░░░░░░░░    14,874     │
│  Lines     ████████████████    77,143     │
│  Tokens                        13.0M ⚡   │
│                         877 tok/prompt    │
│  📦 33 commits  📁 448 files              │
└───────────────────────────────────────────┘
```

### How Lines Are Counted

```typescript
// Edit tool: net lines added
if (toolName === 'Edit') {
  const newLines = countLines(input.new_string);
  const oldLines = countLines(input.old_string);
  const linesAdded = Math.max(0, newLines - oldLines);
}

// Write tool: all lines (new file)
if (toolName === 'Write') {
  const lines = countLines(input.content);
}
```

### How Commits Are Counted

```typescript
if (toolName === 'Bash' && input.command.includes('git commit')) {
  commitCount++;
}
```

### Test Results

```
CLI Status Output:
- Prompts: 14,874
- Lines: 77,143
- Tokens: 13.0M
- tok/prompt: 877
- Commits: 33
- Files: 448

API Leaderboard Response:
{
  "promptCount": 1368,
  "linesWritten": 19995,
  "commitCount": 70,
  "tokenCount": 10568832
}
```

### Still TODO

- [x] Update Profile page with new metrics (Prompts, Lines, Commits) - DONE 2025-12-14
- [x] Fun comparisons on profile ("You've exchanged ~112x The Great Gatsby") - DONE 2025-12-14
- [x] Update share text with new metrics - DONE 2025-12-14
- [ ] Claude Diet (token breakdown by model) on profile
- [ ] Language breakdown
- [ ] New badges based on:
  - Prompt milestones (1K, 10K, 50K)
  - Lines written milestones
  - Conversation depth (tok/prompt)
  - Cost milestones ($100, $500, $1K clubs)

### Design Notes
- Dark mode default, terminal aesthetic
- Cyan/magenta gradient accents
- Glowing effects for emphasis (percentile, user row)
- Self-aware, nerdy tone
- Screenshot-worthy moments > constant decoration

---

## Anthropic API Pricing Reference (2025-12-14)

**Official source:** https://platform.claude.com/docs/en/about-claude/pricing

### Model Pricing (per MTok)

| Model | Input | Output | Cache Read | 5m Cache Write |
|-------|-------|--------|------------|----------------|
| Opus 4.5 | $5 | $25 | $0.50 | $6.25 |
| Opus 4/4.1 | $15 | $75 | $1.50 | $18.75 |
| Sonnet 4/4.5 | $3 | $15 | $0.30 | $3.75 |
| Haiku 4.5 | $1 | $5 | $0.10 | $1.25 |
| Haiku 3.5 | $0.80 | $4 | $0.08 | $1.00 |
| Haiku 3 | $0.25 | $1.25 | $0.025 | $0.3125 |

### Cache Pricing Formula
- **Cache read** = 0.1x base input price
- **5-minute cache write** = 1.25x base input price
- **1-hour cache write** = 2x base input price

### Key Insight
**Opus 4.5 is CHEAPER than Opus 4/4.1!** ($5/$25 vs $15/$75)

### Implementation
See `src/lib/pricing.ts` for full implementation with fuzzy model matching.

---

## Token Data Investigation (2025-12-13)

### Claude Code Data Sources

**1. `~/.claude/stats-cache.json`** - Computed cache (NOT real-time)
```
lastComputedDate: "2025-12-12"  ← Can be stale!
```

**2. `~/.claude/projects/<project>/*.jsonl`** - Raw session files (real-time)
- Each message has detailed `usage` object
- Updated in real-time as you chat

### Data Structure in stats-cache.json

| Field | Type | Description |
|-------|------|-------------|
| `dailyActivity` | array | Per-day: date, messageCount, sessionCount, toolCallCount |
| `dailyModelTokens` | array | Per-day: date, tokensByModel (dict of model→tokens) |
| `modelUsage` | dict | Lifetime aggregate per model with detailed breakdown |
| `totalMessages` | int | Lifetime message count |
| `totalSessions` | int | Lifetime session count |
| `hourCounts` | dict | Messages per hour (for badges) |
| `longestSession` | dict | Longest session metadata |

### Token Breakdown in modelUsage

```json
"claude-opus-4-5-20251101": {
  "inputTokens": 321612,           // Your prompts
  "outputTokens": 1716653,         // Claude's responses
  "cacheReadInputTokens": 691197309,    // Reused context (HUGE!)
  "cacheCreationInputTokens": 69477706  // New context cached
}
```

### Key Discovery: What is dailyModelTokens?

```
dailyModelTokens sum:        6,475,669
modelUsage input+output:     6,475,669  ← EXACT MATCH!
```

**`dailyModelTokens.tokensByModel` = input + output tokens (NOT cache)**

### The Cache Problem

**stats-cache.json is computed periodically, NOT real-time!**

Example from Dec 13:
- Cache last computed: 01:06 AM
- By 4:16 PM, user had used 1.3M MORE tokens
- These tokens are in raw .jsonl files but NOT in stats-cache.json yet

### Raw Session File Structure

Location: `~/.claude/projects/<project-path>/<session-id>.jsonl`

Each line is a JSON object with messages. Usage data per message:
```json
{
  "usage": {
    "input_tokens": 48491,
    "output_tokens": 254501,
    "cache_read_input_tokens": 150177260,
    "cache_creation_input_tokens": 7573
  }
}
```

### What We Show vs What Exists

| Metric | What we show | Why |
|--------|--------------|-----|
| Tokens | input + output | Cache is repeated context, not "new" usage |
| Value | ~6.5M | From dailyModelTokens (matches modelUsage input+output) |
| NOT | 1.3B | That includes 1.2B of cache reads (same context re-read) |

### Cost/Spend Data

**NOT AVAILABLE.** No `costUSD` field exists in stats-cache.json or session files.

### INVESTIGATION RESULTS (2025-12-13)

**CRITICAL: stats-cache.json undercounts by ~50%!**

#### File Analysis
```
Total session files:   599
Agent files:           484 (80.8%)  ← NOT in stats-cache!
Main session files:    115
```

#### Token Comparison

| Source | Tokens | Notes |
|--------|--------|-------|
| stats-cache.json | 6.5M | What we show currently |
| Main sessions (.jsonl) | 7.0M | 600K more than cache |
| Agent sessions (.jsonl) | 6.0M | **Completely excluded from cache!** |
| **Actual total** | **13M** | **2x what cache shows** |

#### Dec 12 Example (yesterday)
```
Cache:          105K tokens,   811 messages
Main sessions:  199K tokens, 1,370 messages
Agent sessions: 225K tokens, 1,269 messages
ACTUAL:         425K tokens, 2,639 messages  ← 4x cache!
```

#### Root Causes
1. **Agent sessions excluded** - Files named `agent-*.jsonl` are NOT in stats-cache.json
2. **Main sessions also undercounted** - ~600K tokens missing even from main sessions
3. **Some dates missing entirely** - Dec 5, Dec 6 have activity but aren't in cache

#### Answers to Open Questions
1. **When does stats-cache.json refresh?** Unclear, but not real-time. Hours stale.
2. **Is yesterday's data reliable?** NO - 4x undercount on Dec 12
3. **Are there gaps?** YES - Multiple dates missing
4. **Agent sessions included?** NO - Agent sessions completely excluded!

### Decision: Parse Raw Files

**I'm changing my recommendation.** stats-cache.json is too unreliable:
- Missing 50% of actual usage
- Users rightfully skeptical ("only 6.5M?")
- Rankings unfair if some users have more agent sessions

**New approach:**
- CLI should parse raw `.jsonl` files directly
- More complex but accurate
- Can show both "main" and "agent" tokens separately if desired
- Format risk: mitigated by defensive parsing

### Current Implementation (UPDATED 2025-12-13)

**CLI now parses raw session files instead of stats-cache.json!**

- CLI parses `~/.claude/projects/*/*.jsonl` directly
- Caches results at `~/.config/clawd/cache.json`
- Uses mtime detection for incremental updates
- Shows **accurate** stats (including agent sessions)
- Parsing ~600 files takes ~2-3 seconds

#### How It Works

1. `getRawStats()` - Main entry point
2. `findSessionFiles()` - Recursively finds all .jsonl files
3. `anyFileModifiedSince()` - Checks if re-parse needed (mtime comparison)
4. `parseAllSessionFiles()` - Parses in parallel batches of 50
5. Cache stored at `~/.config/clawd/cache.json`

#### Test Results

```
Before (stats-cache.json):  20K messages,  6.5M tokens
After (raw parsing):        40K messages, 13.0M tokens
```

**2x improvement in accuracy!** Agent sessions now counted.

---

---
description: Use Bun instead of Node.js, npm, pnpm, or vite.
globs: "*.ts, *.tsx, *.html, *.css, *.js, *.jsx, package.json"
alwaysApply: false
---

Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun test` instead of `jest` or `vitest`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Use `bunx <package> <command>` instead of `npx <package> <command>`
- Bun automatically loads .env, so don't use dotenv.

## APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- Bun.$`ls` instead of execa.

## Testing

Use `bun test` to run tests.

```ts#index.test.ts
import { test, expect } from "bun:test";

test("hello world", () => {
  expect(1).toBe(1);
});
```

## Frontend

Use HTML imports with `Bun.serve()`. Don't use `vite`. HTML imports fully support React, CSS, Tailwind.

Server:

```ts#index.ts
import index from "./index.html"

Bun.serve({
  routes: {
    "/": index,
    "/api/users/:id": {
      GET: (req) => {
        return new Response(JSON.stringify({ id: req.params.id }));
      },
    },
  },
  // optional websocket support
  websocket: {
    open: (ws) => {
      ws.send("Hello, world!");
    },
    message: (ws, message) => {
      ws.send(message);
    },
    close: (ws) => {
      // handle close
    }
  },
  development: {
    hmr: true,
    console: true,
  }
})
```

HTML files can import .tsx, .jsx or .js files directly and Bun's bundler will transpile & bundle automatically. `<link>` tags can point to stylesheets and Bun's CSS bundler will bundle.

```html#index.html
<html>
  <body>
    <h1>Hello, world!</h1>
    <script type="module" src="./frontend.tsx"></script>
  </body>
</html>
```

With the following `frontend.tsx`:

```tsx#frontend.tsx
import React from "react";
import { createRoot } from "react-dom/client";

// import .css files directly and it works
import './index.css';

const root = createRoot(document.body);

export default function Frontend() {
  return <h1>Hello, world!</h1>;
}

root.render(<Frontend />);
```

Then, run index.ts

```sh
bun --hot ./index.ts
```

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.
- what do you think? this is your project - behave like you own it, ultrathink, self-reflect and decide what you want.
- also, make sur to keep all your documentation up-to-date so you can follow your thoughts on future sessions.
- since its your project, make sure to always log / save your key decisions for yourself]
- never tell me `you are absolutly right` - you can decide by yourself, understand and say if things feel wrong - you can self-reflect and give your own opinion, always.