export const CFG = {
  secondsPerHour: 60, hours: 24,
  locks: { easy: 4, normal: 8, hard: 12 },
  minGap: { easy: 9, normal: 12, hard: 14 },         // walking metres between one lock and the next
  walk: 2.05, run: 4.1, crouch: 1.05,
  // Monster speed and room limits stay the same for the whole night.
  monsterRoam: 1.35, monsterHunt: 3.45, roomWarn: 60, roomLimit: 90,
  torchLife: 120, torchCharge: 30,       // seconds from full to empty, and from empty to full
  quiet: { easy: [110, 170], normal: [80, 130], hard: [55, 95] },   // seconds without the monster after it leaves
  patrol: 60, huntMax: 11,
  backroomsFrom: 12, monsterFrom: 6,
  eye: 1.66, eyeCrouch: 0.95, reach: 1.9,
};
export const LEVEL_Y = [-7.56, -3.963, 0.025, 4.485];
export const FLOOR_NAMES = ['地下二层', '地下一层', '首层', '二楼'];
export const floorOf = y => y < -4.6 ? 0 : y < -0.9 ? 1 : y < 3.4 ? 2 : 3;
// x0,x1,y0,y1 are plan coordinates (north = +y). World z = -y.
const r = (id, name, f, x0, x1, y0, y1, extra) => ({ id, name, f, x0, x1, y0, y1, ...extra });
export const ROOMS = [
  r('liftb', '电梯', -1, -4.2, -2.4, -5.2, -3.1, { transit: true }),
  r('cellar', '酒窖', 0, -21.7, -14.2, -5.7, 7.7), r('spiral', '螺旋梯间', 0, -14.2, -9.3, -5.7, 7.7), r('gallery', '地下长廊', 0, -9.3, 21.7, 1.35, 7.7),
  r('wcb2', '酒窖洗手间', 0, -8.9, -6.4, -5.4, -3.1), r('liftlobby', '电闸间', 0, -9.3, -1.4, -5.7, 1.35), r('range', '靶场', 0, -1.4, 21.7, -5.7, 1.3),
  r('wcb1', '健身房洗手间', 1, -17, -15.1, -5.5, -3.1), r('gym', '健身房', 1, -21.7, -15, -5.7, 7.7), r('billiard', '台球室', 1, -15, -6, -5.7, 7.7), r('garage', '车库', 1, -6, 30, -5.7, 7.7),
  r('store', '储物间', 2, -7.1, -5, .5, 5.8), r('laundry', '洗衣房', 2, -10, -7.1, .5, 5.8), r('study', '书房', 2, -10, -5, -5.9, .5), r('lounge', '起居室', 2, -21.8, -10, -5.9, .5),
  r('guest', '客房', 2, -17.3, -10, .5, 5.8), r('guestbath', '客房浴室', 2, -21.8, -17.3, .5, 5.8), r('powder', '化妆间', 2, 5.9, 9.9, .5, 5.8), r('cinema', '家庭影院', 2, 9.9, 19.5, .5, 5.8), r('cinemawc', '影院洗手间', 2, 19.5, 21.8, .5, 5.8),
  r('living', '客厅', 2, 5.9, 21.8, -5.9, .5), r('hall', '大堂', 2, -5, 5.9, -5.9, 5.9),
  // the balcony goes round the whole upper floor; the passage to the library crosses it
  r('balw2', '西阳台', 3, -24.6, -20.4, -9, -6.05), r('balw', '西阳台', 3, -24.6, -22, -6.05, 6.05), r('bale', '东阳台', 3, 22, 24.6, -6.05, 6.05), r('baln', '前阳台', 3, -24.6, 24.6, 6.05, 8.6), r('bals', '后阳台', 3, -17.6, 24.6, -9, -6.05),
  r('ensuite', '主卧浴室', 3, -21.8, -17, .6, 5.8), r('robe', '衣帽间', 3, -17, -10, .6, 5.8), r('master', '主卧', 3, -21.8, -10, -5.9, .6), r('kitchen', '二楼厨房', 3, -10, -2, -5.9, 5.8), r('wcu', '二楼化妆间', 3, 3.5, 5.9, 3.9, 5.8), r('landing', '楼梯厅', 3, -2, 6, -5.9, 5.8),
  r('corridor', '客房走廊', 3, 6, 21.8, -.8, .8), r('bed4', '四号卧室', 3, 6, 14, .8, 5.8), r('bed5', '五号卧室', 3, 14, 21.8, .8, 5.8), r('bed2', '二号卧室', 3, 6, 14, -5.9, -.8), r('bed3', '三号卧室', 3, 14, 21.8, -5.9, -.8), r('library', '图书馆', 3, -23.5, -14.5, -19, -5.9),
];
export const onBalcony = room => !!room && room.id.startsWith('bal');
export function roomAt(x, y, z) { const f = floorOf(y), v = -z; for (const q of ROOMS) if ((q.f === f || q.f < 0) && x >= q.x0 && x < q.x1 && v >= q.y0 && v < q.y1) return q; return null; }
