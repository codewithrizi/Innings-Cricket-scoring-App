# Innings — Vercel + Supabase Cloud se apne VPS par (A to Z)

Ye guide Innings ko **Oracle Cloud ARM VPS (Ubuntu 24.04)** par shift karne ka
complete runbook hai — Coolify + self-hosted Supabase ke saath, taake commercial
use aur ads bilkul legal aur bina kisi free-tier limit ke chalein.

**Sab se ahem baat:** purana data, users, Google login, push notifications — sab
kuch chalta rahega. Neeche har step mein likha hai ke kis cheez ko *bilkul same*
rakhna hai.

> ⚠️ Har command `ubuntu` user se chalani hai (Oracle ka default user).
> Jahan `sudo` likha hai, wahan sudo zaroori hai.

---

## 0. Pehle poori picture samajh lo

### Abhi (Vercel + Supabase Cloud)

```
Android app (Capacitor shell, v1.0.6)
   │  WebView → https://innings-cricket-scoring-app.vercel.app   ← APK ke andar baked
   ▼
Vercel (Next.js 15, SSR, Auth.js, server actions)   +   Vercel Cron × 2
   │
   ▼
Supabase Cloud ── Postgres (Prisma)
               ├─ Realtime broadcast (live spectator)
               └─ Storage bucket "media" (logos/photos)
```

### Migration ke baad (sab kuch tumhare VPS par)

```
Android app (v1.0.7+)
   │  WebView → https://innings.codewithrizi.online
   ▼
┌──────────── Oracle VPS · Ubuntu 24.04 · ARM (Ampere A1) ─────────────┐
│  Coolify  →  Traefik (auto HTTPS, Let's Encrypt)                     │
│     ├── innings.codewithrizi.online   →  Next.js container (Docker)  │
│     ├── sb.codewithrizi.online        →  Supabase (Envoy gateway)    │
│     │        ├─ Postgres  ├─ Realtime  ├─ Storage  └─ Studio         │
│     └── coolify.codewithrizi.online   →  Coolify dashboard           │
│  Host cron: notify jobs + nightly backup                             │
└──────────────────────────────────────────────────────────────────────┘
```

**Kyun app ka kaam itna asaan hai:** Android app apne andar screens nahi rakhti.
`capacitor.config.ts` ka `CAP_SERVER_URL` jo URL kehta hai, app wahi website
kholti hai. To naye `.aab` mein sirf ye ek URL badalna hai — baaki sab server
par hai.

---

## 1. Phase 0 — Shuru karne se pehle (ye skip mat karna)

### 1.1 ⚠️ Oracle account ko Pay As You Go par upgrade karo

Ye sab se zaroori step hai. Oracle **idle Always Free instances ko reclaim kar
leta hai** — agar 7 din tak CPU ka 95th percentile 20% se neeche rahe (aur
network/memory bhi), to instance band ya delete ho sakta hai. Innings jaisi app
normally low-CPU hoti hai, to ye trigger ho sakta hai.

Hal: **Billing → Upgrade to Pay As You Go.**

- Always Free resources phir bhi **free hi rehte hain** — card sirf file par rehta hai.
- Idle reclamation PAYG accounts par lagu nahi hoti.
- Commercial app ke liye ye non-negotiable hai. Ek din app down = users gaye.

Spending limit bhi laga do (Billing → Budgets) taake ghalti se charge na ho.

### 1.2 Reality check — free tier ki limits

- **Koi SLA nahi.** VPS gaya to koi refund/guarantee nahi. Isi liye backup
  (Phase 8) aur off-box copy zaroori hai.
- **Koi DDoS protection nahi.** Aage chal kar Cloudflare (free plan) proxy mein
  daal dena behtar rahega.
- Boot volume sirf 50 GB hai — Docker images jaldi bhar deti hain. Phase 8 mein
  prune cron hai.

### 1.3 Jo cheezein haath mein honi chahiyein

| Cheez | Kahan se |
|---|---|
| Oracle VPS ka public IP | OCI Console → Instances |
| SSH key | Instance banate waqt download ki thi |
| Domain control | `codewithrizi.online` ka DNS panel |
| Vercel ke saare env vars | Vercel → Project → Settings → Environment Variables |
| Supabase Cloud DB password | Supabase → Project Settings → Database |
| Supabase Cloud `service_role` key | Supabase → Project Settings → API |
| Google OAuth client | Google Cloud Console → Credentials |
| Play Console access | Signed `.aab` upload karne ke liye |

> 📋 **Abhi karo:** Vercel ke saare env vars ek text file mein copy kar lo.
> Khaas taur par `AUTH_SECRET` — isko **bilkul same** rakhna hai, warna har
> user logout ho jayega (Auth.js JWT sessions isi se sign hote hain).

---

## 2. Phase 1 — VPS tayar karo

### 2.1 Ports kholo (do jagah — ye classic galti hai)

Oracle par **do** firewalls hote hain. Sirf ek kholne se kuch kaam nahi karta.

**(a) VCN Security List** — OCI Console → Networking → Virtual Cloud Networks →
apni VCN → Security Lists → Default → **Add Ingress Rules**:

| Source CIDR | Protocol | Destination Port |
|---|---|---|
| 0.0.0.0/0 | TCP | 80 |
| 0.0.0.0/0 | TCP | 443 |

**(b) Instance ka apna iptables** — Oracle ki Ubuntu images strict rules ke saath
aati hain:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80  -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

> Agar website `ERR_CONNECTION_TIMED_OUT` de rahi ho, 99% masla yahi hota hai.

### 2.2 System update + Docker

```bash
sudo apt update && sudo apt upgrade -y
sudo timedatectl set-timezone Asia/Karachi

# Docker (official script, ARM64 support built-in)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
newgrp docker          # ya logout/login

docker --version && docker compose version
```

### 2.3 Postgres 17 client (migration ke liye zaroori)

```bash
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
sudo apt install -y postgresql-client-17
pg_dump --version      # 17.x aana chahiye
```

> `pg_dump` ka version Supabase ke Postgres se purana hua to dump fail hoga.

---

## 3. Phase 2 — DNS set karo

Apne domain panel mein 3 A records banao (`<VPS_IP>` apna public IP):

| Type | Name | Value | Proxy |
|---|---|---|---|
| A | `innings` | `<VPS_IP>` | DNS only (abhi) |
| A | `sb` | `<VPS_IP>` | DNS only |
| A | `coolify` | `<VPS_IP>` | DNS only |

```bash
# Propagate hone ka intezar karo — teenon IP dikhane chahiyein
dig +short innings.codewithrizi.online
dig +short sb.codewithrizi.online
dig +short coolify.codewithrizi.online
```

> Cloudflare use kar rahe ho to **abhi orange cloud OFF rakho**. Let's Encrypt
> certificate ban jaye, phir ON kar dena (Full (strict) mode).

---

## 4. Phase 3 — Coolify install karo

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash
```

1. Browser mein `http://<VPS_IP>:8000` kholo
2. Pehla account banao (ye admin hai — strong password)
3. **Settings → Instance Domain** mein `https://coolify.codewithrizi.online` daalo
4. Ab sirf HTTPS wale domain se login karna; port 8000 band kar sakte ho

### GitHub connect karo (ye "sab auto" ka asal hissa hai)

Coolify → **Sources → + Add → GitHub App** → install on `codewithrizi/innings-cricket-scoring-app`.

Is ke baad har `main` par push automatically build + deploy karega.

---

## 5. Phase 4 — Self-hosted Supabase chalao

```bash
cd ~
# Hamesha latest self-hosted tag use karo — list yahan hai:
# https://github.com/supabase/supabase/tags  (self-hosted/v0.8.x)
git clone --depth 1 --branch self-hosted/v0.8.3 https://github.com/supabase/supabase
mkdir -p ~/supabase-project
cp -r supabase/docker/* ~/supabase-project/
cp supabase/docker/.env.example ~/supabase-project/.env
cd ~/supabase-project
```

### 5.1 Secrets generate karo

Supabase ki documentation saaf kehti hai ke `.env.example` ke default passwords
aur keys ke saath **kabhi production start mat karo**.

```bash
# Ye 4 values generate kar ke sambhal lo
openssl rand -hex 24      # POSTGRES_PASSWORD
openssl rand -base64 48   # JWT_SECRET  (kam se kam 32 chars)
openssl rand -hex 24      # DASHBOARD_PASSWORD
openssl rand -hex 16      # SECRET_KEY_BASE / VAULT_ENC_KEY agar maange
```

`nano .env` kar ke set karo:

```ini
POSTGRES_PASSWORD=<generated>
JWT_SECRET=<generated>
DASHBOARD_USERNAME=rizi
DASHBOARD_PASSWORD=<generated>

# Public URLs — yahi app istemal karegi
SITE_URL=https://innings.codewithrizi.online
API_EXTERNAL_URL=https://sb.codewithrizi.online
SUPABASE_PUBLIC_URL=https://sb.codewithrizi.online

# Innings Supabase Auth use nahi karti (Auth.js v5 hai), to signup band rakho
DISABLE_SIGNUP=true
```

`ANON_KEY` aur `SERVICE_ROLE_KEY` apne `JWT_SECRET` se generate karo —
Supabase ke self-hosting docs mein generator diya hua hai. Dono ko sambhal lo,
Phase 6 mein chahiyein.

### 5.2 Start karo

```bash
docker compose pull      # ARM64 images khud utha lega
docker compose up -d
docker compose ps        # sab "healthy" hone chahiyein
```

> **ARM note:** nayi self-hosted releases mein gateway **Envoy** hai, purana
> **Kong** nahi — aur Kong hi wo container tha jiski ARM64 images reliable nahi
> thin. Isi liye naya tag use karna zaroori hai. `supabase/postgres` ki arm64
> images bhi publish hoti hain, to poora stack Ampere par theek chalta hai.
> Agar koi container `exec format error` de, uske tag ke saath `_arm64` dekho.

### 5.3 Supabase ko domain do

Coolify mein ek **"Other → Existing Docker Compose"** ya simple **proxy entry**
bana kar `sb.codewithrizi.online` → `localhost:8000` (Supabase ka Envoy port)
par point karo. Coolify khud Let's Encrypt certificate le lega.

Test:

```bash
curl -I https://sb.codewithrizi.online/rest/v1/
# 401 ya 200 aana chahiye — 502/404 ka matlab routing galat hai
```

---

## 6. Phase 5 — Data migration (yahan ehtiyat chahiye)

> 🛑 Ye phase **maintenance window** mein karo — raat ko, jab koi match live na
> ho. Beech mein koi naya match score hua to woh data purane DB mein reh jayega.

### 6.1 Supabase Cloud se dump lo

Supabase → Project Settings → Database → Connection string → **Session mode (5432)**.

```bash
export CLOUD_URL="postgresql://postgres.gektmwpnforejlcgqwav:<PASSWORD>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"

pg_dump "$CLOUD_URL" \
  --schema=public \
  --no-owner --no-privileges \
  --format=custom \
  --file=innings-$(date -u +%Y%m%d-%H%M).dump

ls -lh innings-*.dump          # 0 bytes hua to kuch ghalat hai, aage mat barho
```

### 6.2 Self-hosted Postgres mein restore karo

```bash
export NEW_URL="postgresql://postgres:<POSTGRES_PASSWORD>@localhost:5432/postgres"

pg_restore --no-owner --no-privileges --clean --if-exists \
  -d "$NEW_URL" innings-*.dump

# Verify — numbers Supabase dashboard se match hone chahiyein
psql "$NEW_URL" -c 'SELECT COUNT(*) AS users FROM "User";'
psql "$NEW_URL" -c 'SELECT COUNT(*) AS matches FROM "Match";'
psql "$NEW_URL" -c 'SELECT COUNT(*) AS teams FROM "Team";'
```

### 6.3 ⚠️ Storage files copy karo (ye wo cheez hai jo chup ke se toot-ti hai)

`lib/storage.ts` images ko **absolute URL** ke tor par DB mein save karta hai:

```
https://gektmwpnforejlcgqwav.supabase.co/storage/v1/object/public/media/teams/abc.jpg
```

Agar sirf database migrate kiya aur files nahi, to jis din Supabase Cloud project
pause/delete hua — **har team logo, har player photo, har poster gayab.**

```bash
cd ~/innings-repo     # repo yahan clone kar lo (git clone …)

SRC_URL=https://gektmwpnforejlcgqwav.supabase.co \
SRC_KEY=<cloud service_role key> \
DST_URL=https://sb.codewithrizi.online \
DST_KEY=<self-hosted SERVICE_ROLE_KEY> \
node deploy/migrate-storage.mjs
```

Script re-run safe hai. **Jab tak "All objects copied" na aaye, agla step mat karo.**

### 6.4 DB mein URLs badlo

```bash
# Pehle safety dump
pg_dump "$NEW_URL" -Fc -f before-rewrite.dump

psql "$NEW_URL" -v ON_ERROR_STOP=1 -f deploy/rewrite-storage-urls.sql
```

Ye script `public` schema ke har text column ko scan karti hai, to koi column
chhootay ga nahi. Output mein har table ka count dikhega.

Verify:

```bash
psql "$NEW_URL" -c "SELECT \"logoUrl\" FROM \"Team\" WHERE \"logoUrl\" IS NOT NULL LIMIT 3;"
# sab sb.codewithrizi.online dikhne chahiyein
```

---

## 7. Phase 6 — App deploy karo (Coolify)

Coolify → **+ New → Application → Public/GitHub Repository**

| Setting | Value |
|---|---|
| Repository | `codewithrizi/innings-cricket-scoring-app` |
| Branch | `main` |
| Build Pack | **Dockerfile** |
| Dockerfile location | `/Dockerfile` |
| Port | `3000` |
| Domain | `https://innings.codewithrizi.online` |
| Health check path | `/api/health` |

### 7.1 Environment variables

`deploy/.env.example` se saari values copy kar ke Coolify mein daalo.

> ⚠️ **Sab se bari technical trap:** har `NEXT_PUBLIC_*` variable par
> **"Build Variable" / "Available at buildtime"** tick karna **farz** hai.
> Ye values browser bundle ke andar compile hoti hain. Sirf runtime par set
> kiya to browser mein `undefined` aayega aur **live streaming aur ads chup-chaap
> band ho jayenge** — koi error nahi aayega, bas kaam nahi karega.

Yaad rakhne wali values:

| Variable | Kya rakhna hai |
|---|---|
| `AUTH_SECRET` | **Vercel wala bilkul same** — warna sab logout |
| `AUTH_GOOGLE_ID` / `SECRET` | Vercel wale same |
| `FIREBASE_SERVICE_ACCOUNT` | Vercel wala same (FCM ko domain se farq nahi parta) |
| `CRON_SECRET` | Vercel wala same |
| `SUPER_ADMIN_USER_ID` | Vercel wala same |
| `NEXT_PUBLIC_SERVER_URL` | `https://innings.codewithrizi.online` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://sb.codewithrizi.online` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **naya** self-hosted ANON_KEY |
| `MOVED_TO_URL` | **set mat karo** (ye sirf purane Vercel ke liye hai) |

### 7.2 Deploy aur check

```bash
curl https://innings.codewithrizi.online/api/health?db=1
# {"ok":true,"db":true}
```

### 7.3 Prisma schema sync (agar zaroorat ho)

```bash
docker exec -it <app-container> npx prisma migrate deploy
```

---

## 8. Phase 7 — Google, Firebase aur AdMob

### 8.1 Google OAuth — ye na kiya to login toot jayega

Google Cloud Console → APIs & Services → Credentials → apna OAuth 2.0 Client:

**Authorized JavaScript origins** mein add karo:
```
https://innings.codewithrizi.online
```

**Authorized redirect URIs** mein add karo:
```
https://innings.codewithrizi.online/api/auth/callback/google
```

> Purani Vercel wali entries **abhi delete mat karo** — cutover mukammal hone
> tak dono chalni chahiyein.

### 8.2 Firebase / FCM

Kuch nahi badalna. Push notifications native FCM se jati hain (package name
`com.codewithrizi.innings`), domain se koi taalluq nahi. Bas
`FIREBASE_SERVICE_ACCOUNT` same copy kar do.

### 8.3 AdMob — asli kamai ke liye

1. **Test IDs hata do.** `deploy/.env.example` mein abhi Google ke test IDs hain:
   - `NEXT_PUBLIC_ADMOB_TESTING="false"`
   - Teenon unit IDs AdMob console se asli wale daalo
   - `NEXT_PUBLIC_ADS_ENABLED="true"`

2. **app-ads.txt** — repo mein `public/app-ads.txt` pehle se maujood hai aur
   sahi hai:
   ```
   google.com, pub-3849983574472084, DIRECT, f08c47fec0942fa0
   ```
   Deploy ke baad check karo: `https://innings.codewithrizi.online/app-ads.txt`

3. **Play Console → Store listing → Website** field ko **`https://innings.codewithrizi.online`**
   par set karo. AdMob isi URL par `app-ads.txt` dhoondta hai — agar match na
   hua to crawler fail hoga aur revenue gir jayega.

4. AdMob → Apps → Innings → **app-ads.txt** tab mein verify status check karo
   (24–48 ghante lagte hain).

---

## 9. Phase 8 — Cron jobs aur backups

### 9.1 Notify jobs (Vercel crons ki jagah)

```bash
sudo install -m 755 deploy/cron-notify.sh /usr/local/bin/innings-cron
sudo tee /etc/innings-cron.env >/dev/null <<'EOF'
APP_URL=https://innings.codewithrizi.online
CRON_SECRET=<same as app>
EOF
sudo chmod 600 /etc/innings-cron.env

( sudo crontab -l 2>/dev/null
  echo '0 9  * * * /usr/local/bin/innings-cron morning >> /var/log/innings-cron.log 2>&1'
  echo '0 18 * * * /usr/local/bin/innings-cron evening >> /var/log/innings-cron.log 2>&1'
) | sudo crontab -

# Abhi test karo
sudo /usr/local/bin/innings-cron morning
```

### 9.2 Backups (ye mat chhorna)

```bash
sudo install -m 755 deploy/backup.sh /usr/local/bin/innings-backup
sudo tee /etc/innings-backup.env >/dev/null <<'EOF'
PG_CONTAINER=supabase-db
PGPASSWORD=<POSTGRES_PASSWORD>
STORAGE_VOLUME=/home/ubuntu/supabase-project/volumes/storage
BACKUP_DIR=/var/backups/innings
KEEP_DAYS=14
EOF
sudo chmod 600 /etc/innings-backup.env

( sudo crontab -l 2>/dev/null
  echo '17 2 * * * /usr/local/bin/innings-backup >> /var/log/innings-backup.log 2>&1'
  echo '30 3 * * 0 docker system prune -af --filter "until=168h" >> /var/log/docker-prune.log 2>&1'
) | sudo crontab -

sudo /usr/local/bin/innings-backup     # abhi chala kar dekho
```

**Off-box copy zaroori hai.** VPS gaya to usi ke saath backup bhi gaya. Oracle
Object Storage (Always Free mein 20 GB) ya koi bhi remote — `/etc/innings-backup.env`
mein `OFFSITE_CMD` set kar do.

> Ek baar restore karke **zaroor** dekho. Jo backup kabhi restore nahi kiya, wo
> backup nahi — sirf umeed hai.

---

## 10. Phase 9 — Testing checklist (naya .aab banane se pehle)

Browser mein `https://innings.codewithrizi.online` kholo (desktop par
`/get-app` par redirect hoga — ye normal hai, `/login` se andar jao):

- [ ] HTTPS padlock + valid certificate
- [ ] Phone+password login chalta hai
- [ ] Google login chalta hai (redirect URI test)
- [ ] Purane users/teams/matches sab nazar aate hain
- [ ] **Team logos aur player photos load ho rahe hain** (storage migration)
- [ ] Naya match bana kar score karo — save ho raha hai
- [ ] Do browser tabs: ek mein scoring, doosre mein spectator — **live update aa raha hai** (Realtime)
- [ ] Nayi image upload karo — `sb.codewithrizi.online` wala URL milna chahiye
- [ ] `/api/health?db=1` → `{"ok":true,"db":true}`
- [ ] `/app-ads.txt` khul raha hai
- [ ] `sudo /usr/local/bin/innings-cron morning` → HTTP 200
- [ ] PDF/poster/scorecard generate ho rahe hain

Sab ✅ ho jaye, tab aage barho.

---

## 11. Phase 10 — Naya `.aab` banao aur Play par release karo

### 11.1 GitHub variable set karo

Repo → Settings → Secrets and variables → **Actions → Variables → New**:

```
CAP_SERVER_URL = https://innings.codewithrizi.online
```

> Workflow ka default bhi ab yahi hai, lekin variable set karna behtar hai —
> aage URL badalna ho to code touch nahi karna parega.

### 11.2 versionCode check karo

Workflow `versionCode` ko `run_number + VERSION_CODE_OFFSET` se banata hai.

1. Play Console → Innings → **Production → Release** mein abhi ka versionCode dekho
2. GitHub Actions mein next run number dekho
3. Agar run number us se chhota ya barabar hai, repo variable set karo:
   ```
   VERSION_CODE_OFFSET = <itna ke total live wale se zyada ho jaye>
   ```

> Play **kabhi** aisi `.aab` accept nahi karta jiska versionCode live wale se
> chhota ya barabar ho.

### 11.3 Build trigger karo

`RELEASE_VERSION` ab `1.0.7` hai. PR merge hote hi `publish-release.yml` chal
jayega, ya manually:

```bash
git tag v1.0.7 && git push origin v1.0.7
```

Workflow: tests → Next build → `cap sync` → signed APK **aur AAB** → GitHub Release.

### 11.4 `.aab` verify karo

GitHub → Releases → `Innings-v1.0.7.aab` download karo.

```bash
# Confirm karo ke naya URL andar hai
unzip -p Innings-v1.0.7.aab base/assets/capacitor.config.json | grep -o 'https://[^"]*'
# https://innings.codewithrizi.online aana chahiye
```

> Agar yahan abhi bhi `vercel.app` aaye — `CAP_SERVER_URL` set nahi hua. Upload
> mat karna, warna users purane server par hi atke rahenge.

### 11.5 Play Console

1. Production → **Create new release** → `.aab` upload
2. Release notes: "Naya tez server, behtar live scoring"
3. **Staged rollout 20%** se shuru karo — 24 ghante dekho (crash rate, ANR)
4. Theek chale to 50% → 100%

---

## 12. Phase 11 — Cutover: purane users ka masla

**Masla:** jin logon ke phone par v1.0.6 hai, unki app URL **APK ke andar baked**
hai — wo hamesha Vercel hi kholegi, chahe tum kuch bhi karo. Agar Vercel purane
Supabase se juda raha to **data do jagah bat jayega**.

**Hal (3 steps):**

### Step 1 — Rollout ke doran: Vercel ko naye DB par le aao

Jab tak rollout chal raha hai, Vercel project ko **wahi self-hosted database**
use karne do. Is tarah dono taraf ke users ek hi data dekhte hain, kuch nahi
toot-ta.

Vercel → Environment Variables mein update karo:
- `DATABASE_URL` / `DIRECT_URL` → VPS ka Postgres
- `NEXT_PUBLIC_SUPABASE_URL` → `https://sb.codewithrizi.online`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` → naya anon key
- Purane `POSTGRES_*` vars **delete** kar do (Supabase integration wale) —
  warna `lib/prisma.ts` `POSTGRES_PRISMA_URL` par fallback kar sakta hai

> Is ke liye VPS ka Postgres bahar se reachable karna parega. Port 5432 ko
> **sirf Vercel ke liye** nahi khol sakte (unke IPs fixed nahi), to simple
> tareeqa: Postgres ko TLS ke saath expose karo aur strong password rakho —
> aur ye arrangement **sirf 2–4 hafte** chalao.
>
> Agar ye risky lage to Step 1 skip karke seedha Step 2 par jao (thore users
> jo update nahi karenge, unko turant update screen dikhega).

### Step 2 — 100% rollout ke 2–4 hafte baad: Vercel ko retire karo

Vercel → Environment Variables mein **sirf ek** variable add karo:

```
MOVED_TO_URL = https://innings.codewithrizi.online
```

Redeploy karo. Ab Vercel par har page `/moved` dikhayega — ek saaf screen jo
kehti hai "app update karein", aur `@capawesome/capacitor-app-update` plugin ke
zariye in-app update flow bhi trigger karti hai.

Ab Vercel par koi app nahi chal rahi — sirf ek static-sa update page. Commercial
use ka masla khatam.

### Step 3 — Purana Supabase Cloud project band karo

- Play Console mein dekho kitne users purane version par bache hain (Statistics → App version)
- 1% se neeche aa jaye, tab:
- Akhri bar `pg_dump` le kar mehfooz rakho
- Supabase Cloud project pause/delete karo
- Google OAuth se purani Vercel redirect URIs hata do

---

## 13. Rollback plan (agar kuch ghalat ho jaye)

| Kab | Kya karo |
|---|---|
| VPS par app toot gayi, abhi `.aab` release nahi kiya | Vercel abhi chal raha hai — DNS/traffic kuch nahi badla. Aaram se theek karo. |
| `.aab` release ho gaya aur VPS down hai | Play Console → rollout **halt** karo. Vercel ko temporarily `innings.codewithrizi.online` par point karne ke liye DNS badlo (Vercel project mein custom domain add karo). |
| Data corrupt ho gaya | `pg_restore -d "$NEW_URL" --clean --if-exists /var/backups/innings/db-<stamp>.dump` |
| Storage URL rewrite ghalat chala | `pg_restore -d "$NEW_URL" --clean --if-exists before-rewrite.dump` |

> Isi liye purana Supabase Cloud project **Step 3 tak delete nahi karna**.

---

## 14. Rozana ka kaam (deployment ke baad)

### Code update karna

```bash
git push origin main
```

Bas. `deploy-vps.yml` tests chalata hai, phir Coolify ko deploy ke liye kehta
hai, phir health check ka intezar karta hai. Test fail hua to deploy nahi hoga.

Secrets jo repo mein add karne hain: `COOLIFY_URL`, `COOLIFY_TOKEN`, `COOLIFY_APP_UUID`.

### Supabase update karna

```bash
cd ~/supabase-project
sudo /usr/local/bin/innings-backup      # pehle backup, hamesha
docker compose pull
docker compose up -d
```

### Monitoring

- Coolify dashboard: container status aur logs
- `docker stats` — RAM/CPU (24 GB mein kaafi guinjaish hai)
- `df -h` — boot volume 50 GB, 80% se upar jaye to prune karo
- Koi free uptime monitor (UptimeRobot) `https://innings.codewithrizi.online/api/health?db=1`
  par laga do — 5 minute interval

### Common masail

| Alamat | Wajah | Hal |
|---|---|---|
| Site timeout | Ports nahi khule | Phase 2.1 — **dono** firewalls |
| Live scoring update nahi ho rahi | `NEXT_PUBLIC_SUPABASE_*` build-time par set nahi tha | Coolify mein "Build Variable" tick karo, **rebuild** karo |
| Ads nahi aa rahe | `NEXT_PUBLIC_ADMOB_*` build-time par nahi the, ya testing=true | Same — tick + rebuild |
| Sab users logout ho gaye | `AUTH_SECRET` badal gaya | Vercel wala purana secret wapas daalo |
| Google login fail | Redirect URI missing | Phase 7.1 |
| Images 404 | Storage copy nahi hui ya URL rewrite galat | Phase 6.3 / 6.4, ya `before-rewrite.dump` restore |
| `exec format error` | koi image ARM64 nahi | Supabase tag update karo ya `_arm64` tag |
| Instance band ho gaya | Oracle idle reclaim | Phase 1.1 — PAYG upgrade |
| Deploy fail "no space left" | Boot volume bhar gaya | `docker system prune -af` |

---

## 15. Kharcha

| Cheez | Lagat |
|---|---|
| Oracle VPS (Always Free, PAYG account) | $0 |
| Domain `codewithrizi.online` | ~$10–15/saal |
| Cloudflare (optional) | $0 |
| Off-site backup (Oracle Object Storage 20 GB) | $0 |
| **Total** | **~$1/mahina** |

Vercel Pro ($20/mahina) + Supabase Pro ($25/mahina) ke muqable **~$45/mahina
bachat**, aur commercial use ki koi rukawat nahi.

---

## 16. Chhota sa order-of-operations

```
1. Oracle → Pay As You Go upgrade          ← sab se pehle
2. Ports kholo (VCN + iptables)
3. Docker + Coolify install
4. DNS: innings / sb / coolify
5. Supabase self-hosted chalao
6. Maintenance window:
     a. pg_dump (cloud) → pg_restore (VPS)
     b. node deploy/migrate-storage.mjs
     c. psql -f deploy/rewrite-storage-urls.sql
7. Coolify par app deploy (env vars — NEXT_PUBLIC_* ko build-time tick!)
8. Google OAuth redirect URI add
9. AdMob real IDs + Play listing website
10. Crons + backups
11. Phase 9 checklist — sab ✅
12. CAP_SERVER_URL variable → tag v1.0.7 → .aab → Play (20% rollout)
13. 100% rollout
14. 2–4 hafte baad: Vercel par MOVED_TO_URL
15. Purana Supabase Cloud band
```
