// The Landlord's arm: a coat sleeve with a bend in it, and what comes out at the end.
const { sin, cos, atan2, hypot, max, min, PI } = Math
const CAP = 0.27, JOINT = 0.13, CUFF = 0.86 // of the sleeve's length: below the elbow patch, the middle of the elbow, above the cuff
const HEM = 0.97, UNDER = 0.13 // where the hand comes out, and how much of it stays inside
const poses = ['claw', 'pinch', 'sore'], wrists = [0.53, 0.55, 0.52]
export const OPEN = 0, SHUT = 1, SORE = 2

// The elbow at a, the other end at b. Only the plain middle stretches.
function sleeve(c, img, a, b, wide, cuff) {
  const { width: W, height: H } = img, k = wide / W, long = hypot(b[0] - a[0], b[1] - a[1]) + JOINT * H * k, end = cuff ? HEM - CUFF : 0
  const s = min(1, long / ((CAP + end) * H * k)), cap = CAP * H * k * s, hem = cuff ? (1 - CUFF) * H * k * s : 0, low = long - end * H * k * s
  c.save()
  c.translate(a[0], a[1])
  c.rotate(atan2(b[1] - a[1], b[0] - a[0]) - PI / 2)
  c.translate(0, -JOINT * H * k)
  if (low > cap) c.drawImage(img, 0, CAP * H, W, (CUFF - CAP) * H, -wide / 2, cap - 0.004, wide, low - cap + 0.008)
  c.drawImage(img, 0, 0, W, CAP * H, -wide / 2, 0, wide, cap)
  if (cuff) c.drawImage(img, 0, CUFF * H, W, (1 - CUFF) * H, -wide / 2, low, wide, hem)
  c.restore()
}
// art: a picture by its name. tip: where the fingers close. palm: how wide the open hand is. from: the shoulder, if it shows. shade: turns a picture into its shadow, if there is one.
export function drawArm(c, art, { from, elbow, tip, palm, pose = OPEN, flip = 1, squeeze = 1, wide = palm * 0.68, shade }) {
  const coat = art('sleeve'), hand = art(poses[pose]), open = art('claw')
  if (!coat || !hand || !open) return
  const k = palm / open.width, w = hand.width * k * squeeze, h = hand.height * k, turn = 0.6 * (atan2(tip[1] - elbow[1], tip[0] - elbow[0]) - PI / 2)
  const reach = open.height * k * (1 - UNDER), wrist = [tip[0] + sin(turn) * reach, tip[1] - cos(turn) * reach]
  const paint = (coat, hand) => {
    if (from) sleeve(c, coat, elbow, from, wide)
    c.save()
    c.translate(wrist[0], wrist[1])
    c.rotate(turn)
    c.scale(flip, 1)
    c.drawImage(hand, -w * wrists[pose], -h * UNDER, w, h)
    c.restore()
    sleeve(c, coat, elbow, wrist, wide, true)
  }
  if (shade) {
    c.save()
    c.globalAlpha *= 0.3
    c.translate(palm * 0.08, palm * 0.11)
    paint(shade(coat), shade(hand))
    c.restore()
  }
  paint(coat, hand)
}
