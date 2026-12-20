import { coverHeight, structure } from './structures.js'

// Datum is the enclosed lower process floor. The boat landing, suspended
// tank gallery and the sea beneath it are all live routes.
export const rig = {
  dock: -13.28,
  tank: -6.6,
  middle: 3.91,
  top: 7.82,
  pad: 11.12,
  race: 12.48,
  cab: 15.24,
  crown: 16.07,
  sea: -14.35,
  swim: -15.4,
  padX: -23.55,
  padZ: -9.5,
  padR: 10.33,
  boatX: 20.63,
  boatZ: 3.65,
  stacks: [-5.19, -1.29, 0.7],
}
const { dock, tank, middle, top, pad, race, cab, crown, sea, swim, padX, padZ, padR } = rig
const both = [-1, 1]
const half = Math.PI / 2

export function oilrig() {
  const map = {
    id: 'oilrig',
    name: 'Oil Rig',
    width: 76,
    depth: 90,
    spawnX: 0.96,
    spawnZ: 14.4,
    dummyZ: 8.43,
    deck: { inner: 38, outer: 38, flat: 1, end: 2, top: 0 },
    sea: { level: sea, bed: swim, beam: 15, halfLength: 16.8 },
    boxes: [],
    flights: [],
    rails: [],
  }
  const { solid, plate, wall, stairs, ladder, sign } = structure(map)
  const part = (kind, x, z, w, d, y, roof, mat, extra) =>
    solid(x, z, w, d, y, roof, mat, 'rig-' + kind, extra)
  const floor = (x, z, w, d, y, mat = 'steel', h = 0.28) =>
    part('floor', x, z, w, d, y - h, y, mat, { walkable: true })
  const crate = (x, y, z, h = 1.04) => part('box', x, z, 1.54, 1.5, y, y + h, 'pale')
  const tankUnit = (x, y, z, w, d, h, mat = 'zinc') => part('tank', x, z, w, d, y, y + h, mat)
  const rail = (x, y, z, length, turn = 0) => map.rails.push({ x, y, z, length, turn })
  const flight = (x, z, dx, dz, w, len, y, h) => {
    map.flights.push({ x, z, dx, dz, w, len, y, h })
    stairs(x, z, dx, dz, w, len, y, h, 'oxide')
  }
  // Slice slabs around real stairwells instead of drawing holes in solids.
  function floorWithCuts(y, holes, mat) {
    const edges = [...new Set([-15, 15, ...holes.flatMap(([a, b]) => [a, b])])].sort(
      (a, b) => a - b,
    )
    for (let i = 1; i < edges.length; i++) {
      const a = edges[i - 1],
        b = edges[i]
      const gaps = holes.filter(([x, u]) => x < b && u > a).sort((a, b) => a[2] - b[2])
      let start = -16.8
      for (const [, , z, v] of [...gaps, [0, 0, 16.8, 16.8]]) {
        if (z > start) floor((a + b) / 2, (start + z) / 2, b - a, z - start, y, mat)
        start = v
      }
    }
  }

  // Boat dock and two flights wrapped around the outer face of the rig.
  floor(15.57, 3.8, 6.78, 16.4, dock, 'dock', 0.51)
  // A moored rescue launch. The inflated tube doubles as a step out
  // of the water. The gunwale is 24 cm below the landing.
  const { boatX, boatZ } = rig
  const deck = dock - 0.24
  part('launch', boatX, boatZ + 0.39, 2.74, 4.82, swim, deck - 0.14, 'iron', {
    walkable: true,
    step: true,
  })
  part('launch', boatX, boatZ - 2.41, 1.54, 0.78, swim, deck, 'iron', {
    walkable: true,
    step: true,
  })
  for (const s of both)
    part('launch', boatX + 1.046 * s, boatZ + 0.24, 0.645, 5.12, swim, deck, 'iron', {
      walkable: true,
      step: true,
    })
  part('launch', boatX, boatZ - 1.38, 0.86, 0.57, deck - 0.14, deck + 0.67, 'steel')
  part('launch', boatX, boatZ + 2.93, 0.62, 0.54, swim, deck + 0.32, 'iron')
  ladder(22, 3.49, -1, 0, swim, deck, 'Rescue launch')
  ladder(18.96, -2.5, -1, 0, swim, dock, 'Boat dock')
  ladder(18.96, 8.59, -1, 0, swim, dock, 'Boat dock')
  ladder(14.52, 12, 0, -1, swim, dock, 'Boat dock')
  rail(12.33, dock, 3.75, 16, half)
  rail(15.5, dock, -4.3, 6.48)
  rail(17.14, dock, 11.91, 3.36)
  part('freight', 14.28, 9.03, 3.04, 1.68, dock, dock + 1.84, 'spruce')
  part('freight', 16.91, 5.54, 1.36, 1.32, dock, dock + 0.96, 'oxide')
  flight(13.78, -1.44, 0, 1, 2.14, 9.24, dock, tank)
  floor(15.11, 9.55, 6.02, 3.5, tank, 'grate')
  flight(16.55, 7.8, 0, -1, 2.06, 9.39, tank, 0)
  floor(16.45, -3.28, 2.9, 3.38, 0, 'grate')
  rail(17.97, tank, 9.52, 3.31, half)
  rail(15.3, tank, 11.22, 5.35)
  rail(17.81, 0, -3.27, 3.34, half)
  rail(16.41, 0, -4.86, 2.72)
  // The far ladder out of the water gives a second route into the gallery.
  // Four sides stay open. The center has no false floor above the waves.
  floor(0, 9.78, 24.2, 3.96, tank, 'grate')
  floor(0, -9.78, 24.2, 3.96, tank, 'grate')
  for (const s of both) {
    floor(s * 10.42, 0, 3.36, 15.6, tank, 'grate')
    ladder(10.24 * s, -11.76 * s, 0, s, swim, tank, 'Tank gallery')
    ladder(-12.1 * s, 5.82 * s, s, 0, swim, tank, 'Tank gallery')
    // Stairway through the corner cut in the lower deck.
    ladder(6.25 * s, -11.29 * s, 0, -s, tank, 0, 'Lower process')
    rail(0, tank, 7.89 * s, 16.96)
    rail(8.83 * s, tank, 0, 15.43, half)
    for (const a of both) {
      // This pair sits below the paired yellow supply pipe risers.
      tankUnit(a * 4.53, tank, 8.87 * s, 5.51, 1.68, 1.85)
      const x = 12.91 * a,
        z = 13.32 * s
      part('leg', x, z, 2.32, 2.32, swim, -0.28, 'oxide')
    }
    part('freight', -10.67 * s, -1.97 * s, 1.66, 3.02, tank, tank + 2.23, 'cobalt')
    part('riser', 3.6 * s, -1.91, 1, 1, swim, -0.28, 'safety')
    part('riser', 3.6 * s, 1.91, 1, 1, swim, -0.28, 'safety')
  }

  // The stairs make a continuous switchback from each lower spawn
  // through the gold transfer floor to the open working deck.
  floorWithCuts(
    0,
    [
      [5.34, 7.16, -11.29, -9.55],
      [-7.16, -5.34, 9.55, 11.29],
    ],
    'grate',
  )
  floorWithCuts(
    middle,
    [
      [9.93, 12.59, 5.36, 12.5],
      [-12.59, -9.93, -12.5, -5.36],
      [-6.78, -5.04, -14.22, -12.48],
      [5.04, 6.78, 12.48, 14.22],
      [-2.71, 2.71, -3.2, 3.2],
    ],
    'service',
  )
  floorWithCuts(
    top,
    [
      [6.76, 9.38, 6.1, 12.46],
      [-9.38, -6.76, -12.46, -6.1],
      [-3.91, 3.91, -3.91, 3.91],
      [-13.92, -12.19, 10.15, 11.97],
      [11.8, 13.52, -5.82, -3.91],
    ],
    'main',
  )

  for (const s of both) {
    const mat = s > 0 ? 'cobalt' : 'oxide'
    flight(11.26 * s, 11.86 * s, 0, -s, 2.36, 6.5, 0, middle)
    flight(8.07 * s, 6.1 * s, 0, s, 2.32, 6.36, middle, top)
    ladder(-5.91 * s, -14.22 * s, 0, -s, 0, middle, 'Transfer deck')
    part('freight', 0, 6.03 * s, 8.03, 1.77, 0, 2.86, mat)
    tankUnit(-9.75 * s, 0, 8.31 * s, 2.43, 5.86, 2.39)
    crate(5.55 * s, 0, 8.88 * s)
    solid(-6 * s, 0.52 * s, 0.7, 0.7, 0, middle - 0.28, 'safety', 'post')
    part('freight', -5.62 * s, -3.81 * s, 2.92, 2.29, 0, 2.14, 'teal')
    solid(2.85 * s, 1.55 * s, 0.48, 0.48, 0, middle - 0.28, 'oxide', 'post')
    for (const a of both) {
      for (const z of [-14.89, -5.47, 4.29, 14.89])
        if (s > 0) part('beam', 14.51 * a, z, 0.43, 0.43, 0, top - 0.28, 'oxide')
      part('beam', 6.12 * a, 16.39 * s, 0.39, 0.39, 0, top - 0.28, 'oxide')
    }
    // Insulated wind shields stop the outboard burner walk looking
    // straight into the starting line. The side and sea exits stay open.
    solid(0, 16.48 * s, 8.32, 0.21, 0.71, middle - 0.28, 'safety')
    rail(0, 0, 16.66 * s, 29.74)
    rail(14.84 * s, 0, 6.79 * s, 19.71, half)
    rail(14.84 * s, 0, -11.77 * s, 9.51, half)
    rail(14.84 * s, middle, 0, 33.2, half)
    rail(0, middle, 16.66 * s, 29.74)
    rail(9.94 * s, middle, 8.94 * s, 7.18, half)
    rail(12.57 * s, middle, 8.94 * s, 7.18, half)
    rail(9.35 * s, top, 9.28 * s, 6.36, half)
    rail(6.79 * s, top, 9.28 * s, 6.36, half)
    // A visible cable tray, piping and an accessible doorway belong on
    // every major support. Maintain a clear 1.86 m player hull.
    wall('x', s * 4.65, -5.7, 5.7, middle, top - 0.28, 'safety', [
      [-4.61, -2.48, middle, middle + 2.56],
      [-1.83, 1.3, middle + 1, middle + 2.53, true],
      [2.49, 4.56, middle, middle + 2.57],
    ])
    const openings =
      s > 0
        ? [
            [-3.5, -1.45, middle, middle + 2.6],
            [0.35, 2.76, middle, middle + 2.6, true],
          ]
        : [
            [-2.76, -0.35, middle, middle + 2.6, true],
            [1.45, 3.5, middle, middle + 2.6],
          ]
    wall('z', s * 5.6, -4.54, 4.54, middle, top - 0.28, 'safety', openings)
    sign('02 / TRANSFER', 0, middle + 3.05, 4.803 * s, s > 0 ? 0 : Math.PI, 3.1, 0.49)
    solid(-2.96 * s, -7.42 * s, 2.89, 1.45, middle, middle + coverHeight, 'iron', 'transfer')
    tankUnit(1.11 * s, middle, 11.78 * s, 4.56, 1.83, 1.91)
    part('freight', -9.41 * s, 10.12 * s, 2.87, 4.71, middle, middle + 2.75, mat)
    crate(-8.11 * s, middle, 2.76 * s)
  }
  ladder(-13.03, 11.97, 0, 1, middle, top, 'Upper deck')
  ladder(12.63, -5.82, 0, -1, middle, top, 'Crane side')
  ladder(-2.71, 1.18, -1, 0, 0, middle, 'Well room')
  ladder(3.91, -0.77, 1, 0, middle, top, 'Oil well')
  for (const s of both) {
    // Compact workshops along the outboard passages. One diagonal sight
    // line goes through both open doors. The short cut must be breached.
    const a = s < 0 ? -12.67 : 7.35,
      b = s < 0 ? -7.35 : 12.67
    for (const z of [-2.74, 2.74])
      wall('x', z, a, b, 0, middle - 0.28, 'ochre', [[a + 1.81, a + 3.82, 0, 2.55]])
    wall('z', 12.56 * s, -2.63, 2.63, 0, middle - 0.28, 'ochre', [[-1.67, 1.67, 1, 2.53]])
    wall('z', 7.46 * s, -2.63, 2.63, 0, middle - 0.28, 'ochre', [[-1.3, 1.3, 0, 2.55, true]])
    solid(11.69 * s, -0.41, 1.16, 2.66, 0, 1.12, 'teal', 'desk')
    solid(3.7 * s, 2.69 * s, 0.29, 2.26, top, top + 1.07, 'oxide', 'screen')
    rail(3.85 * s, top, 1.62 * s, 4.41, half)
    rail(0, top, 3.86 * s, 7.61)
  }

  // The white stack house faces a corrugated container and the oil
  // well. Its external pipe gantry is a climbable counter to the crane.
  for (const z of [-15, -8.04])
    wall('x', z, -6.22, 1.55, top, top + 4.15, 'zinc', [
      [-5.24, -2.89, top, top + 2.74],
      [-1.98, 0.57, top + 1, top + 2.61, z > -12],
    ])
  for (const x of [-6.11, 1.44])
    wall('z', x, -14.89, -8.15, top, top + 4.15, 'zinc', [
      [-13.64, -11.02, top + 1, top + 2.67],
      [-10.63, -8.91, top, top + 2.64],
    ])
  solid(-0.51, -13.17, 2.82, 1.38, top, top + 1.29, 'iron', 'desk')
  solid(-2.48, -9.82, 0.69, 0.69, top, top + 4.15, 'oxide', 'post')
  sign('EXHAUST', -4.11, top + 3.39, -7.89, 0, 2.42, 0.51)
  plate(-2.34, -11.52, 8.21, 7.52, top + 4.39, 'oxide')
  ladder(-2.44, -7.76, 0, -1, top, top + 4.39, 'Stack house')
  ladder(-6.445, -13.93, 1, 0, top, top + 4.39, 'Stack house')
  floor(-2.34, -13.52, 8.11, 2.77, crown, 'grate')
  ladder(-4.84, -12.135, 0, -1, top + 4.39, crown, 'Exhaust gantry')
  for (const x of rig.stacks) part('stack', x, -9.39, 1.18, 1.18, top + 4.39, crown + 4.17, 'steel')
  // A weathered site office and the small compressor shelter.
  for (const z of [7.25, 13.81])
    wall('x', z, -12.32, -7.7, top, top + 2.87, 'safety', [[-10.73, -8.82, top, top + 2.47]])
  for (const x of [-12.21, -7.81])
    wall('z', x, 7.36, 13.7, top, top + 2.87, 'safety', [
      [8.4, 11.94, top + 1, top + 2.24, x > -10],
    ])
  solid(-11.56, 10.12, 0.93, 3.3, top, top + 0.88, 'steel', 'desk')
  plate(-10.01, 10.53, 4.83, 6.97, top + 3.09, 'porcelain', 0.22)
  ladder(-7.595, 12.66, -1, 0, top, top + 3.09, 'Office roof')
  solid(-10.05, 0.75, 4.64, 3.15, top, top + 2.73, 'iron', 'machine')
  part('freight', 4.01, -9.91, 2.49, 6.51, top, top + 2.59, 'oxide')
  part('freight', -9.77, -3.62, 4.11, 2.52, top, top + 2.44, 'teal')
  part('freight', 1.05, 10.91, 4.04, 3.08, top, top + 3.08, 'iron')
  part('freight', 2.29, 8.19, 2.28, 2.19, top, top + 3.52, 'oxide')
  crate(-3.47, top, 11.14)
  crate(4.85, top, -4.41)
  for (const z of [0.41, 6.62]) part('drum', 11.79, z, 4.47, 4.47, top, top + 2.36, 'signal')
  tankUnit(12.6, top, 12.89, 2.42, 5.51, 2.4)
  tankUnit(-10.45, top, 4.72, 5.31, 2.06, 1.94)
  for (const [x, z] of [
    [-1.28, 7.84],
    [-12.54, -3.43],
    [5.31, 11.7],
    [7.56, -5.21],
    [-5.41, 5.89],
  ])
    part('barrels', x, z, 1.37, 1.37, top, top + 1.12, 'oxide')

  // Port-side landing pad. Thin bands follow its eight-sided
  // outline closely while retaining the common swept cylinder solver.
  const r = padR,
    cut = r * (2 - Math.SQRT2),
    straight = r - cut
  part('helipad', padX, padZ, 2 * r, 2 * straight, pad - 0.39, pad, 'teal', { walkable: true })
  for (const s of both)
    for (let i = 0; i < 18; i++) {
      const d = cut / 18
      part(
        'bevel',
        padX,
        padZ + s * (straight + d * (i + 0.5)),
        2 * (r - d * (i + 0.5)),
        d,
        pad - 0.39,
        pad,
        'teal',
        { walkable: true },
      )
    }
  floor(-14.22, -4.56, 1.49, 1.88, pad, 'grate')
  flight(-14.22, 1.82, 0, -1, 1.49, 5.44, top, pad)
  ladder(padX + r, -7.52, -1, 0, top, pad, 'Helipad')

  // Heli fuel gallery. The stair crosses over the transfer flight,
  // leaving the original landing and the outboard stack ladder open.
  const bridgeZ = -11.52,
    span = 2.36,
    riseAt = -10.345,
    landing = (padX + padR + riseAt) / 2,
    run = riseAt - (padX + padR),
    roof = top + 4.39
  floor(landing, bridgeZ, run, span, pad, 'grate')
  flight(riseAt, bridgeZ, 1, 0, span, 2, pad, roof)
  floor(-7.395, bridgeZ, 1.9, span, roof, 'grate')
  part('fuel', landing, -10.67, 1.86, 0.66, pad, pad + coverHeight, 'iron')
  rail(landing, pad, bridgeZ - span / 2, run)
  for (const s of both) rail(-7.395, roof, bridgeZ + (s * span) / 2, 1.9)

  // The red-and-white crane is mounted on a turntable. The open side
  // under the boom leads to an exposed ladder beside the operator's cab.
  const turnX = 11.23,
    turnZ = -12.23
  part('slew', turnX, turnZ, 3.26, 3.26, top, race - 0.28, 'ochre')
  floor(turnX, turnZ - 0.38, 6.25, 6.58, race, 'grate')
  ladder(turnX, -9.32, 0, -1, top, race, 'Crane cab')
  ladder(8.105, -11.97, 1, 0, top, race, 'Crane cab')
  // Both ladders lead through doorways. An operator who opens up the
  // shutter to watch the stack house is visible from the stack gantry.
  const lintel = cab - 0.16
  wall(
    'x',
    -11.26,
    8.965,
    12.115,
    race,
    lintel,
    'signal',
    [
      [9.21, 10.16, race + 0.91, race + 2.18],
      [10.48, 11.93, race, race + 2.27],
    ],
    0.16,
  )
  wall(
    'z',
    9.045,
    -14.5,
    -11.34,
    race,
    lintel,
    'signal',
    [
      [-14.22, -13.15, race + 0.97, race + 2.14, true],
      [-12.8, -11.34, race, race + 2.3],
    ],
    0.16,
  )
  wall(
    'x',
    -14.58,
    8.965,
    12.115,
    race,
    lintel,
    'signal',
    [[9.22, 11.85, race + 1, race + 2.18]],
    0.16,
  )
  wall('z', 12.035, -14.5, -11.34, race, lintel, 'signal', [], 0.16)
  solid(10.56, -14.145, 1.6, 0.68, race, race + 1.02, 'iron', 'desk')
  part('cab', 10.54, -12.92, 3.15, 3.48, lintel, cab, 'oxide', { walkable: true })
  ladder(12.115, -14.02, -1, 0, race, cab, 'Crane arm')
  // Direct access to the tip. A shallow staircase inside the housing gives
  // the moving player a continuous incline beneath the sloped shell.
  function boom(x, z, dx, dz, run, y, rise, width, depth, kind) {
    const n = Math.ceil(rise / 0.19),
      len = run / n
    for (let i = 1; i <= n; i++) {
      const u = (i - 0.5) * len
      const h = y + (rise * i) / n
      part(
        kind,
        x + dx * u,
        z + dz * u,
        dx ? len : width,
        dz ? len : width,
        h - depth,
        h,
        'oxide',
        { walkable: true, step: true, dx, dz, index: i },
      )
    }
  }
  boom(12.115, -12.42, 1, 0, 22.96, cab, 4.78, 1.41, 1.46, 'boom')
  boom(3.56, 16.8, 0, 1, 24.32, top, 5.94, 1.61, 0.27, 'flare')
  floor(3.56, 42.45, 3.01, 2.66, top + 5.94, 'grate')
  part('burner', 3.56, 43.12, 0.84, 0.84, top + 5.94, top + 8.31, 'iron')
  return map
}
