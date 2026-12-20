// Elimination stats share the lifetime of the match score. The room can
// restart an interrupted round. Keep its unconfirmed entries separate.
const emptyRow = () => ({ kills: 0, assists: 0, deaths: 0, headshots: 0, damage: 0 })
const assistMinimum = 20

export class MatchStats {
  constructor(count) {
    this.banked = Array.from({ length: count }, emptyRow)
    this.begin()
  }

  begin() {
    this.rows = this.banked
    this.contributors = this.rows.map(() => this.rows.map(() => 0))
  }

  hit(victim, attacker, lost, lethal, head) {
    // Count only health actually removed from the opposing side. Armor,
    // overkill and self-inflicted damage do not increase damage or assists.
    const enemy = Number.isInteger(attacker) && this.rows[attacker] && victim % 2 !== attacker % 2
    const dealt = this.contributors[victim]
    if (enemy) dealt[attacker] += lost
    if (!lethal) return
    // Copy on changes so cached snapshots of earlier frames stay valid.
    this.rows = this.rows.map((row) => ({ ...row }))
    this.rows[victim].deaths++
    if (!enemy) return
    this.rows[attacker].kills++
    if (head) this.rows[attacker].headshots++
    for (let seat = 0; seat < dealt.length; seat++)
      if (seat !== attacker && dealt[seat] >= assistMinimum) this.rows[seat].assists++
  }

  commit() {
    // A live damage readout lets a player probe for hits through smoke.
    // Publish everyone's cumulative damage together at the round boundary.
    this.rows = this.rows.map((row, seat) => ({
      ...row,
      damage: row.damage + this.contributors.reduce((total, dealt) => total + dealt[seat], 0),
    }))
    this.banked = this.rows
  }
}

// Capture scores have different columns and no contribution history
// across lives. Count only events both teams can already observe.
export class FlagStats {
  constructor(count) {
    this.banked = Array.from({ length: count }, () => ({
      captures: 0,
      grabs: 0,
      stops: 0,
      kills: 0,
      deaths: 0,
    }))
    this.begin()
  }
  begin() {
    this.rows = this.banked
  }
  award(i, key) {
    const row = this.rows[i]
    this.rows = this.rows.slice()
    this.rows[i] = { ...row, [key]: row[key] + 1 }
  }
  down(victim, attacker, carrier) {
    this.award(victim, 'deaths')
    if (!Number.isInteger(attacker) || !this.rows[attacker] || attacker % 2 === victim % 2) return
    this.award(attacker, 'kills')
    if (victim === carrier) this.award(attacker, 'stops')
  }
  commit() {
    this.banked = this.rows
  }
}
