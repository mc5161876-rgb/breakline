// Seconds within the source phrase. Mirror whole beats, including the weight transfer.
const times = (count, start, period, beat) => Array.from({ length: count }, (_, i) =>
  beat(i).map(([t, ...pose]) => [+(start + period * i + t).toFixed(3), ...pose])).flat()
const mirror = (n, poses) => n % 2 ? poses.map(([t, l, r, x = 0, d = 0, a = 0, y = 0, z = 0, lf = 'plant', rf = 'plant', s = 0]) =>
  [t, r, l, -x, d, a, -y, -z, rf, lf, -s]) : poses
const roll = (n, t, dt, low = 0) => times(n, t, dt, i => [
  [0, [7,29,35], [1,50,26], -3, 9 + low, 7 + low, -9, -4, 'plant', 'toe'],
  [dt * .25, [6,34,24], [3,40,44], 0, 7 + low, 4 + low, -4, -2, 'plant', 'plant'],
  [dt * .5, [3,48,27], [5,29,37], 3, 9 + low, 8 + low, 9, 5, 'toe', 'plant'],
  [dt * .75, [3,40,44], [7,35,22], 0, 6 + low, 5 + low, 4, 2, 'plant', 'plant'],
])
export default [
  { name:'Scissor Shuffle', at:380.93, end:386.8, sideTravel:-.64, notes:'Heel crosses, fist to mouth, then two knee pops and a toe flick.', keys:[
    [0,'low','low',2,8,9,7,2,'toe','plant'],
    [.28,'wing','pocket',-4,9,12,-12,-4,'plant',[-3,12,14,9]],
    [.53,'chest','back',-3,13,9,-23,-7,'back','cross'],
    [.91,'face','back',3,8,5,-28,4,'heel','in'],
    [1.14,'face','wing',1,6,0,-19,2,'in','in'],
    [1.37,'guard','low',-5,11,12,8,-5,'plant','tap'],
    [1.64,'pocket','scoop',3,12,14,21,3,'cross','back'],
    [1.88,'low','back',6,8,10,8,5,[8,9,8,6,32],'plant'],
    [2.13,'wing','wing',0,14,15,-5,0,[18,0,0,0,26],[18,0,0,0,30]],
    [2.31,'back','wing',-5,15,8,-11,-4,'wide','wide'],
    ...times(2,2.52,.76,i => [
      [0,'low','scoop',-6,9,9,-16,-6,'plant',[-4,9,19]],
      [.19,'wing','pocket',-1,13,14,11,0,'back','cross'],
      [.39,'low','wing',5,7,6,14,5,[23,11,-3,-16,19],'plant'],
      [.59,'scoop','back',1,13,13,-6,0,'wide','plant']
    ]),
    ...times(2,4.07,.36,i => [
      [0,'wing',[43,25,30,.6,1],-7,7,4,-12,-9,'plant',[30,22,12,-8,30]],
      [.18,'low','scoop',-2,14,11,4,-4,'in','toe']
    ]),
    [4.87,'scoop','low',4,11,10,13,6,'toe','plant'],
    [5.19,[49,28,30,.8,1],'wing',7,6,3,16,10,[39,16,12,9,28],'plant'],
    [5.42,'wing','scoop',5,8,5,7,6,[33,6,11,-17,18],'plant'],
    [5.74,'low','wing',0,12,15,-9,-3,'in','in'],
    [5.87,'low','low',0,7,9]
  ] },
  { name:'High Elbow Slide', at:386.8, end:389.96, sideTravel:.4, notes:'Scissor the ankles and brush the brow on each open hop.', keys:[
    ...times(4,0,.75,i => [
      [0,'pocket','low',-3,15,14,-15,-6,'plant','cross'],
      [.18,'chest','guard',0,-3,8,-3,-2,'in',[17,7,9,8]],
      [.36,[-7,72,23,.95],i===2?'high':'goal',6,10,5,16,8,'wide','wide'],
      [.52,'dab','flex',3,7,5,8,4,[22,5,-4,-12],'plant'],
      [.64,'cross','hip',-1,9,10,-6,-2,'in','toe']
    ]),
    [3,'pocket','low',-4,13,15,-12,-5,'plant','cross'],
    [3.16,'low','back',1,8,9,0,0,'in','in']
  ] },
  { name:'Rock and Crank', at:389.96, end:396.43, notes:'Swivel the heels, throw alternating elbows, then roll the forearms into a bow.', keys:[
    [0,'low','low',0,9,13],
    ...times(5,.19,.49,i => mirror(i,[
      [0,'reach','hip',-5,13,17,19,-9,[14,0,20,9,16],[18,0,-12,-12,0]],
      [.21,'hip','back',-2,7,11,4,-3,[12,0,15,-9,-9],[15,0,-7,2,15]],
      [.37,'back','scoop',3,12,19,-11,4,'toe','plant']
    ])),
    [2.67,'reach',[-9,19,29],-6,16,21,18,-10,'tap','plant'],
    [2.92,'wing','hip',-4,12,16,13,-7,'toe','plant'],
    [3.15,'out','back',4,9,10,24,8,'in','back'],
    ...times(4,3.38,.25,i => mirror(i,[
      [0,'chest','hip',5,14,22,18,10,'toe','plant'],
      [.14,'scoop','back',2,11,18,8,3,'in','in']
    ])),
    ...roll(2,4.4,.43,4),
    [5.28,[6,34,33],[4,50,28],0,16,33,0,2,'in','in'],
    [5.42,[5,49,29],[4,31,43],0,19,48,4,0,'in','in'],
    [5.55,'scoop','scoop',0,23,60,0,0,'in','in'],
    [5.85,'pocket','pocket',0,18,53,-5,-3,'in','in'],
    [6.2,'wing','back',0,3,-6,0,0,'in','in'],
    [6.47,'low','low',1,8,6]
  ] },
  { name:'Diagonal Skip', at:396.6, end:402.1, travel:2.6, notes:'Loose skipping steps into a leftward lean under a pulsing high right fist.', keys:[
    ...times(5,0,.42,i => mirror(i,[
      [0,'low','scoop',4,9,12,-8,6,'tap','toe'],
      [.19,'back','low',6,-2,8,-17,7,'heel','plant'],
      [.31,'low','pocket',3,6,11,-6,2,'in','plant']
    ])),
    [2.21,'wing','guard',-9,14,6,-14,-17,'wide','toe'],
    [2.53,'flex','goal',-6,6,0,-8,-11,'plant','heel'],
    [2.86,'guard','ear',-2,12,9,12,-5,'plant','toe'],
    ...times(3,3.13,.57,i => [
      [0,'ear','high',-6,5,-6,-14,-11,'plant','heel'],
      [.19,'flex','up',-2,0,-2,-9,-7,'toe','tap'],
      [.34,'guard','goal',4,13,6,12,5,'heel','plant'],
      [.49,'chest','flex',1,10,6,6,1,'in','in']
    ]),
    [4.96,'wing','high',-5,3,-4,-14,-10,'plant','heel'],
    [5.23,'low','wing',0,11,12,0,1,'in','tap'],
    [5.5,'low','back',3,8,10,8,4,'toe','plant']
  ] },
  { name:'Cross and Flick', at:402.1, end:410.9, notes:'Alternating knee switches, toe taps and a heel flick under two raised arms.', keys:[
    [0,'low','back',3,8,10,8,4,'toe','plant'],
    [.24,'wing','low',4,6,9,13,7,'knee','plant'],
    [.48,'pocket','wing',0,14,14,-7,-2,'in','in'],
    [.73,'low','scoop',-6,6,8,-14,-6,'plant',[26,32,14,-10,32]],
    ...times(6,.94,.37,i => mirror(i,[
      [0,'low','scoop',6,6,10,-18,7,[13,21,33,12],'plant'],
      [.13,'wing','pocket',3,12,14,7,4,'cross','back'],
      [.25,'back','low',-2,-2,9,13,-3,'in',[19,10,-4,-12,24]]
    ])),
    ...times(5,3.21,.45,i => mirror(i,[
      [0,'wing','low',6,8,8,-12,10,[37,1,9,12,27],'plant'],
      [.17,'low','pocket',4,11,12,-5,3,[17,7,7,-15,2],'plant'],
      [.31,'pocket','back',0,15,10,11,-5,'in','in']
    ])),
    [5.58,'guard','wing',-5,14,12,5,-4,'plant','toe'],
    [5.75,'goal','high',-6,-8,3,-13,-10,'plant','heel'],
    [5.97,'up','goal',-1,9,5,0,1,'in','in'],
    [6.21,'high','up',5,-6,2,12,7,'heel','plant'],
    [6.49,'wing','guard',3,13,13,8,3,'in','plant'],
    ...times(5,6.75,.34,i => mirror(i,[
      [0,'low','scoop',-6,15,22,-16,-5,'plant',[19,23,21,-9,15]],
      [.15,'pocket','back',-1,18,27,-3,-1,'in','cross'],
      [.26,'wing','low',3,8,14,6,4,'toe','plant']
    ])),
    [8.53,'pocket','pocket',1,19,36,0,2,'in','in'],
    [8.8,'scoop','scoop',0,24,53]
  ] },
  { name:'Elbow Paddles', at:410.9, end:417.8, group:2, notes:'Rise from a fold, turn a quarter and trade short punches with a bouncing guard.', keys:[
    [0,'scoop','scoop',0,24,53],
    [.35,'low','hip',-2,18,31,18,1,'plant','toe',33],
    [.63,'guard','hip',5,13,15,10,7,'toe','wide',66],
    [.99,'guard','guard',0,17,16,0,0,'wide','wide',88],
    ...times(6,1.18,.35,i => mirror(i,[
      [0,'punch','chest',5,16,19,17,7,'toe','wide'],
      [.17,'reach','guard',1,19,20,5,2,'plant','wide'],
      [.27,'guard','guard',0,10,9,-3,0,'plant','plant']
    ]).map(p => [...p.slice(0,10),87])),
    ...times(3,3.36,.46,i => [
      [0,'punch','punch',0,13,15,0,0,'wide','wide',84],
      [.19,[19,53,19,1],[19,53,19,1],2,5,2,7,4,'toe','wide',81],
      [.34,'guard','guard',-2,16,13,-6,-4,'wide','toe',79]
    ]),
    [4.92,'low','chest',-6,13,16,-22,-7,'plant','back',61],
    [5.26,'wing','high',-8,6,0,-16,-16,'wide','toe',40],
    [5.56,'out','out',-5,10,4,-6,-7,'plant','heel',28],
    [5.91,'wing','out',0,-3,7,6,2,'in','in',16],
    [6.17,'wing','back',6,14,11,12,8,'cross','wide',7],
    [6.5,'back','wing',4,7,5,5,3,'heel','plant'],
    [6.9,'low','low',0,8,6]
  ] },
  { name:'Overhead Ripple', at:418.8, end:423.2, notes:'Circle one arm above the head and rock the shoulders, then pivot out in two skips.', keys:[
    [0,'wing','back',-3,13,17,6,-7,'wide','plant'],
    ...times(3,.18,.82,i => [
      [0,'out','pocket',-6,12,8,12,-11,'wide','toe'],
      [.19,'high','scoop',0,5,4,-6,2,'plant','plant'],
      [.42,[-6,94,13],'wing',6,11,-5,-21,15,'toe','wide'],
      [.61,'ear','back',2,15,12,-9,4,'in','plant']
    ]),
    [2.71,'up','wing',-5,7,0,14,-10,'plant','heel',24],
    [3.05,'goal','out',3,10,4,19,9,'toe','wide',68],
    [3.36,'wing','back',6,-4,8,10,6,'heel','plant',104],
    [3.7,'back','wing',-3,13,15,12,-4,'plant','toe',147],
    [4,'wing','pocket',-5,-3,7,8,-5,'plant','heel',168],
    [4.4,'low','low',1,7,8,0,0,'toe','plant',180]
  ] },
  { name:'Stomp and Soar', at:434.3, end:440.9, also:[441.9], group:2, notes:'Land low, pull twice on the turn, then kick a heel up and spring into a high V.', keys:[
    [0,'low','back',3,8,10],
    [.35,'back','back',0,17,24,0,0,'wide','wide'],
    [.61,'back','back',0,-16,17,0,0,'heel','heel'],
    [.78,'reach','reach',0,-4,13,0,0,'wide','wide'],
    [.94,'punch','punch',0,36,29,0,0,'wide','wide'],
    [1.14,'reach','reach',-3,23,24,-13,-4,'wide','toe',-11],
    ...times(2,1.31,.53,i => [
      [0,'punch','reach',-5,20,26,-17,-7,'wide','toe',-25-i*27],
      [.19,'guard','chest',-2,10,3,10,-2,'plant','in',-34-i*27],
      [.38,'hip','back',4,18,9,14,7,'toe','plant',-43-i*27]
    ]),
    [2.54,'high','wing',5,6,-3,8,7,'heel','plant',-81],
    [2.78,'out','low',7,10,2,3,9,[28,26,-22,-33,30],'plant',-85],
    [3.02,[-6,13,28],[-8,20,34],1,20,29,-13,-3,'in','plant',-73],
    [3.33,'hip','pocket',6,8,11,16,6,[31,32,11,0,33],'plant',-61],
    [3.64,'pocket','hip',-3,16,19,-6,-3,'wide','toe',-47],
    [4.01,'hip','hip',5,5,3,13,6,'knee','plant',-35],
    [4.33,'low','back',2,12,16,5,2,'tap','plant',-26],
    [4.63,'back','back',-3,21,22,-6,-3,'plant','back',-18],
    [4.91,'high','high',-6,-12,-4,-8,-8,'plant','heel',-9],
    [5.2,'up','up',-4,13,5,2,-4,'plant','toe'],
    [5.52,'goal','high',2,8,7,11,2,'toe','wide'],
    [5.82,'high','up',6,-5,-6,16,7,'knee','plant'],
    [6.12,'flex','out',3,9,4,7,4,'wide','wide'],
    [6.37,'back','low',0,17,18,0,0,'wide','wide'],
    [6.6,'low','low',0,8,9]
  ] },
  { name:'Shoulder Jabs', at:439.35, end:440.9, also:[447.35], group:2, role:'partner', notes:'Short counterstep with tight shoulder jabs and a low elbow swing.', keys:[
    [0,'guard','low',-3,8,9,-8,-4,'plant','toe'],
    [.17,'cross','back',5,15,19,21,9,'knee','plant'],
    [.34,'guard','chest',0,8,12,0,0,'in','in'],
    [.55,'back','cross',-6,16,21,-22,-9,'plant','knee'],
    [.74,'chest','guard',1,8,14,0,0,'in','in'],
    [.93,'cross','hip',5,11,14,19,6,'toe','wide'],
    [1.11,'scoop','back',2,18,25,10,3,'wide','wide'],
    [1.32,'back','scoop',-5,13,16,-17,-7,'wide','wide'],
    [1.55,'low','low',0,9,6]
  ] },
  { name:'Sky Spike', at:456.8, end:464.1, travel:2.4, notes:'Wave through the skip, wind up overhead, drive the arm down and rebound twice.', keys:[
    [0,'back',[23,105,12,.35,1],-5,6,3,-14,-5,'plant','heel'],
    [.3,'wing','goal',0,-3,6,-6,0,'in','tap'],
    [.58,'scoop','low',5,9,12,14,8,'heel','plant'],
    [.84,'pocket','back',1,4,7,7,1,'tap','toe'],
    ...times(2,1.1,.76,i => [
      [0,'wing','ear',-5,11,6,7,-7,'plant','heel'],
      [.22,'out','up',-6,-3,-6,-16,-11,'plant','knee'],
      [.45,'wing','cross',4,12,14,-22,7,'heel','plant'],
      [.61,'low',[-6,12,26],2,9,11,-10,2,'toe','plant']
    ]),
    [2.83,'low','low',0,7,6,0,0,'in','in'],
    [3.14,'back','back',0,15,14],
    [3.37,[58,43,23,.7,1],[58,43,23,.7,1],0,-6,-4,0,0,'wide','wide'],
    [3.64,'wing','wing',0,16,12,0,0,'wide','wide'],
    [3.91,'scoop','scoop',-4,12,8,8,-3,'plant','toe'],
    [4.13,'high','up',-7,1,-12,14,-8,'plant','knee'],
    [4.39,'guard','ear',-4,5,-5,11,-4,'plant','tap'],
    [4.62,'low','back',0,18,24,6,0,'plant','plant'],
    [4.95,'goal','goal',2,4,-9,17,4,'toe','plant'],
    [5.19,'wing',[29,101,-14],4,1,-12,22,6,'toe','plant'],
    [5.37,'back','punch',6,10,18,-18,9,'heel','plant'],
    [5.55,'back',[-4,13,31],6,21,49,-25,8,'heel','plant'],
    [5.76,'low','back',1,18,21,-9,3,'in','plant'],
    [5.94,'wing','wing',0,-13,3,3,0,'in','in'],
    [6.16,'low','pocket',0,17,18,0,0,'plant','plant'],
    [6.37,'wing','out',0,-8,4,0,0,'wide','wide'],
    [6.55,'low','low',0,16,19,0,0,'wide','wide'],
    [7.02,'back','low',-4,9,12,-14,-5,'plant','toe'],
    [7.3,'low','low',0,6,5]
  ] },
  { name:'Palm Up Pivot', at:464.37, end:469.97, notes:'Skip through a half turn, shuffle with a palm up, then continue around.', keys:[
    [0,'low','pocket',3,8,4,9,3,'toe','plant'],
    [.32,'chest','back',-4,5,8,14,-4,'plant','heel',14],
    [.64,'face','hip',2,10,6,19,5,'knee','plant',48],
    [.93,'guard','scoop',-4,6,0,26,-5,'plant','toe',104],
    [1.19,'low',[35,29,29,.7,1],3,14,7,9,4,'back','plant',153],
    ...times(4,1.43,.48,i => mirror(i,[
      [0,'low','scoop',6,9,4,-9,6,'toe','wide'],
      [.23,'pocket','scoop',0,16,12,9,-3,'in','plant']
    ]).map(([t,l,r,...p]) => [t,'low',[39,26+4*(i%2),29,.8,1],...p.slice(0,7),177+2*i])),
    [3.47,'wing','pocket',4,10,12,22,6,'toe','plant',209],
    [3.82,'low','wing',-5,7,5,20,-6,'plant','heel',257],
    [4.15,'back','wing',3,13,8,18,8,'cross','plant',312],
    [4.43,'wing','low',-2,9,5,10,-3,'plant','toe',357],
    [4.72,'scoop','back',4,11,9,13,5,'heel','plant',394],
    [5.01,'low','wing',-3,8,6,18,-5,'plant','toe',451],
    [5.3,'wing','pocket',4,12,9,15,5,'toe','plant',504],
    [5.6,'low','low',0,9,6,0,0,'wide','wide',540]
  ] },
  { name:'Pendulum Drop', at:469.97, end:476.6, notes:'Rock across a wide squat, turn in the knees, and let the arms swing under the torso.', keys:[
    ...times(9,0,.7,i => mirror(i,[
      [0,'wing',[-10,13,24],-8,16,12,-16,-12,'wide','wide'],
      [.19,'back','scoop',-5,21+(i%3)*2,19,-9,-8,[28,0,0,0,-8],[29,0,0,0,-13]],
      [.36,'low','low',0,13,9,0,0,'wide','wide'],
      [.53,'scoop','wing',5,10,6,13,7,'toe','wide']
    ])),
    [6.37,[-9,12,27],'wing',7,15,13,14,9,'wide','wide'],
    [6.63,'low','low',1,8,8,0,0,'in','in']
  ] },
  { name:'Waist Sweep', at:476.6, end:480.5, notes:'Close the shoes, step out and sweep both wrists past the belt together.', keys:[
    ...times(5,0,.75,i => mirror(i,[
      [0,'low','low',0,10,12,0,0,'in','in'],
      [.19,'pocket','scoop',3,5,9,-10,4,[29,9,5,0,20],'plant'],
      [.37,'wing',[-16,16,20],-7,15,12,-19,-12,'wide','plant'],
      [.57,'back','pocket',-4,9,7,-11,-5,'plant','toe']
    ])),
    [3.9,'low','low',0,8,6,0,0,'in','in']
  ] },
  { name:'Hinged Heels', at:480.5, end:489.2, sideTravel:.85, notes:'Switch between toe and heel, cross high at the ankles and draw a heel behind.', keys:[
    ...times(18,0,.465,i => mirror(i,[
      [0,i%4===0?'wing':'back','scoop',5,11,17,-14,7,'tap','back'],
      [.125,'low','pocket',2,14,19,-5,3,[10,0,9,-18,17],[9,8,-14,-30,0]],
      [.25,'scoop','back',-5,6,10,14,-6,'plant','heel'],
      [.37,'pocket','low',-4,10,15,10,-5,'toe',i%3===1?'cross':[-1,7,12,7]]
    ])),
    [8.39,'wing','scoop',4,13,12,-13,6,'tap','plant'],
    [8.7,'low','low',0,8,7]
  ] },
  { name:'Boxer Bounce', at:494.54, end:496.18, also:[491.7], notes:'Fast bouncing guard with a compact jab on the turn.', keys:[
    ...times(4,0,.34,i => [
      [0,'guard',i===2?'punch':'guard',3,12,12,i===2?-21:7,5,'toe','plant',i*17],
      [.17,'chest','guard',-3,-2,7,-7,-5,'plant','toe',i*17+8]
    ]),
    [1.38,'guard','chest',4,12,13,9,4,'toe','plant',69],
    [1.64,'pocket','hip',0,8,7,0,0,'plant','plant',82]
  ] },
  { name:'Air Piston', at:492.7, end:494.5, notes:'Pin one forearm across the chest and punch out five times.', keys:[
    ...times(5,0,.36,i => [
      [0,'cross','guard',-4,16,11,13,-6,'wide','toe'],
      [.16,'cross',[55,82,24,.45],4,6,-5,-12,8,'toe','wide'],
      [.28,'cross','flex',2,10,2,-4,3,'plant','wide']
    ]),
    [1.8,'chest','guard',-2,13,9,5,-3,'wide','plant']
  ] },
  { name:'Wide Drop', at:496.55, end:498.1, notes:'Lunge low with the arms spread and spring back.', keys:[
    [0,'hip','low',-3,8,5,-9,-3,'plant','toe'],
    [.27,'wing','wing',-7,18,23,-13,-9,'wide','wide'],
    [.52,'out','out',-12,33,31,-16,-14,[36,0,4,0,24],'wide'],
    [.76,'back','back',-5,26,26,-9,-7,'wide','wide'],
    [1.01,'out','goal',0,-11,1,0,0,'in','in'],
    [1.26,'wing','wing',4,16,10,7,4,'plant','wide'],
    [1.55,'low','low',0,7,6]
  ] },
  { name:'Ear Windup', at:499.47, end:502.47, notes:'Wind a fist around the ear on each toe bounce, then drape it over the head.', keys:[
    ...times(6,0,.4,i => [
      [0,'pocket','ear',3,9,6,12,7,'toe','plant'],
      [.11,'low','goal',1,5,-4,8,2,'plant','plant'],
      [.22,'back',[36,98,12,.5],-4,8,-2,-8,-5,'plant','toe'],
      [.32,'low',[18,80,27,.8],-1,14,7,-11,-3,'plant','plant']
    ]),
    [2.46,'wing','head',-4,7,0,-12,-7,'plant','toe'],
    [2.69,'low',[-10,86,11,.9],-6,11,8,-19,-10,'wide','toe'],
    [3,'low','guard',0,8,6]
  ] },
  { name:'Crown Taps', at:511.4, end:513.83, group:3, notes:'Touch the crown and fling both arms wide on bouncing heels.', keys:[
    ...times(3,0,.79,i => [
      [0,'wing','wing',0,15,15,0,0,'wide','wide'],
      [.17,'flex','flex',2,8,8,7,3,'toe','plant'],
      [.35,[8,87,5,.95,1],[8,87,5,.95,1],0,-2,3,0,0,'in','in'],
      [.5,'head','head',-2,9,10,-6,-3,'plant','toe'],
      [.66,'out','out',0,12,13,0,0,'wide','wide']
    ]),
    [2.43,'low','low',0,9,9]
  ] },
  { name:'Back to Back', at:515.12, end:516.5, group:2, notes:'Hinge forward with a heel up, pop upright and open the arms.', keys:[
    [0,'low','hip',0,9,8,0,0,'in','in'],
    [.19,'wing','wing',-4,14,23,-7,-4,'plant','toe'],
    [.41,'back','back',-6,17,50,-13,-7,'plant',[18,36,-39,-42]],
    [.59,'back','wing',-5,15,45,-8,-6,'plant','heel'],
    [.8,'scoop','scoop',0,21,23,0,0,'in','in'],
    [1.04,'out','out',0,-7,-7,0,0,'wide','wide'],
    [1.24,'wing','wing',0,13,7,0,0,'wide','wide'],
    [1.38,'low','low',0,8,6]
  ] },
  { name:'Clap and Curl', at:521.47, end:526.2, group:4, also:[496.4,517.7], notes:'Clap to one side and curl both wrists in over high elbows.', keys:[
    [0,'wing','wing',0,9,8],
    [.24,[29,53,40],[-22,55,30],-4,13,15,-16,-7,'wide','toe'],
    [.47,[24,56,40,.5,1],[-20,56,40,.6,1],-6,8,9,-18,-9,'wide','toe'],
    [.69,'out','cross',-3,12,12,-11,-4,'plant','toe'],
    [.94,'low','low',1,16,16,0,2],
    ...times(4,1.18,.73,i => mirror(i,[
      [0,'out','out',4,8,6,8,5,'toe','wide'],
      [.18,'goal','goal',2,4,-4,4,3,'plant','plant'],
      [.32,[29,79,9,1],[29,79,9,1],0,7,1,0,0,'plant','plant'],
      [.48,'flex','flex',-3,10,7,-7,-4,'wide','toe'],
      [.61,'wing','wing',-5,15,12,-11,-6,'wide','toe']
    ])),
    [4.19,'out','out',4,9,4,8,5,'toe','wide'],
    [4.47,'back','back',0,15,16,0,0,'wide','wide'],
    [4.73,'low','low',0,8,7]
  ] },
  { name:'One Arm Shimmy', at:548.4, end:551.2, notes:'Raise one hand and shake the hips quickly under a steady shoulder.', keys:[
    [0,'pocket','guard',-4,8,9,-14,-7,'wide','plant'],
    [.39,'low','up',-3,10,0,-8,-5,'wide','wide'],
    ...times(9,.57,.185,i => [
      [0,'hip',i%3===1?'high':'up',i%2?-8:8,11+i%2*3,3,i%2?10:-10,i%2?5:-5,'wide','wide']
    ]),
    [2.3,'wing','goal',4,12,8,12,4,'toe','wide'],
    [2.52,'low','wing',0,9,8,7,0,'in','plant'],
    [2.8,'low','low',0,6,6]
  ] },
  { name:'Circle Heel Digs', at:552.73, end:556.67, group:4, notes:'Dip toward the center, swing the arms back and scoop over alternating heel digs.', keys:[
    ...times(8,0,.465,i => mirror(i,[
      [0,'back','back',5,15,32,-7,6,'heel','plant'],
      [.135,'low','pocket',4,9,25,-2,4,[12,16,11,0],'toe'],
      [.26,'scoop',[-7,13,30],1,20,42,-14,-4,'tap','plant'],
      [.37,'pocket','low',-4,17,35,-9,-6,'plant','toe']
    ])),
    [3.77,'back','back',3,14,28,3,4,'in','plant'],
    [3.94,'low','low',0,9,13]
  ] },
  { name:'Scoop and Taste', at:558.75, end:563.45, group:4, notes:'Scoop low and lift the hand to the mouth. The center of the huddle is partly obscured.', keys:[
    [0,'low','low',0,13,20,0,0,'wide','wide'],
    ...times(4,.2,1.03,i => [
      [0,'scoop','scoop',-3,22,41,-7,-5,'wide','wide'],
      [.21,'pocket',[-3,23,39,.6],-5,18,33,-16,-9,'wide','toe'],
      [.43,'scoop','face',-1,12,19,-9,-4,'wide','plant'],
      [.64,'pocket','guard',3,16,23,7,4,'toe','wide'],
      [.86,'low','reach',1,19,34,9,3,'plant','wide']
    ]),
    [4.41,'low','pocket',-2,16,28,-7,-2,'wide','wide'],
    [4.7,'low','low',0,8,11]
  ] },
  { name:'Salsa Salute', at:573.32, end:579.38, notes:'Snap the hips against alternating bent arms, pause, touch the lips and look skyward.', keys:[
    [0,'out','out',0,8,3,0,0,'wide','wide'],
    ...times(11,.19,.397,i => mirror(i,[
      [0,'guard','hip',8,11,i<4?-7:i<8?11:2,-17,-7,'toe','wide'],
      [.17,'flex','scoop',3,6,i<4?-4:i<8?8:1,-9,-3,'plant','plant'],
      [.29,'wing','wing',-2,9,i<4?-5:i<8?10:2,7,3,'wide','toe']
    ])),
    [4.62,'wing','low',0,5,-10,0,0,'plant','plant'],
    [4.99,'low','chest',-1,4,-9,-5,-1],
    [5.29,'pocket',[6,68,24,.5,1],-2,7,-6,-9,-2],
    [5.53,'goal','high',0,4,-11],
    [5.8,'up','up',0,2,-13,0,0,'toe','toe'],
    [6.06,'high','high',0,6,-8]
  ] },
  { name:'Hip Reel', at:587.25, end:590.85, notes:'Anchor a hand at the hip, cast the other arm, and reel it in over a deep squat.', keys:[
    ...times(2,0,1.88,i => [
      [0,'hip','hip',-5,8,0,-6,-8,'plant','in'],
      [.25,'hip','out',-5,13,5,9,-7,'plant',[33,11,9,1,23]],
      [.49,'hip','high',6,25,12,16,8,'wide',[36,0,3,0,28]],
      [.71,'hip','head',8,31,16,8,13,'wide',[36,0,3,0,28]],
      [.96,'hip','cross',-2,19,9,-17,-3,'wide','wide'],
      [1.21,'hip','hip',-8,9,-5,-11,-12,'wide','toe'],
      [1.62,'hip','hip',-8,8,-3,-10,-11,'wide','toe']
    ]),
    [3.6,'hip','low',-3,8,1,-4,-5,'plant','toe']
  ] },
  { name:'High Hand Windmill', at:603.87, end:609.38, also:[598.87], group:2, notes:'Hold the right hand high and windmill the other arm over a squat bounce.', keys:[
    ...times(4,0,.59,i => [
      [0,'scoop','high',-6,19,-6,-15,-9,'wide','wide'],
      [.15,'punch',[63,79,12],-4,12,-12,-4,-5,'wide','toe'],
      [.32,'reach','out',4,21,-5,13,6,'wide','wide'],
      [.46,'back','high',2,13,-7,5,3,'toe','wide']
    ]),
    [2.46,'wing','flex',-4,15,2,-14,-7,'wide','wide'],
    [2.66,'guard','cross',-6,22,14,-19,-9,'wide','toe'],
    [2.86,'high',[-6,22,33],0,9,-6,6,-1,'plant','plant'],
    [3.06,'out','wing',5,15,-10,21,8,'toe','wide'],
    [3.28,'cross','guard',3,23,11,13,6,'wide','wide'],
    [3.52,'scoop','goal',-1,17,4,-4,-1,'wide','wide'],
    ...times(3,3.71,.55,i => [
      [0,'wing','high',-6,12,-10,-15,-8,'wide','toe'],
      [.21,'punch','out',2,20,-5,9,4,'wide','wide'],
      [.39,'scoop','goal',5,14,-7,13,7,'toe','wide']
    ]),
    [5.51,'low','wing',0,9,5,0,0,'wide','wide']
  ] },
  { name:'Counter Windmill', at:603.87, end:609.38, also:[599.85], group:2, role:'partner', notes:'Answer the high hand with looping jabs over a broad stance.', keys:[
    ...times(9,0,.585,i => [
      [0,'wing','guard',4,22,11,13,7,'toe','wide'],
      [.16,'high',i%3?'punch':[33,81,43],-1,15,2,-10,-2,'wide','wide'],
      [.31,'out','reach',-6,23,6,-19,-10,'wide','toe'],
      [.45,'flex','pocket',-2,17,-5,-4,-4,'wide','wide']
    ]),
    [5.28,'goal','guard',4,18,8,13,6,'toe','wide'],
    [5.51,'wing','low',0,9,6,0,0,'wide','wide']
  ] },
  { name:'Palms and Point', at:609.47, end:612.86, group:2, notes:'Show both palms, slice across eye level and roll the arms into a point.', keys:[
    [0,'wing','wing',0,8,4],
    [.32,[42,78,17,.6,1],[42,78,17,.6,1],1,6,-3,7,3],
    [.67,[47,89,10,.7,1],[47,89,10,.7,1],-3,4,-8,-4,-4],
    [1.04,'goal','goal',0,7,-5],
    [1.39,[7,71,31,.8,1],'guard',4,9,6,14,7],
    [1.67,[-9,70,29,.8,1],'chest',3,10,8,22,6],
    [1.93,'face','guard',0,7,0,3,1],
    [2.16,'cross',[8,32,24,1],-3,9,7,-9,-4],
    [2.42,[3,35,25,1],'cross',1,8,3,5,3],
    [2.68,'chest',[3,49,40],-3,11,8,-12,-4],
    [2.92,'guard','guard',-1,7,3,-6,-1],
    [3.18,[41,62,47,.3,1],'chest',4,6,-3,19,6,'toe','plant'],
    [3.39,'reach','hip',2,9,5,9,3]
  ] },
  { name:'Shrug Reply', at:612.93, end:616.25, group:2, role:'partner', also:[629.1,641.2], notes:'Pop the chest back, float the hands over the shoulders, then spread both arms.', keys:[
    [0,'out','wing',-5,9,-4,-12,-9,'wide','toe'],
    [.27,'ear','flex',4,12,-8,15,7,'toe','wide'],
    [.54,'flex','ear',-5,8,5,-14,-9,'wide','toe'],
    [.85,'goal','goal',0,5,-10,0,0,'wide','wide'],
    [1.19,'guard','guard',0,11,4],
    [1.49,'reach','reach',-3,14,11,-14,-7,'plant','toe'],
    [1.75,[28,51,22,1],[28,51,22,1],5,8,-12,15,10,'toe','wide'],
    [1.99,'back','back',4,7,-14,11,8,'plant','wide'],
    [2.21,'wing','wing',-2,13,4,-7,-5,'wide','wide'],
    [2.5,'low','out',-5,9,-6,-13,-11,'wide','toe'],
    [2.91,'out','flex',4,8,-10,14,8,'toe','wide'],
    [3.32,'flex','out',0,7,-6,0,0,'wide','wide']
  ] },
  { name:'Diagonal Dab', at:617.42, end:618.23, group:2, role:'partner', notes:'Punch a high diagonal and tuck into the opposite elbow.', keys:[
    [0,'guard','wing',0,9,5],
    [.18,'dab',[67,77,13,.3,1],-4,12,18,-13,-15,'wide','plant'],
    [.43,[-5,63,23,1],[70,76,11,.25,1],-6,14,23,-18,-20,'wide','toe'],
    [.63,'dab','high',-5,11,16,-13,-15,'wide','plant'],
    [.81,'guard','wing',0,8,6]
  ] },
  { name:'Wrist Wave', at:618.75, end:623.73, group:2, notes:'Lead with a loose wrist, clap high, then shrug and snap the forearms apart.', keys:[
    [0,'pocket','low',0,9,8],
    [.28,[43,50,29,.55,1],'hip',-4,8,3,-8,-6],
    [.56,[71,45,8,.4,1],'low',-6,6,-4,-12,-9,'wide','toe'],
    [.81,[49,30,29,.5,1],'hip',-2,11,7,-6,-2],
    [1.07,'low','scoop',3,8,0,9,5],
    [1.31,'reach','cross',-3,11,6,-9,-4],
    [1.58,'clap','clap',0,8,2],
    [1.83,[4,68,31,.55,1],[4,68,31,.55,1],0,6,-4],
    [2.1,[23,54,31,1],[23,54,31,1],0,10,-8],
    [2.4,'hip','hip',0,7,-6],
    [2.65,'low','low',0,7,1],
    [2.98,'low','low',0,9,4],
    [3.24,[26,25,15,1],[26,25,15,1],0,7,-5],
    [3.5,'cross','cross',4,11,4,15,6,'toe','plant'],
    [3.79,'chest','guard',4,9,2,21,9,'toe','wide'],
    [4.05,'guard','high',2,8,-7,12,5,'plant','wide'],
    [4.29,'cross',[50,66,42,.4,1],-4,10,1,-15,-5,'wide','plant'],
    [4.54,'scoop',[12,36,22,1],4,15,19,13,9,'toe','wide'],
    [4.82,'pocket','pocket',0,16,22],
    [4.98,'low','low',0,9,9]
  ] },
  { name:'Crossed Pistons', at:623.83, end:627.23, group:2, role:'partner', notes:'Brush the ear, wind the forearms together and punch down and across.', keys:[
    [0,'hip','wing',-3,9,6,-8,-4],
    [.25,'guard','ear',4,11,-6,14,8,'toe','wide'],
    [.5,'chest','goal',2,8,-4,9,4],
    [.73,'hip','guard',-3,12,6,-13,-7],
    [.95,'cross','cross',0,14,11],
    [1.14,[5,25,43],[5,25,43],0,17,17],
    [1.37,'cross','guard',4,10,5,21,8,'toe','wide'],
    [1.59,[-16,47,38],[38,46,46],7,13,8,28,12,'toe','wide'],
    [1.81,'cross','chest',4,9,0,16,6],
    [2.07,[-8,35,38],[35,34,44],6,14,10,24,8,'toe','wide'],
    [2.31,'chest','cross',-2,9,5,-11,-5],
    [2.51,[5,21,39],[5,21,39],-2,16,16,-7,-5],
    [2.72,'hip','hip',2,9,3,12,4],
    [2.98,'cross','high',4,6,-7,16,9],
    [3.19,'scoop','chest',-2,11,7,-6,-4],
    [3.4,'pocket','pocket',0,9,9]
  ] },
  { name:'Roll and Flutter', at:630.93, end:634.8, group:2, notes:'Drop a chest roll toward the knees, lift it again and finish with a fluttering wrist.', keys:[
    ...roll(2,0,.44),
    [.95,'pocket','low',0,14,23],
    [1.25,'low','hip',4,17,28,11,8,'toe','plant'],
    [1.49,'low','pocket',0,16,29],
    [1.72,'chest','hip',-3,11,13,-13,-6],
    [1.94,'scoop','cross',-3,8,3,-15,-6],
    [2.23,'cross','scoop',2,11,7,13,4],
    [2.54,'chest','guard',0,8,3],
    [2.8,'flex','guard',-3,7,-4,-8,-6],
    [3.03,[50,46,30,.7,1],'pocket',-4,9,6,-13,-7],
    [3.26,[40,66,27,.7,1],'low',-5,6,-2,-13,-9],
    [3.49,'out','low',-4,10,6,-11,-7],
    [3.67,[44,53,25,.7,1],'pocket',-2,9,3,-7,-4],
    [3.87,'wing','low',0,8,6]
  ] },
  { name:'Overhead Answer', at:634.8, end:638.13, group:2, role:'partner', also:[639.33], notes:'Rock across the waist, brush the crown and sweep a forearm in front of the eyes.', keys:[
    [0,'pocket','guard',-3,9,4,-9,-5],
    [.33,'hip','cross',-5,11,8,-17,-8],
    [.59,'hip','out',4,7,-5,16,8],
    [.87,'scoop','guard',0,10,5],
    [1.12,'cross','punch',4,13,10,18,8],
    [1.31,'cross','hip',4,9,4,13,6],
    [1.58,'hip','out',-4,8,-5,-12,-7],
    [1.89,'pocket','head',-5,10,-9,-14,-12],
    [2.29,'hip','head',0,9,-4],
    [2.57,'chest','high',4,7,-6,15,7],
    [2.81,'cross','dab',-4,13,9,-14,-9],
    [3.02,'cross','out',4,9,-1,16,7],
    [3.33,'guard','chest',0,8,3]
  ] },
  { name:'Double Applause', at:642, end:643.07, group:2, notes:'Two quick claps with a tilt of the shoulders.', keys:[
    [0,'hip','hip',4,8,2,9,8],
    [.19,'guard','guard',3,7,-4,6,6],
    [.35,'clap','clap',2,9,4,5,4],
    [.49,[20,49,33,.5,1],[20,49,33,.5,1],1,7,0,2,2],
    [.66,'clap','clap',0,9,3],
    [.83,'guard','chest',2,7,-3,7,6],
    [1.07,'low','low',3,8,-4,7,6]
  ] },
  { name:'Kick to Balance', at:645, end:651.4, special:'handstand', notes:'Kick the left leg up first, straddle, hold a straight handstand and drop into a sweeping finish.', keys:[
    [0,'low','hip',0,8,7],
    [.3,'low','ear',-4,12,21,-6,-7,'plant','toe'],
    [.5,'reach','reach',0,21,48],
    [.63,'reach','reach',0,31,60,0,0,'toe','plant'],
    [3.47,[24,10,34,.3,1],'back',-4,22,52,13,-8,'plant','toe'],
    [3.67,'hip','low',0,9,20,0,0,'in','in'],
    [3.85,'pocket','pocket',0,12,14,0,0,'in','in'],
    [4.03,'wing','low',0,-4,0,0,0,'wide','wide'],
    [4.24,[57,28,18,.3,1],'wing',1,14,-9,-5,3,'wide','wide'],
    [4.57,'wing','out',4,19,-11,12,6,'wide','wide'],
    [4.81,'wing',[72,62,2,.3,1],-2,18,-9,13,-4,'wide','wide'],
    [5.1,'low','high',-6,14,-6,3,-10,'wide','wide'],
    [5.36,'low','punch',-3,13,5,-19,-6,'wide','wide'],
    [5.65,'scoop',[-9,20,30],1,16,12,-16,3,'wide','wide'],
    [5.89,'wing',[-2,7,25],4,18,17,-6,7,'wide','wide'],
    [6.11,'out','low',6,15,19,8,9,'wide','wide'],
    [6.4,'low','low',1,12,14,0,0,'wide','wide']
  ] },
  { name:'Low Knee Run', at:657.65, end:662.3, notes:'Work fast knees under a tilted torso, sink into a wide squat, scoop and point.', keys:[
    [0,'flex','low',7,19,18,12,15,'wide','wide'],
    [.24,'ear',[39,1,16],8,22,22,16,19,'toe','wide'],
    ...times(6,.43,.235,i => [
      [0,i%2?'ear':'flex',[36,3,18],i%2?2:8,18,18,13,16,i%2?'plant':[19,25,14],i%2?[17,22,8]:'plant',i*6],
      [.13,'guard','low',5,23,24,9,14,'plant','plant',i*6+4]
    ]),
    [1.94,'ear','low',5,29,27,18,12,'wide','wide',49],
    [2.2,'guard','scoop',0,22,15,14,5,'wide','wide',64],
    [2.43,'hip','chest',-4,27,22,-11,-5,'wide','wide',75],
    [2.7,'back','punch',-5,18,8,-17,-7,'wide','wide',82],
    [2.94,'wing','reach',1,28,23,-6,2,'wide','wide',74],
    [3.15,'hip','scoop',6,33,30,9,11,'wide','wide',63],
    [3.37,'back','guard',3,20,11,17,6,'wide','wide',53],
    [3.59,'wing','high',-4,8,-6,-9,-7,'wide','toe',41],
    [3.92,'low','wing',-2,13,9,-6,-2,'wide','plant',29],
    [4.24,'back','low',3,7,5,8,4,'toe','plant',14],
    [4.65,'low','low',0,8,6]
  ] },
  { name:'Skip and Cross', at:671.43, end:674.62, travel:1.5, notes:'Lean away, lift the knee and cross the feet in a pair of light hops.', keys:[
    [0,'guard','back',-2,9,-9,-5,-7,'tap','back'],
    [.24,'scoop','back',4,11,-11,12,5,'knee','plant'],
    [.42,'guard','low',1,-5,-8,14,7,'tap','toe',21],
    [.68,'wing','hip',-6,10,-3,17,-6,'plant','knee',39],
    [.89,'wing','back',-4,6,4,6,-4,'plant','tap',53],
    [1.17,'low','hip',1,10,6,4,1,'toe','plant',68],
    ...times(2,1.4,.84,i => [
      [0,'low','low',0,9,8,3,1,'plant','plant',72],
      [.2,'wing','low',4,6,4,12,6,'cross','plant',81],
      [.4,'back','wing',0,-4,5,0,0,'in','in',86],
      [.61,'wing','low',-3,12,10,-7,-4,'plant','toe',89]
    ]),
    [3.19,'low','low',0,8,6,0,0,'plant','plant',90]
  ] },
  { name:'Pocket Slaps', at:675.72, end:680.94, notes:'Roll the hips out to the side, tap the back pockets and snap the elbows up.', keys:[
    [0,'low','low',0,7,4],
    ...times(4,.23,1.02,i => [
      [0,[13,1,-14,.5,1],'low',7,14,-6,16,8,[29,5,6,-14,31],'wide'],
      [.18,[36,6,-16,.5,1],'low',6,11,0,9,5,'wide','wide'],
      [.34,[28,24,-11,1,1],[11,3,-13,.5,1],0,8,4,-5,-2,'wide','wide'],
      [.54,'low',[36,4,-9,.5,1],-7,14,-4,-17,-9,'wide',[29,4,4,-12,28]],
      [.73,[11,2,-12,.5,1],[30,27,-9,1,1],-5,10,2,-9,-5,'wide','wide'],
      [.88,'low','wing',1,7,5,6,2,'wide','wide']
    ]),
    [4.42,'pocket','wing',5,10,2,13,8,'toe','wide'],
    [4.69,'low','hip',-3,13,7,-8,-4,'wide','plant'],
    [5.01,'pocket','low',2,8,2,4,3,'plant','plant'],
    [5.22,'pocket','guard',0,6,0]
  ] },
  { name:'Knee Dial', at:680.94, end:685.44, notes:'Keep one hand low, tap the other to the ear and lift the same bent knee five times.', keys:[
    [0,'pocket','guard',0,7,3],
    ...times(5,.14,.866,i => [
      [0,[5,2,22],'ear',0,6,-3,6,-3,'plant','plant'],
      [.24,[5,2,22],'goal',4,10,-6,-9,-8,[23,7,2,-15,22],'plant'],
      [.47,[4,1,20],'ear',7,14,-9,-17,-13,[33,19+i*2,4,-20,39],'plant'],
      [.61,[5,2,22],'ear',7,11,-7,-13,-9,[30,11,6,-19,31],'plant'],
      [.75,'pocket','head',2,7,-3,-4,-3,'toe','plant']
    ]),
    [4.5,'hip','guard',0,9,5]
  ] },
  { name:'Rib Bounce', at:685.44, end:690.23, notes:'Bounce both elbows at the ribs, thread one heel behind and walk it out.', keys:[
    [0,'hip','guard',0,9,5],
    ...times(3,.14,.84,i => [
      [0,'pocket','pocket',-4,13,21,-11,-9,'wide','plant'],
      [.22,[17,24,20,1],[17,24,20,1],-2,11,12,-6,-4,'wide','plant'],
      [.42,'chest','chest',2,5,-7,9,4,'plant','plant'],
      [.63,[15,42,20,1],[15,42,20,1],4,8,-5,15,8,'toe','plant']
    ]),
    [2.71,'low','chest',4,8,-6,14,5,'toe','plant'],
    [2.97,'wing','guard',6,6,-8,19,9,[0,26,-21,-33,14],'plant'],
    [3.19,'low','hip',6,10,-4,16,7,[25,27,9,-17,32],'plant'],
    [3.37,'low','pocket',2,7,3,6,2,'tap','plant'],
    [3.61,[16,0,-9],'scoop',-4,9,8,-14,-5,'wide','toe'],
    [3.93,'wing','guard',-2,8,3,-7,-3,'plant','back'],
    [4.28,'wing','wing',3,8,5,9,5,'toe','plant'],
    [4.79,'low','guard',0,6,3]
  ] },
  { name:'Clap Takeoff', at:691.43, end:696.42, notes:'Tight claps and heel bounces open into two wide jumps and a crossing step.', keys:[
    [0,'hip','guard',1,6,5],
    ...times(4,.16,.745,i => [
      [0,'guard','guard',2,8,6,7,4,'toe','plant'],
      [.19,'clap','clap',0,4,1,0,0,'in','in'],
      [.36,[22,48,28,.7,1],[22,48,28,.7,1],-3,9,5,-8,-4,'plant','toe'],
      [.52,'clap','clap',0,4,0,0,0,'in','in'],
      [.65,'chest','chest',1,7,4,4,2,'in','in']
    ]),
    [3.27,'guard','guard',0,14,11,0,0,'in','in'],
    [3.48,'out','out',0,-9,-3,0,0,'in','in'],
    [3.72,'goal','goal',1,12,5,6,3,'in','in'],
    [3.95,'out','out',-2,-7,-4,-7,-4,'in','in'],
    [4.19,'high','out',-5,8,1,-9,-7,'plant','knee'],
    [4.46,'low','low',1,12,9,6,2,'cross','plant'],
    [4.71,'wing','out',-6,-4,4,13,-8,'plant','knee',19],
    [4.99,'low','wing',0,9,7,5,1,'toe','plant',36]
  ] },
  { name:'Heel Turn Exit', at:696.42, end:700.21, travel:1, notes:'Hook the raised heel, step across, and rock out into a turning exit.', keys:[
    [0,'low','wing',0,9,7,5,1,'toe','plant'],
    [.21,'low','low',-4,8,6,-8,-4,'plant','cross'],
    [.43,'back','low',-6,6,8,-17,-9,'plant','heel'],
    [.69,'low','pocket',3,9,9,14,5,'toe','tap'],
    [.94,'back','low',-2,7,4,3,-3,'plant','toe'],
    [1.24,'hip','low',4,9,7,12,6,'cross','plant'],
    [1.59,'wing','hip',1,8,3,3,2,'plant','plant'],
    [1.98,'low','pocket',-3,10,7,-11,-5,'wide','toe'],
    [2.31,'pocket','low',4,12,4,13,6,'toe','wide'],
    [2.65,'hip','hip',-4,11,8,-7,-5,'wide','toe'],
    [2.95,'low','pocket',1,8,3,14,3,'in','plant',22],
    [3.25,'low','low',-4,10,7,21,-5,'plant','toe',53],
    [3.54,'pocket','low',4,8,5,14,4,'toe','plant',84],
    [3.79,'low','low',0,6,5,0,0,'plant','plant',103]
  ] },
  { name:'Hammer Down', at:709.4, end:715.23, notes:'Draw the hands to the chin, hammer down three times, pause and repeat twice.', keys:[
    [0,'clap','clap',0,9,4],
    [.31,'face','face',0,6,-3],
    [.52,'chest','ear',3,11,12,15,6,'toe','wide'],
    [.79,'scoop','reach',0,34,51,-13,-4,'wide','wide'],
    [1.1,'scoop','guard',-3,21,33,-9,-5,'wide','wide'],
    ...times(2,1.29,.87,i => [
      [0,'clap','clap',1,10,7,6,2,'wide','wide'],
      [.21,'chest','ear',3,7,2,15,5,'wide','wide'],
      [.37,'chest','punch',0,17,31,-9,-2,'wide','wide'],
      [.55,'scoop',[-7,13,31],-4,25,43,-17,-7,'wide','wide'],
      [.72,'reach','guard',-2,15,23,-8,-4,'wide','wide']
    ]),
    [3.11,'clap','clap',0,9,6],
    [3.44,'reach','low',3,7,4,11,4,'toe','plant'],
    [3.68,[41,37,24,.7,1],[41,38,23,.7,1],0,9,-4],
    ...times(2,3.84,1.09,i => [
      [0,'chest','goal',3,13,4,18,6,'wide','wide'],
      [.2,'scoop','punch',0,24,32,-9,-2,'wide','wide'],
      [.36,'scoop',[-7,13,30],-3,29,44,-17,-6,'wide','wide'],
      [.58,'reach','guard',1,16,17,3,2,'wide','wide'],
      [.79,i?'low':'clap',i?'back':'clap',0,8,5,0,0,'plant','back']
    ]),
    [5.83,'low','low',0,7,3]
  ] },
  { name:'Heel Skip Pivot', at:723, end:731.32, travel:3.35, notes:'Take light heel steps, pop the forearms and flick a knee on the pivot.', keys:[
    ...times(8,0,.54,i => mirror(i,[
      [0,'low','pocket',4,8,5,-9,5,'tap','plant'],
      [.17,'back','scoop',2,-2,3,-14,3,'in','toe'],
      [.35,'pocket','guard',-4,10,11,-8,-4,'plant','heel']
    ])),
    [4.38,'guard','guard',-3,9,-4,-6,-3,'plant','toe'],
    [4.71,'back','low',2,13,19,8,6,'toe','plant',18],
    [5.04,'wing','wing',0,-3,5,15,1,'in','in',56],
    [5.35,'low','back',-4,9,7,12,-5,'plant','toe',84],
    [5.65,'pocket','low',3,8,9,9,4,'toe','plant',105],
    [6.09,'back','low',-4,11,16,6,-4,'tap','plant',109],
    [6.39,'low','back',3,14,22,12,6,'toe','plant',115],
    [6.69,'back','back',6,-4,15,9,8,'knee','plant',122],
    [6.98,'low','low',1,9,8,6,2,'tap','toe',131],
    [7.27,'wing','low',-3,8,6,17,-4,'plant','heel',154],
    [7.61,'low','wing',1,11,9,12,4,'toe','plant',174],
    [7.96,'pocket','low',4,7,4,6,5,'tap','plant',180],
    [8.32,'low','low',0,7,4,0,0,'plant','plant',180]
  ] },
  { name:'Passing Knees', at:731.32, end:733.83, role:'partner', group:2, travel:1.4, notes:'Spring up on alternating high knees and stride past.', keys:[
    ...times(3,0,.67,i => mirror(i,[
      [0,'back','guard',5,8,6,-14,7,'knee','plant'],
      [.21,'hip','chest',2,-5,3,-6,2,[15,17,22,8],'toe'],
      [.4,'pocket','low',-4,14,11,11,-5,'plant','toe'],
      [.54,'guard','back',-5,8,7,13,-6,'plant','heel']
    ])),
    [2.1,'guard','back',-4,9,7,13,-5,'plant','tap'],
    [2.33,'pocket','low',3,8,5,-9,4,'toe','plant'],
    [2.51,'low','low',0,6,4]
  ] },
  { name:'Line Cross', at:736.92, end:740.89, sideTravel:.93, notes:'Cross one shoe beyond the other in a tight line, then kick a heel up behind.', keys:[
    ...times(5,0,.705,i => mirror(i,[
      [0,'low','pocket',4,9,6,-11,5,'toe','plant'],
      [.21,'wing','low',5,6,3,-15,8,[-5,8,18,8],'plant'],
      [.39,'wing','back',1,12,11,-6,3,'cross','back'],
      [.55,'low','wing',-3,8,5,8,-5,'plant','toe']
    ])),
    [3.59,'low','wing',-4,8,4,13,-5,'plant','heel'],
    [3.97,'low','low',0,7,4]
  ] },
  { name:'Squat Standoff', at:750.13, end:756.42, group:2, notes:'Sit low with hands beside the knees, pause at the bottom and rise upright.', keys:[
    ...times(3,0,1.72,i => [
      [0,'low','low',0,7,4,0,0,'wide','wide'],
      [.23,'pocket','pocket',0,17,19,0,0,'wide','wide'],
      [.52,[28,2,16],[28,2,16],0,32,29,0,0,'wide','wide'],
      [.76,[30,3,16],[30,3,16],0,34,32,0,0,'wide','wide'],
      [1.07,'low','low',0,13,12,0,0,'wide','wide'],
      [1.35,'low','low',0,5,1,0,0,'wide','wide']
    ]),
    [5.31,'pocket','pocket',0,19,17,0,0,'wide','wide'],
    [5.64,'low','low',0,31,30,0,0,'wide','wide'],
    [5.99,'low','low',0,28,25,0,0,'wide','wide'],
    [6.29,'wing','wing',0,14,9,0,0,'wide','wide']
  ] },
  { name:'Side Kick Feint', at:756.42, end:763.4, group:2, notes:'Rise with elbows out, drop, rebound, then balance through a right side kick and spread the hands.', keys:[
    [0,'wing','wing',0,14,9,0,0,'wide','wide'],
    [.32,'out','out',0,4,-3,0,0,'wide','wide'],
    [.65,'flex','flex',0,6,-5,0,0,'wide','wide'],
    [.91,'out','out',0,13,9,0,0,'wide','wide'],
    [1.21,'wing','wing',0,31,27,0,0,'wide','wide'],
    [1.56,'low','low',0,35,33,0,0,'wide','wide'],
    [1.85,'pocket','pocket',0,23,21,0,0,'wide','wide'],
    [2.2,'wing','wing',0,11,8,0,0,'wide','wide'],
    [2.53,'out','out',0,5,-4,0,0,'wide','wide'],
    [2.88,'wing','wing',0,15,11,0,0,'wide','wide'],
    [3.13,'chest','chest',0,-8,2,0,0,'in','in'],
    [3.4,'guard','guard',0,10,8,0,0,'in','in'],
    [3.69,'chest','guard',-5,9,7,-5,-7,'plant','toe'],
    [3.9,'wing','guard',-8,8,8,-16,-16,'plant',[36,39,13,2,41]],
    [4.09,'out','chest',-9,5,7,-22,-27,'plant',[79,62,14,11,59]],
    [4.26,'wing','guard',-8,8,8,-16,-16,'plant',[38,39,14,2,41]],
    [4.42,'out','chest',-9,5,6,-23,-27,'plant',[76,58,14,8,57]],
    [4.59,'wing','guard',-6,10,7,-11,-12,'plant',[35,29,14,0,32]],
    [4.84,'guard','guard',0,12,9,0,0,'in','in'],
    [5.16,'chest','chest',0,6,2,0,0,'in','in'],
    [5.51,'wing','wing',0,9,5,0,0,'in','in'],
    [5.8,'out','out',0,7,2,0,0,'in','in'],
    [6,'guard','guard',0,16,16,0,0,'in','in'],
    [6.25,'out','out',0,-5,-4,0,0,'in','in'],
    [6.51,'wing','wing',0,12,9,0,0,'in','in'],
    [6.76,'low','pocket',4,9,4,11,5,'toe','plant',18],
    [6.98,'low','low',0,6,4,0,0,'plant','plant',36]
  ] }
].sort((a,b) => a.at-b.at)
