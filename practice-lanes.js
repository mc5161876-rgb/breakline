// One lane per numbered viewsFor() stop, in world metres. Each tuple
// gives the dummy's feet at rest and the two components of its sideways
// sweep from centre to either limit. Ordinary spawn drills stay separate.
export const practiceLanes = {
  spillway: [
    [-2.8, 0, 4.5, 1.45, 0], // South gate
    [-10, 2, 2.8, -0.505, 0.28], // West ascent
    [-7.5, 0, -7.5, 0, 1.45], // Spillway overlook
    [3.4, 0, -2.1, 0.65, 0], // Center cut
    [8.3, 2, -3.3, 0, 1.45], // Crane cab — break the pane
    [-7.3, 0, 4.5, 0, 1.45], // Tide gauge — break the pane
    [1.8, 0, -2.3, 1.45, 0], // North return
  ],
  mercato: [
    [-1.2, 3.35, 1.8, 1.45, 0], // Citrus court
    [2.7, 3.35, -2.4, 1, 0], // East approach
    [-9.2, 3.35, -0.9, 0, 1.45], // Upper market
    [-1.3, 0, 0.1, 0, 0.739], // Arcade
    [10.6, 0, -8.3, 0.749, 0], // Flower alley
  ],
  highline: [
    [-1.3, 0, 9.4, 1.45, 0], // Terminal yard
    [-2.8, 0.57, 4.7, 0.909, 0], // Boxcar
    [-6.7, 0, -23.3, 1.45, 0], // West track
    [-11.1, 5.33, 0.9, 0, 0.4], // Switch house roof
    [2.2, 5.33, -0.7, 0, 1.45], // Signal bridge
  ],
  summit: [
    [-2.3, 0, 12.4, 1.072, 0], // Ticket hall
    [-0.3, 3.6, 9.2, 0, 0.876], // Boarding gallery
    [1.3, 7.05, -9.7, 1.45, 0], // Haul line
    [1.7, 7.05, 0.1, 0.513, 0], // Cabin
    [-8.7, 0, -2.3, 0, 1.102], // Underpass
  ],
  breakwater: [
    [-13.7, 3.1, 10.1, 1, 0], // Customs
    [-12.1, 0, 13.2, 0.625, -0.311], // Inspection
    [18.7, 3.1, 8.8, 0.95, -0.95], // Quay crane
    [-8.2, 14.78, 4.8, 0, 1.45], // Gantry
    [-7.2, 14.78, -11.7, 1.45, 0], // Control walk
  ],
  flare: [
    [-10.5, 0, 5.7, 0.724, 0.724], // Pipe rack
    [8.7, 0, 10.8, 0, 0.935], // Pump room
    [-9.5, 5.55, -6.15, 0.65, 0.76], // East gantry
    [1.69, 5.55, -0.9, 0.18, 1.41], // Generator roof
    [-0.9, 9.1, 0, 0, 0.897], // Control room
    [-12, 5.55, -13.2, -1.158, 0.785], // Crown
    [8.62, 5.55, 12, -0.955, 0.585], // Pump line
    [-11.73, 5.55, -10.55, 0.788, -0.796], // Generator line
    [-3.31, 0, 11.18, 1.11, 0.166], // Exchanger
  ],
  canopy: [
    [-3, 0, 10.8, 0.621, 0], // Nursery
    [8.5, 0, -9.3, 1.45, 0], // Orchids
    [-4.4, 5.94, 5, 0, 1.45], // Skywalk
    [-13.6, 2.65, 1.3, 0, 1.45], // Lookout
    [0.7, 0, -1.1, 0.578, 0.578], // Garden court
    [12.54, 6.48, 10.471, 0.88, 0], // Lotus house
    [4.91, 5.94, -5.19, 0, 0.672], // Pitcher bridge
    [-11.06, 6.48, -8.42, 0, 0.603], // Pitcher house
  ],
  vault: [
    [1.2, 0, 11.9, 1.45, 0], // South vestibule
    [-5.2, 0, 5.2, 0.78, 0], // Archive aisle
    [2, 0, -1, 0, 1.162], // Safe door
    [3.3, 0, -4.9, 1.361, 0], // Security gates
    [-1.2, 0, -11.9, 1.45, 0], // North vestibule
  ],
  ridgeline: [
    [-0.8, 3.36, 20.7, 1.45, 0], // Rescue station
    [-0.7, 0.042, 19.6, -0.286, 0.478], // Trail maps
    [-12.5, 11.98, -1.3, 0, 1.45], // Rope bridge
    [-15.9, 11.98, -2.3, -0.38, 0.582], // Fire watch
    [1.9, 0, 5.3, 0, 1.45], // Weather station
  ],
  blackout: [
    [0.2, 0, 12.8, 1.45, 0], // South entrance
    [-12.3, 0, 2, -0.419, -0.724], // Operating room
    [-7.2, 2.53, -8.9, 0.5, 0], // Observation
    [14.7, 0, -2.3, 0.573, -0.424], // Cold storage
    [-10.7, 0, -12.8, 1.281, 0], // North entrance
  ],
  hollow: [
    [0.2, 0, 8.8, 1.406, 0], // South entrance
    [3.8, 0, 0.8, 0, 1.45], // West gallery
    [-0.1, 0, 2.4, 0.572, 0], // Ballroom
    [5.5, 4.16, -5, 0, 1], // Organ loft
    [-2.8, 0, -8.8, 1.45, 0], // North entrance
  ],
  noel: [
    [-0.3, 0, 11.8, 1.45, 0], // South square
    [-13.5, 0, 1.6, 0.243, -0.125], // Parcel steps
    [0.2, 0, 2.3, -0.363, -0.699], // Tree
    [6.5, 0, -3.9, -0.35, -0.8], // Noël Express
    [4.7, 0, -5.8, 1.025, -1.025], // North square
  ],
  solstice: [
    [-0.3, 2.04, 17.8, 1.45, 0], // Pool stairs
    [-1.8, 0, 14.8, 0.503, 0], // Spa
    [-1.2, 0, -5.6, 1.45, 0], // Atrium
    [1.7, 3.52, -11.7, 1.45, 0], // Sky lounge
    [-1.2, 3.52, -16.6, 1.45, 0], // Helm
    [0, -3.12, -5.71, 1.1, 0], // Engine room
    [-3.54, -3.12, -7.65, 0.78, 0], // Bow escape
  ],
  freighter: [
    [9, 5.24, 23, 0, 1.45], // Wheelhouse
    [12.1, 0, 12.3, 1.076, 0], // Crane base
    [-1.5, 9.5, 10, 0, 0.65], // Jib
    [7.2, 0, 9.2, 0.65, 0], // Reefer
    [-0.8, 9.5, -9.4, 1.45, 0], // Crossing
    [4.39, 2.62, -3.66, 0.56, 0], // Load Control
    [4.56, 2.62, -3.43, 0, 0.69], // Transfer bridge
  ],
  oilrig: [
    [18.3, -13.28, 2.2, 0.46, -0.46], // Rescue launch
    [-9.3, -6.6, 10.56, 1.02, 0.61], // Tank gallery
    [3.8, 7.82, -6.2, 1.45, 0], // Process deck
    [6.4, 7.82, 5, 0.636, -1.303], // Helipad
    [-0.9, 7.82, -9.2, 0, 0.65], // Crane cab
    [-7.2, 7.82, -1.8, 0, 1.45], // Crane arm
    [3.6, 13.76, 41.4, 1.2, 0], // Flare boom
    [-3.79, 12.21, -11.32, 0, 0.6], // Heli fuel
    [-9.84, 7.82, 15.26, 0.74, 0], // Marine radio
  ],
}
