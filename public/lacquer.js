// Wrap space is 1280 × 448. Reserve y≈160–240 for the visible receiver and
// rail. Secondary motifs wrap onto grips and suppressors, with no lettering
// that would read backwards when the weapon turns.
export const lacquer = new Map([
  ['Pitlane', pitlane],
  ['Orchid', orchid],
  ['Viper', viper],
])

function pitlane(c, { path, dot, rect, gradient }) {
  const graphite = '#101527',
    pearl = '#fff6d9',
    gold = '#ffc02c'
  const fire = gradient(['#bd1440', '#fa3711', '#ff7009', '#f93616', '#a30932'])
  rect(gradient([graphite, '#2c425d', graphite]), 0, 0, 1280, 448)
  // Woven carbon in the unpainted panels.
  const weave = new Path2D()
  for (let y = 0; y < 448; y += 13)
    for (let x = -12; x < 1280; x += 26) {
      weave.moveTo(x, y)
      weave.lineTo(x + 8, y + 8)
      weave.moveTo(x + 13, y + 8)
      weave.lineTo(x + 21, y)
    }
  path(weave, null, '#789bba20', 6)
  c.save()
  c.transform(1, 0, -0.68, 1, 152, 0)
  rect(pearl, -170, 0, 386, 448)
  rect(fire, 124, 0, 70, 448)
  rect(graphite, 114, 0, 5, 448)
  rect(gold, 201, 0, 9, 448)
  rect(pearl, 903, 0, 221, 448)
  rect(fire, 918, 0, 43, 448)
  rect(fire, 1151, 0, 320, 448)
  rect(gold, 1129, 0, 14, 448)
  for (const x of [255, 986]) {
    rect(graphite, x - 8, 0, 128, 448)
    for (let i = 0; i < 4; i++)
      for (let j = i % 2; j < 16; j += 2) rect(pearl, x + i * 28, j * 28, 28, 28)
    for (const dx of [-19, 126]) rect(pearl, x + dx, 0, 5, 448)
  }
  rect(fire, 458, 0, 343, 448)
  rect(gold, 427, 0, 19, 448)
  rect(pearl, 805, 0, 22, 448)
  rect(gold, 841, 0, 6, 448)
  // Safety wire panel edges and inset fasteners.
  for (const x of [95, 470, 790, 1172]) {
    rect('#3f1d3044', x - 1, 0, 3, 448)
    for (const y of [62, 163, 276, 387]) {
      dot(x, y, 8, graphite, pearl, 2)
      dot(x, y, 3, '#a4bad2')
    }
  }
  c.restore()
  path('M0 258H304L373 302H636L686 263H1280', null, graphite, 13)
  path('M0 258H304L373 302H636L686 263H1280', null, gold, 4)
  const rail = 'M-16 368L478 344L560 400L855 356H1296'
  path(rail, null, graphite, 53)
  path(rail, null, pearl, 35)
  path(rail, null, gold, 14)
  // Split wing. The negative space remains legible in the small gun cards.
  path('M375 231L510 131H969L876 197H722L623 295H406L454 243Z', graphite, pearl, 5)
  path('M420 219L516 148H896L855 179H659L552 271H460L506 218Z', pearl)
  path('M459 206H529L578 164H516Z', fire)
  path('M583 272L678 191H710L628 272Z', gold)
  for (let i = 0; i < 5; i++)
    path(`M${714 + i * 26} 240l24-29h16l-24 29Z`, i < 3 ? pearl : graphite)
}

function orchid(c, { path, dot, rect, gradient, rand }) {
  const ink = '#170d28',
    gold = '#fac785',
    wine = '#930c58',
    shell = '#fff2cd'
  rect(gradient([ink, '#47255e', '#252044', '#133948', ink]), 0, 0, 1280, 448)
  // Undulating silk ground and trailing vine.
  for (let i = -355; i < 890; i += 18)
    path(
      `M-10 ${i} C297 ${i + 300} 329 ${i - 318} 693 ${i - 106} S941 ${i + 83} 1299 ${i - 143}`,
      null,
      '#f1acda23',
      3,
    )
  const stem =
    'M-6 486 Q129 11 533 182 T1242 -34 M124 251 Q357 241 444 -21 M138 245 Q254 86 441 355 C526 480 688 478 810 316 Q838 285 820 229 M828 278 Q975 333 1306 136'
  path(stem, null, ink, 21)
  path(stem, null, '#ba7666', 14)
  path(stem, null, gold, 5)
  for (const [x, y, angle] of [
    [199, 212, -2],
    [205, 203, 2.45],
    [350, 121, -0.83],
    [471, 173, 3.15],
    [600, 241, 2.37],
    [566, 253, 3.14],
    [615, 232, -0.63],
    [791, 267, -0.11],
    [911, 289, 0.94],
    [1090, 238, -1],
    [391, 271, 0.65],
    [522, 423, -0.43],
    [1055, 238, 2.4],
    [791, 338, 2.84],
    [798, 322, 1.14],
    [716, 398, 0.33],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    path('M0 0Q46 -91 181 -47Q85 -39 0 0Z', '#4be7ca', gold, 2)
    path('M0 0Q69 29 181 -47Q70 -37 0 0Z', '#117274', gold, 2)
    path('M45 -17L89 -46M63 -24L120 -54M87 -30L151 -51', null, '#147378', 2)
    c.restore()
  }
  // Veined petals with a soft satin rim and a darker throat.
  const petal = c.createRadialGradient(0, 0, 10, 0, 0, 115)
  for (const [n, color] of [
    [0, '#620e61'],
    [0.48, '#ee2784'],
    [0.82, '#fc84bd'],
    [1, '#ffe3de'],
  ])
    petal.addColorStop(n, color)
  for (const [x, y, r, scale] of [
    [122, 259, 0.1, 0.55],
    [281, 201, 0.54, 0.76],
    [423, 359, -0.38, 0.71],
    [794, 128, 0.4, 0.55],
    [902, 314, -0.56, 0.52],
    [1021, 207, 0.42, 0.84],
    [807, 347, 0.27, 0.38],
    [638, 212, -0.22, 1.05],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(r)
    c.scale(scale, scale)
    path('M0 36C-86 -33 -30 -109 0 -110C30 -109 86 -33 0 36Z', petal, shell, 3)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      path('M0 3C15 33 31 106 77 80C106 30 55 21 0 3Z', petal, gold, 3)
      path('M0 6C25 -65 74 -96 108 -57C149 0 85 57 43 28Q26 6 0 6Z', petal, shell, 3)
      path(
        'M12 4Q58 -46 74 -46 M11 5Q62 -24 94 -25 M18 4Q76 -7 85 -2 M23 8Q64 13 72 19',
        null,
        '#9510608c',
        2.5,
      )
      for (let j = 0; j < 13; j++) dot(26 + rand() * 25, rand() * 38 - 20, rand() * 2 + 1, wine)
      c.restore()
    }
    path('M0 4C-48 -44 -61 8 -21 33Q-41 69 0 53Q41 69 21 33C61 8 48 -44 0 4Z', wine, shell, 4)
    path('M0 -4Q-31 -21 -13 10L0 12L13 10Q31 -21 0 -4Z', shell)
    dot(0, 15, 11, gold)
    path('M0 13Q-27 19 -13 41L0 23L13 41Q27 19 0 13Z', gold)
    c.restore()
  }
  for (let i = 0; i < 122; i++) dot(1280 * rand(), 448 * rand(), 1 + rand() * 3.4, gold)
}

function viper(c, { path, dot, rect, gradient }) {
  const black = '#07141a',
    lime = '#c9fc37',
    mint = '#44d893',
    ivory = '#ffffc2',
    venom = '#ff5930'
  const scales = gradient([black, '#16624b', black, '#188061', black])
  rect(scales, 0, 0, 1280, 448)
  // Overlapping scale rows, drawn in batches.
  const hide = new Path2D(),
    shine = new Path2D()
  for (let i = -1; i < 15; i++)
    for (let j = -1; j < 20; j++) {
      const x = j * 72 + (i % 2) * 36,
        y = i * 33
      hide.moveTo(x, y)
      hide.quadraticCurveTo(x + 17, y + 28, x + 36, y + 33)
      hide.quadraticCurveTo(x + 56, y + 28, x + 72, y)
      shine.moveTo(x + 12, y + 9)
      shine.quadraticCurveTo(x + 24, y + 23, x + 36, y + 25)
    }
  path(hide, null, black, 5)
  path(shine, null, '#75efbc5f', 3)
  // A continuous chain of diamondback markings behind the head.
  for (let i = -1; i <= 9; i++) {
    c.save()
    c.translate(i * 148 + 24, 213 + 77 * Math.sin(i * 1.4))
    c.rotate(0.43 * Math.cos(i * 1.4))
    path('M-121 0L0 -91L121 0L0 91Z', black, mint, 5)
    path('M-91 0L0 -66L91 0L0 66Z', i % 2 ? lime : mint, ivory, 3)
    path('M-58 0L0 -29L58 0L0 30Z', black)
    path('M-30 0L0 -10L30 0L0 10Z', lime)
    c.restore()
  }
  for (const [x, y] of [
    [295, 97],
    [422, 372],
    [632, 386],
    [893, 310],
    [1021, 86],
    [1168, 365],
  ]) {
    c.save()
    c.translate(x, y)
    path('M-90 -22L0 24L90 -22L0 61Z', lime, black, 4)
    path('M-64 -39L0 -6L64 -39L0 9Z', ivory)
    c.restore()
  }
  // Jaw, forked tongue and ivory fangs.
  path('M458 202L473 247Q546 329 700 299L810 208L705 129L488 178Z', black, black, 11)
  path('M462 254Q524 298 657 255L810 161Q756 310 631 317Q510 329 462 254Z', mint, black, 8)
  path('M469 264Q510 290 616 277Q508 311 469 264Z', ivory)
  path(
    'M630 248Q549 219 428 248Q375 258 314 225L251 233L309 210L263 165L335 203Q390 233 442 218Q544 197 630 248Z',
    venom,
    black,
    6,
  )
  path('M487 210Q462 246 473 293Q489 247 526 218L537 253L562 210Z', ivory, black, 4)
  path(
    'M434 214Q446 164 500 159L565 146L542 107L636 139L824 74L786 126L913 104L776 232L648 252Q562 198 434 214Z',
    lime,
    black,
    10,
  )
  path('M440 210Q507 161 552 171L566 202Q512 194 440 210Z', ivory)
  path('M529 166Q625 252 780 129L766 150L831 133L678 242L612 219Z', black)
  path('M645 252L825 153L733 232L822 193L781 231Z', mint, black, 4)
  path('M551 151L619 179L773 101L728 156L611 193Z', mint, black, 4)
  path('M570 183Q599 210 703 166Q655 232 604 217Z', venom, ivory, 4)
  path('M629 187Q619 207 637 222Q644 198 629 187Z', black)
  dot(645, 194, 5, ivory)
  path('M474 187Q492 170 505 179L496 191Z', black)
  for (let i = 0; i < 4; i++) {
    const x = 525 + 26 * i,
      y = 209 + 5 * i
    path(`M${x} ${y}l5 -14 15 5 -4 12Z`, i === 3 ? mint : black)
  }
}
