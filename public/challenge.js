import { maps } from './maps.js'
import { gearName } from './gear-names.js'

const duration = (ticks) => (ticks / 60).toFixed(2) + 's'
export function challengeSummary(s) {
  const c = s.challenge,
    won = s.winner === 0
  const [you, bot] = s.players
  const time = duration(c.ticks)
  const title = won ? 'Bot defeated' : !bot.hp ? 'Double KO' : you.hp ? 'Time’s up' : 'Bot wins'
  const line = won
    ? 'You beat God Bot in ' + time + ' with ' + you.hp + ' HP left.'
    : !bot.hp
      ? 'Both went down in ' + time + '. Survive to win.'
      : (you.hp ? '45 seconds elapsed.' : 'You lasted ' + time + '.') +
        ' God Bot had ' +
        bot.hp +
        ' HP left.'
  const record =
    c.wins + ' / ' + c.attempts + ' won' + (c.best ? '   ·   Best ' + duration(c.best) : '')
  return { title, line, record, time }
}

// A local souvenir, not a submission to a leaderboard. Draw only the game
// canvas and public match details. Never include the room or reconnection URL.
export function saveResult(s, world) {
  const c = document.createElement('canvas')
  c.width = 1440
  c.height = 810
  const g = c.getContext('2d')
  const scale = Math.max(1440 / world.width, 810 / world.height)
  g.drawImage(
    world,
    (1440 - world.width * scale) / 2,
    (810 - world.height * scale) / 2,
    world.width * scale,
    world.height * scale,
  )
  const dark = g.createLinearGradient(0, 0, 1320, 620)
  dark.addColorStop(0, '#07141cfa')
  dark.addColorStop(0.36, '#08151ee0')
  dark.addColorStop(1, '#0c1b2470')
  g.fillStyle = dark
  g.fillRect(0, 0, 1440, 810)
  const { title, line, record } = challengeSummary(s)
  g.fillStyle = '#d3fb52'
  g.save()
  g.translate(103, 65)
  g.transform(1, 0, -0.4, 1, 0, 0)
  for (let i = 0; i < 3; i++) g.fillRect(19 * i, 0, 12, 36)
  g.restore()
  g.font = 'italic 800 47px Barlow'
  g.fillText('BREAKLINE', 173, 101)
  g.font = '700 26px monospace'
  g.fillText('GOD BOT    /    ' + maps[s.map].name.toUpperCase(), 90, 292)
  g.fillStyle = '#fffdf3'
  g.font = 'italic 800 150px Barlow'
  g.fillText(title.toUpperCase(), 86, 441)
  g.font = '600 34px system-ui'
  g.fillText(line, 91, 514)
  g.font = '700 24px monospace'
  g.fillText(record.toUpperCase(), 92, 714)
  g.textAlign = 'right'
  g.fillText(gearName(s.challenge.style ?? 'Delta').toUpperCase(), 1349, 714)
  const a = document.createElement('a')
  a.download = 'Breakline-God-Bot-' + s.map + '.png'
  a.href = c.toDataURL('image/png')
  a.click()
}
