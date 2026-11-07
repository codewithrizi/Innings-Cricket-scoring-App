/** Notification wording: energetic, a mix of Roman Urdu and English, picked at random. */
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

export function matchStarted(v: { a: string; b: string; event: string }) {
  const t = pick([
    { title: "🔥 Match shuru! {a} vs {b}", body: "Pehli ball ho gayi. Live score dekho aur team ko support karo!" },
    { title: "🏏 It's game time: {a} vs {b}", body: "{event} match is LIVE. Every ball, right now on Innings." },
    { title: "⚡ {a} vs {b} LIVE", body: "Toss ho gaya, game on! Abhi khol ke dekho." },
    { title: "🎯 Showtime! {a} vs {b}", body: "Your team is on the field. Follow it ball by ball." },
  ]);
  return { title: fill(t.title, v), body: fill(t.body, v) };
}

export function matchResult(v: { result: string; event: string }) {
  const t = pick([
    { title: "🏆 Result: {result}", body: "{event} · Poora scorecard aur highlights dekho." },
    { title: "Match khatam! 🏁", body: "{result}. Scorecard check karo." },
    { title: "🏏 Full time", body: "{result} — see who starred in the scorecard." },
  ]);
  return { title: fill(t.title, v), body: fill(t.body, v) };
}

export function matchToday(v: { a: string; b: string; time: string; venue: string }) {
  const t = pick([
    { title: "📅 Aaj match hai! {a} vs {b}", body: "{time}{venue}. Kit ready rakho, time pe pohanchna 💪" },
    { title: "⏰ Match day: {a} vs {b}", body: "Starts {time}{venue}. Be there early and warm up!" },
    { title: "🔥 Big day! {a} vs {b}", body: "Aaj {time} baje{venue}. Team ka josh high rakho!" },
  ]);
  return { title: fill(t.title, v), body: fill(t.body, v) };
}

/** Day of week in Pakistan: 0 = Sunday … 6 = Saturday */
export function funReminder(day: number): { title: string; body: string } | null {
  const sat = [
    { title: "Saturday night = cricket night 🏏", body: "Kal Sunday hai! Aaj raat match ho jaye? Team bulao aur Innings pe score karo." },
    { title: "Let's play tonight! 🌙", body: "Tomorrow is Sunday. Grab the tape ball, call the boys, and score it live." },
    { title: "Weekend shuru 🎉", body: "Aaj raat gully match? Teams banao, toss karo, Innings on karo!" },
  ];
  const sun = [
    { title: "Sunday practice time 💪", body: "Nets lagao ya gully mein practice karlo. Har run count hota hai!" },
    { title: "It's Sunday — go play! 🏏", body: "Best day for a match. Score it ball by ball and share the scorecard." },
    { title: "Sunday hai, bat uthao! 🔥", body: "Doston ke saath match lagao. Live score sab dekh sakte hain." },
  ];
  const fri = [
    { title: "Weekend aa gaya! 🏏", body: "Kal ka match plan karo. Team bana lo Innings pe, sab tayyar." },
    { title: "Friday plans? Cricket. ✅", body: "Set up tomorrow's match now and send the team the link." },
  ];
  const mid = [
    { title: "Form check 📈", body: "Apne stats dekho: runs, wickets, strike rate. Agla match aur behtar!" },
    { title: "Tip: go live on YouTube 🎥", body: "Your match with a pro scoreboard. Try the live stream overlay." },
    { title: "Squad poster bana lo 🖼️", body: "Team page pe ek tap: pyara sa squad poster, WhatsApp pe share." },
  ];
  if (day === 6) return pick(sat);
  if (day === 0) return pick(sun);
  if (day === 5) return pick(fri);
  if (day === 3) return pick(mid);
  return null;
}

export function addedToSquad(v: { team: string; event: string }) {
  const t = pick([
    { title: "Welcome to {team}! 🙌", body: "You're in the squad for {event}. Let's go!" },
    { title: "{team} mein aap ka naam aa gaya! 🏏", body: "{event} ki squad mein shamil. Tayyari shuru karo!" },
  ]);
  return { title: fill(t.title, v), body: fill(t.body, v) };
}

/** Evening before a match, to one team's squad. `day` = today (0 Sun … 6 Sat, Pakistan time). */
export function matchTomorrow(v: { team: string; opponent: string; time: string; day: number }) {
  const sat = [
    { title: "Saturday practice karlo! 💪", body: "Kal {opponent} se match hai, aur jeetna hai! Aaj raat nets lagao, {team} ready ho jao 🔥" },
    { title: "Saturday night grind 🏏", body: "Tomorrow {time} vs {opponent}. Practice tonight, win tomorrow. Let's go {team}!" },
  ];
  const any = [
    { title: "🔥 Kal {opponent} se takkar!", body: "Aaj raat practice karlo, kal ka match jeetna hai! {time} pe milte hain." },
    { title: "Match tomorrow vs {opponent} ⚡", body: "Sharpen up tonight. {time} tomorrow, {team} — bring the fire!" },
    { title: "Tayyari poori? 🏏", body: "Kal {time} {opponent} ke against. Thodi practice, poora josh, jeet pakki! 💪" },
    { title: "One sleep to match day 😤", body: "{team} vs {opponent} tomorrow at {time}. Rest well, play big!" },
  ];
  const t = pick(v.day === 6 ? [...sat, ...sat, ...any] : any);
  return { title: fill(t.title, v), body: fill(t.body, v) };
}

/** Sunday evening: this player's week on Innings. */
export function weeklySummary(v: { matches: number; runs: number; wickets: number; catches: number; best: string | null }) {
  const bits: string[] = [];
  if (v.runs) bits.push(`${v.runs} runs`);
  if (v.wickets) bits.push(`${v.wickets} wicket${v.wickets === 1 ? "" : "s"}`);
  if (v.catches) bits.push(`${v.catches} catch${v.catches === 1 ? "" : "es"}`);
  const what = bits.length ? bits.join(", ") : `${v.matches} match${v.matches === 1 ? "" : "es"} khele`;
  const fire = v.runs >= 100 || v.wickets >= 5 ? " 🔥🔥" : " 🔥";
  const pool = [
    { title: "📊 Aap ka hafta", body: `Is hafte aap ne ${what}${fire}${v.best ? ` Best: ${v.best}.` : ""} Agle hafte aur zabardast!` },
    { title: "📊 Your week on Innings", body: `This week: ${what} in ${v.matches} match${v.matches === 1 ? "" : "es"}${fire}${v.best ? ` Best: ${v.best}.` : ""}` },
    { title: "🏏 Weekly report", body: `${v.matches} match, ${what}${fire} Practice jaari rakho, next week aur behtar!` },
  ];
  return pool[(v.runs + v.wickets + v.matches) % pool.length];
}
