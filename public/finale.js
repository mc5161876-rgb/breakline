// Presentation is purely local. The scoreboard and the room can advance
// even if another seat skips, reconnects or takes longer to render.
export const reveal = 0.54
export const winnerSeconds = 2.2
export const clownSeconds = 2.25
export const finaleSeconds = reveal + winnerSeconds + clownSeconds
export const squeezes = [0.68, 1.08]

// Use the decisive pair in a team game. During a timeout, favour a player
// who survived. Never show a drill, an unfinished round or a draw here.
export function finalists(s, before) {
  if (s?.gun && s.phase === 'match' && s.winner >= 0 && s.finalVictim >= 0)
    return { winner: s.winner, loser: s.finalVictim }
  if (!s || s.phase !== 'match' || s.hunt || s.practice || ![0, 1].includes(s.winner)) return
  const ids = s.players.map((_, i) => i)
  const infected = s.mode === 'infected'
  const winners = ids.filter((i) =>
    infected ? Number(!!s.players[i].infected) === s.winner : i % 2 === s.winner,
  )
  const wasTurned = (i) =>
    infected && s.winner === 1 && before?.players?.[i]?.infected === false && s.players[i].infected
  const losers = ids.filter((i) => !winners.includes(i) || wasTurned(i))
  if (!winners.length || !losers.length) return
  const decisive = (i) =>
    wasTurned(i) ||
    (before?.players?.[i]?.hp > 0 &&
      !s.players[i].hp &&
      winners.includes(s.players[i].fatal?.owner))
  // Two eliminations can share a packet. Honour the server's final tick
  // just as the replay does, with the original fallback for older reports.
  const last =
    losers.includes(s.finalVictim) && decisive(s.finalVictim)
      ? s.finalVictim
      : losers.find(decisive)
  const best = (list) =>
    list.reduce((a, b) => {
      const score = (i) => (s.players[i].points || 0) * 1000 + s.players[i].hp
      return score(a) < score(b) ? b : a
    })
  const loser = last ?? best(losers)
  const scorer = s.mode === 'flag' ? s.flag?.carrier : s.players[loser]?.fatal?.owner
  const eligible = winners.filter((i) => i !== loser && !wasTurned(i))
  if (!eligible.length) return
  const winner = eligible.includes(scorer) ? scorer : best(eligible)
  return { winner, loser }
}

export function finalePose(time, reduced = false) {
  const elapsed = time - reveal
  if (elapsed < 0 || time >= finaleSeconds) return
  const winning = elapsed < winnerSeconds
  return {
    winning,
    reduced,
    t: reduced ? (winning ? 1.48 : 1.64) : winning ? elapsed : elapsed - winnerSeconds,
  }
}

// Test the interval, not an individual rendered frame. Long stalls and
// background tabs should never play a stack of old cues on return.
export function finaleSounds(play, previous, now) {
  const cue = (at, key) => {
    if (at > previous && at <= now && now - at < 0.15) play(key, { preview: true })
  }
  cue(reveal + 0.032, 'cheer')
  const cut = reveal + winnerSeconds
  cue(cut + 0.024, 'confetti')
  cue(cut + squeezes[0], 'noseHigh')
  cue(cut + squeezes[1], 'noseLow')
}
