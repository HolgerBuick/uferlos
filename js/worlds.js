// Aussehen und Klang der vier Welten. h/s/l: Farbton, Saettigung, Helligkeit
export const WORLDS = [
  { name: 'Versunkener Tempel', bg: 0x0a272b, floor: [.47, .26, .25], wall: [.035, .48, .26], cap: [.075, .5, .46], sun: 0xffd6a0, sunK: 1.9, sky: 0xbfe6e0, ground: 0x3a2420, hemi: .5, lamp: 0xffb24a, deep: 0x1c7a74, deepK: .5, air: { c: 0xffe2a8, n: 70, vy: .12, s: .05 }, prop: 'column', root: 0 },
  { name: 'Eispalast', bg: 0x0d2740, floor: [.56, .34, .34], wall: [.57, .38, .4], cap: [.54, .5, .74], sun: 0xe4f2ff, sunK: 1.7, sky: 0xc8e4ff, ground: 0x274a78, hemi: .7, lamp: 0x9fe4ff, deep: 0x4fb4ff, deepK: .6, air: { c: 0xf2fbff, n: 130, vy: -.7, s: .06 }, prop: 'ice', root: 3 },
  { name: 'Glutwerk', bg: 0x1e0c0b, floor: [.03, .14, .17], wall: [.0, .24, .14], cap: [.045, .42, .27], sun: 0xffb27a, sunK: 1.5, sky: 0xff9c6a, ground: 0x6a1a08, hemi: .55, lamp: 0xff5a1f, deep: 0xff4a10, deepK: .8, air: { c: 0xff7a2c, n: 130, vy: .9, s: .06 }, prop: 'rock', root: -2 },
  { name: 'Sternwarte', bg: 0x08111f, floor: [.62, .22, .2], wall: [.12, .3, .3], cap: [.125, .52, .5], sun: 0xcdd8ff, sunK: 1.35, sky: 0xa8b8ff, ground: 0x1a2440, hemi: .55, lamp: 0xfff0b8, deep: 0x3c5cff, deepK: .35, air: { c: 0xffffff, n: 150, vy: .04, s: .045 }, prop: 'ring', root: 5 },
];
