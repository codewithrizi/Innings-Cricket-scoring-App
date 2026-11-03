# Innings — Google Play listing

Copy each field into Play Console → Grow → Store presence → Main store listing.

## App details

| Field | Value |
| --- | --- |
| App name (max 30) | `Innings: Cricket Scoring` |
| Package name | `com.codewithrizi.innings` |
| Category | Sports |
| Tags | Cricket, Sports scores, Sports management |
| Default language | English (United States) – en-US |
| Contact email | *your support email* |
| Website | https://innings-cricket-scoring-app.vercel.app |
| Privacy policy | https://innings-cricket-scoring-app.vercel.app/privacy |
| Account deletion URL | https://innings-cricket-scoring-app.vercel.app/delete-account |

## Short description (max 80)

```
Score cricket ball by ball, run tournaments and follow live matches with stats.
```

## Full description (max 4000)

```
Innings is a free cricket scoring app for street, club and tournament cricket. Score every ball in seconds and let everyone follow the match live, ball by ball, inside the app.

SCORE EVERY BALL
• Big, easy keypad: 0 to 6, overthrows of 5 and 7, wide, no ball, bye, leg bye and wicket
• One-tap undo that restores the exact previous state
• Automatic strike rotation, over changes, free hits and bowler quotas
• Voice callouts for every ball with a mute button
• Animations for fours, sixes, wickets, wides and no balls
• Automatic commentary with over summaries, in English or Urdu
• Sunlight mode for bright outdoor grounds

SCORE ON ANY PHONE
• At the innings break the other team can score the 2nd innings on their own phone
• Captains can give scoring access to one player or the whole team
• Tournament organisers can correct or reset any match

ANY BALL, ANY FORMAT
• Tennis ball, hard ball and tape ball with international rules
• Puff ball gully mode: one batter at a time, a touch off the bat is 1 run, four allowed, six is out, one-hand wall catch and body hit are out
• T10, T20, ODI or any number of overs
• Tied match? Play a Super Over (again if it ties) or end it as a tie

LIVE MATCHES
• Every live match in one place, grouped by tournament
• Current and required run rate, target and who-will-win prediction
• Full scorecards, fall of wickets and ball-by-ball commentary
• Graphs: runs per over, worm chart and the last over

TOURNAMENTS
• Single pool or multiple pools, teams placed automatically or by hand
• Points table with ICC net run rate: win 2 points, tie or no result 1 each
• Playoffs your way: semi-finals and final, IPL style Qualifier 1, Eliminator and Qualifier 2, or set every match by hand
• The next round fills itself from the table, winners move on automatically

TEAMS, CLUBS AND PLAYER STATS
• Join a team with an invite link sent on WhatsApp
• Pick a username at sign-up: it is your Player ID
• Player profiles with batting hand, bowling style and role
• Career stats saved after every match: runs, strike rate, wickets, economy, best bowling and more
• Clubs with their own teams, tournaments, top run scorer and top wicket taker

Choose your app colours in Settings. Works offline while you score and syncs when you are back online. Sign in with your phone number and a password (no SMS codes) or with Google.
```

## Graphics (files in this folder)

| Asset | File | Size |
| --- | --- | --- |
| App icon | `play-store-icon-512.png` | 512 × 512 |
| Feature graphic | `feature-graphic-1024x500.png` | 1024 × 500 |
| Phone screenshots | `screenshot-1.png` … `screenshot-8.png` | 1080 × 1920 |

## App content (Policy → App content)

**Privacy policy:** the URL above.

**Ads:** Yes, the app contains ads (Google AdMob).

**App access:** Most features work without signing in. If Google asks for test credentials, create an account in the app (phone number + password) and give those details, or choose "All functionality is available without special access" if you prefer to leave tournament creation untested.

**Target audience:** 18 and over (avoids Designed for Families requirements). Not appealing to children.

**Content rating questionnaire:** Category "Utility, Productivity, Communication, or Other". Answer No to violence, sexual content, profanity, drugs and gambling. Answer **Yes** to "users can interact / share content" (users upload team names, logos and photos that others can see). Expected rating: Everyone / PEGI 3 with "Users interact".

**News app:** No. **Government app:** No. **Financial features:** None. **Health:** No.

**Data safety:**

| Data type | Collected | Shared | Purpose | Optional? |
| --- | --- | --- | --- | --- |
| Name | Yes | No | Account management, app functionality | Required to sign in |
| Email address (Google sign-in) | Yes | No | Account management | Optional |
| Phone number | Yes | No | Account management (used as username) | Optional |
| Photos | Yes | No | App functionality (profile, team logos) | Optional |
| Other user-generated content (teams, scores) | Yes | No | App functionality | Optional |
| Device or other IDs (advertising ID) | Yes | Yes (Google AdMob) | Advertising | Required by ads |
| App interactions (for ads) | Yes | Yes (Google AdMob) | Advertising, analytics | Required by ads |

- Data is encrypted in transit: **Yes**
- Users can request data deletion: **Yes** (in app: Account → Delete account, and the deletion URL)

## Release notes (v1.0.0)

```
First release of Innings: ball-by-ball scoring, live matches, tournaments with pools, ICC net run rate and playoffs, scoring on more than one phone, player profiles with career stats, graphs, Super Overs and puff ball gully mode.
```

## Before you submit

1. Replace the AdMob **test** IDs with your own (AdMob → Apps → Add app):
   - App ID → GitHub repository variable or `scripts/patch-android.py` (`ADMOB_APP_ID`), then rebuild
   - Banner and interstitial unit IDs → Vercel env `NEXT_PUBLIC_ADMOB_BANNER_ID`, `NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID`, and `NEXT_PUBLIC_ADMOB_TESTING=false`
   - Set the interstitial unit to **display (image/text) only**, no video
2. Set `NEXT_PUBLIC_SUPPORT_EMAIL` in Vercel so the privacy policy shows your contact email.
3. New personal developer accounts must run a **closed test with at least 12 testers for 14 days** before production access. Upload the AAB to Testing → Closed testing first.
