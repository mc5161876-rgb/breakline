import { finalists, finalePose, finaleSounds } from './finale.js'
import { playerName } from './player-names.js'
import { tag } from './team-view.js'

function survivalResult(players) {
  // A conversion is final before the respawn timer completes. Use the
  // same final role flags as the game, even on the deciding trade.
  const left = players.filter((p) => !p.infected).length
  return left ? left + ' of ' + players.length + ' survived' : 'Everyone turned'
}

export function matchCast(s, before, me) {
  const picks = finalists(s, before)
  if (!picks) return
  const member = (seat) => ({
    seat,
    name: playerName(s, seat),
    bot: !!s.challenge && seat === 1,
    kit: s.appearance?.[seat]?.wardrobe,
    squad: s.teamSize > 1 && !s.gun && s.mode !== 'infected' ? tag(seat) : null,
  })
  if (s.gun)
    return {
      winner: member(picks.winner),
      loser: member(picks.loser),
      label: me === s.winner ? 'You won' : 'Gun Game over',
      tally: 'Final knife kill',
      previous: 0,
    }
  const infection = s.mode === 'infected'
  const youWon = me % 2 === s.winner
  // Match the HUD and final report for players. A reel without a local
  // seat keeps the winning team's score first.
  const seated = Number.isInteger(me) && s.players[me] && s.online?.[me] !== false
  const first = seated ? me % 2 : s.winner
  const label = infection
    ? s.winner === 0
      ? 'Survivors win'
      : 'Infected win'
    : s.challenge
      ? youWon
        ? 'Bot defeated'
        : 'God Bot wins'
      : youWon
        ? 'Match won'
        : 'Match lost'
  const tally = s.challenge
    ? 'God Bot challenge'
    : infection
      ? seated
        ? survivalResult(s.players)
        : 'Infected'
      : s.scores[first] +
        '  –  ' +
        s.scores[1 - first] +
        '   /   ' +
        s.round +
        (s.round === 1 ? ' round' : ' rounds')
  return { winner: member(picks.winner), loser: member(picks.loser), label, tally, previous: 0 }
}

export function finaleUI(scene, sound, skip) {
  const panel = document.createElement('section')
  panel.id = 'match-finale'
  panel.hidden = true
  panel.setAttribute('aria-label', 'Match results')
  panel.innerHTML = `
    <div class="match-summary"><strong></strong><span></span></div>
    <div class="match-star" aria-live="polite" aria-atomic="true"><span></span><strong></strong></div>
    <button type="button" aria-keyshortcuts="Escape Enter">Skip<span> ↠</span></button>`
  document.body.append(panel)
  panel.querySelector('button').onclick = skip
  const star = panel.querySelector('.match-star')
  const measure = document.createElement('canvas').getContext('2d')
  let current
  function hide() {
    if (panel.hidden) return
    panel.hidden = true
    delete document.body.dataset.finale
    current = null
    sound.stopPreview()
  }
  function draw(cast, elapsed, reduced) {
    const pose = finalePose(elapsed, reduced)
    if (!pose) return false
    scene.drawFinale(cast, pose)
    const who = pose.winning ? 'winner' : 'loser'
    if (current !== cast || panel.dataset.feature !== who) {
      panel.querySelector('.match-summary strong').textContent = cast.label
      panel.querySelector('.match-summary span').textContent = cast.tally
      const title = pose.winning ? 'Winner' : 'Runner-up'
      star.querySelector('span').textContent = cast[who].squad
        ? title + ' · ' + cast[who].squad
        : title
      const name = cast[who].name
      const subject = star.querySelector('strong')
      subject.textContent = name
      // Measure the uppercase alias including any seat suffix. Keep the
      // winner's plate beside their boots even for sixteen wide letters.
      measure.font = 'italic 800 100px Barlow,sans-serif'
      subject.style.setProperty(
        '--letters',
        Math.max(1, measure.measureText(name.toUpperCase()).width / 100 + 0.18),
      )
      panel.hidden = false
      panel.dataset.feature = who
      document.body.dataset.finale = who
      current = cast
    }
    const arrived = reduced ? 1 : Math.min(1, pose.t * 5.4)
    star.style.setProperty('--entry', 1 - (1 - arrived) ** 3)
    const amount = reduced ? 0 : Math.max(0, 1 - pose.t / 0.147)
    panel.style.setProperty('--cut', amount * 0.33)
    finaleSounds(sound.play, cast.previous, elapsed)
    cast.previous = elapsed
    return true
  }
  return { draw, hide }
}
