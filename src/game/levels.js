// Five hand-built stages. The course runs along -Z. Units are metres; `top` is the walkable height.
// Jump reach: ~1.7 up, ~4.5 across, so gaps stay <= 3.2 and steps <= 1.4.

function fireRow(B, z, top, period, phase) { for (const x of [-1.2, 0, 1.2]) B.fire(x, z, top, period, phase); }

export const LEVELS = [
  // 1. SUNSTONE ISLE: tutorial
  (B) => {
    B.start(0, 3, 0);
    B.ground(0, -2, 8, 16, 0);
    B.hint(2, 'Move with the joystick (WASD on keyboard)');
    B.coins(0, 1, 0, -8, 6, 0);
    B.hint(-5, 'Tap the green button to jump over the gap!');
    B.coinArc(0, -9, 0, -13.5, 5, 0, 1.4);
    B.relic(0, -11.2, 1.0);

    B.ground(0, -19.25, 8, 13.5, 0);
    B.enemy('snake', [-2.5, -17], [2.5, -17], 0);
    B.hint(-13, 'Red button swings your staff. You can also jump on enemies!');
    B.coins(-2, -20, 2, -20, 4, 0);
    B.gem(3, -24, 0);

    B.ground(0, -31, 9, 10, 4);
    B.vine(0, -25.25, 0, 4, 'n');
    B.hint(-22, 'Hold forward on the vines to climb');
    B.coins(0, -27, 0, -34, 4, 4);
    B.lever(3, -33, 4, 'g1');
    B.hint(-29, 'Swing your staff at the lever to open the gate');
    B.relic(-3.5, -34.5, 4);
    B.gem(3, -28, 4);

    B.ground(0, -38, 3, 4, 4, { kind: 'stone', deco: false });
    B.gate('g1', 0, -37.2, 4, 3, 'x', 1);
    B.ground(0, -43, 8, 6, 4);
    B.ground(0, -46.75, 6, 1.5, 3, { kind: 'stone', deco: false });
    B.ground(0, -48.25, 6, 1.5, 2, { kind: 'stone', deco: false });
    B.ground(0, -49.75, 6, 1.5, 1, { kind: 'stone', deco: false });

    B.ground(0, -57.25, 9, 13.5, 0);
    B.checkpoint(3, -52, 0);
    B.hint(-51.5, 'Touch a totem to save your spot. Watch out for spikes!');
    B.spikes(0, -56, 4, 2, 0);
    B.coins(-3.5, -53, -3.5, -58, 4, 0);
    B.block(-3, -60.5, 2, 2, 1.4, 1.4, 'stone');
    B.relic(-3, -60.5, 1.4);
    B.enemy('snake', [-3, -62.5], [3, -62.5], 0);
    B.heart(3, -59, 0);

    B.moving([0, -66, 0], [0, -70, 0], 3, 3, 4.5);
    B.hint(-62, 'Ride the raft across the water');
    B.ground(0, -80, 10, 16, 0);
    B.hint(-73, 'Reach the treasure chest!');
    B.coins(0, -73, 0, -79, 5, 0);
    B.chest(0, -84, 0);
    B.deco('waterfall', -7, -86, -1.5, 1.4, 0.5);
    B.deco('waterfall', 7.5, -36, -1.5, 1.6, -0.6);
  },

  // 2. EMERALD JUNGLE: swinging logs, crate puzzle, crumbling bridges
  (B) => {
    B.start(0, 3, 0);
    B.ground(0, -2, 8, 16, 0);
    B.coins(0, 1, 0, -8, 5, 0);
    B.ground(0, -17, 5, 14, 0, { deco: false });
    B.log(0, -14, 0, 'x', 1.7, 0);
    B.log(0, -20, 0, 'x', 1.7, 1.6);
    B.coins(0, -11, 0, -23, 6, 0);
    B.hint(-9, 'Time your run past the swinging logs!');

    B.ground(0, -30, 9, 12, 0);
    B.checkpoint(3.2, -25.5, 0);
    B.enemy('beetle', [-3, -29], [3, -29], 0);
    B.crate(-2.5, -28, 0);
    B.plate(2.5, -33, 0, 'g1');
    B.hint(-26, 'Push the crate onto the golden plate');
    B.gem(-3.5, -34.5, 0);
    B.ground(0, -38, 3, 4, 0, { kind: 'stone', deco: false });
    B.gate('g1', 0, -36.8, 0, 3, 'x', 1);

    B.ground(0, -46, 9, 12, 0);
    B.enemy('snake', [-3, -45], [3, -45], 0);
    B.coins(-2, -42, 2, -50, 5, 0);
    B.relic(-3.5, -50.5, 0);

    B.falling(0, -54.5, 2.5, 2.5, 0);
    B.falling(0.8, -58, 2.5, 2.5, 0);
    B.falling(-0.6, -61.5, 2.5, 2.5, 0);
    B.gem(0.8, -58, 0.3);
    B.hint(-51, 'These planks crumble. Keep moving!');

    B.ground(0, -68, 9, 8, 0);
    B.checkpoint(3, -65.5, 0);
    B.ground(0, -78, 9, 12, 4);
    B.vine(0, -71.25, 0, 4, 'n');
    B.block(3, -80, 1.6, 1.6, 5.4, 1.4, 'stone');
    B.relic(3, -80, 5.4);
    B.enemy('beetle', [-3, -76], [3, -82], 4);
    B.coins(-2, -74, -2, -82, 4, 4);

    B.ground(0, -100, 10, 26, 2);
    B.moving([6, -93, 2], [6, -93, 4.6], 2, 2, 3.5, 'stone');
    B.block(8.6, -93, 3, 3, 4.6, 1, 'stone');
    B.relic(8.8, -93, 4.6);
    B.coins(0, -88, 0, -96, 4, 2);
    B.enemy('snake', [-3, -104], [3, -104], 2);
    B.chest(0, -108, 2);
    B.deco('waterfall', -8, -60, -1.5, 1.8, 0.4);
    B.deco('waterfall', 8, -20, -1.5, 1.5, -0.4);
  },

  // 3. PIRATE BAY: crabs, rafts, two-lever gate, rolling barrels, ship deck
  (B) => {
    B.start(0, 3, 0);
    B.ground(0, -4, 10, 20, 0);
    B.enemy('crab', [-3, -8], [3, -8], 0);
    B.coins(0, 2, 0, -12, 6, 0);
    B.block(-4, -11, 1.2, 1.2, 1.2, 1.2, 'wood');
    B.relic(-4, -11, 1.2);
    B.deco('barrel', 3.8, -1, 0); B.deco('barrel', 4.2, -2.2, 0);

    B.moving([-2, -16.5, 0], [2, -16.5, 0], 3.4, 3, 7);
    B.moving([2, -21.5, 0], [-2, -21.5, 0], 3.4, 3, 7);
    B.moving([-2, -26.5, 0], [2, -26.5, 0], 3.4, 3, 7);
    B.coins(0, -16.5, 0, -26.5, 3, 0.4);
    B.hint(-12, 'Hop across the drifting rafts');

    B.ground(0, -36, 10, 12, 0, { kind: 'wood' });
    B.checkpoint(3.5, -31, 0);
    B.lever(-4, -38, 0, 'g1');
    B.lever(4, -40, 0, 'g1');
    B.enemy('crab', [-3, -35], [3, -35], 0);
    B.hint(-31, 'Pull BOTH levers to open the gate');
    B.ground(0, -44.5, 3, 5, 0, { kind: 'wood', deco: false });
    B.gate('g1', 0, -43.2, 0, 3, 'x', 2);

    B.ground(0, -56, 8, 18, 0);
    for (const [x, ph] of [[-2.5, 0], [0, 1.07], [2.5, 2.13]]) B.boulder([x, -64], [x, -48], 0, 3.2, ph, 'barrel');
    B.hint(-47.5, 'Dodge the rolling barrels!');
    B.gem(0, -56, 0);
    B.relic(3.5, -60, 0);
    B.coins(-3.6, -50, -3.6, -62, 5, 0);

    B.ground(0, -74, 7, 14, 1.2, { kind: 'wood', deco: false });
    B.checkpoint(-2.5, -68, 1.2);
    B.block(-2.5, -72, 1, 1, 5.2, 4, 'wood');
    B.vine(-2.5, -70.75, 1.2, 5.2, 'n');
    B.platform(-2.5, -72.7, 2.6, 2.4, 5.2, 'wood');
    B.relic(-2.5, -73.2, 5.2);
    B.hint(-66.5, 'Climb the mast for a relic');
    B.enemy('crab', [1.5, -70], [1.5, -78], 1.2);
    B.chest(0, -79, 1.2);
    B.deco('ship', 9, -40, -1.5, 1, 0.6);
    B.deco('ship', -11, -70, -1.5, 1, -0.4);
    B.deco('barrel', 2.6, -76, 1.2); B.deco('barrel', -2.8, -77.5, 1.2);
  },

  // 4. VOLCANO KEEP: fire vents, lava, crumbling stones, boulders
  (B) => {
    B.start(0, 3, 0);
    B.ground(0, -2, 8, 16, 0);
    B.enemy('slime', [-2, -6], [2, -6], 0);
    B.coins(0, 1, 0, -8, 5, 0);
    B.ground(0, -18, 4, 16, 0, { deco: false });
    fireRow(B, -13, 0, 2.6, 0); fireRow(B, -18, 0, 2.6, 0.9); fireRow(B, -23, 0, 2.6, 1.8);
    B.coins(0, -15.5, 0, -20.5, 2, 0);
    B.hint(-9, 'Run through when the flames die down!');

    B.ground(0, -31, 9, 10, 0);
    B.checkpoint(-3, -27, 0);
    B.enemy('slime', [-3, -32], [3, -32], 0);
    B.block(3.5, -34, 1.5, 1.5, 1.3, 1.3, 'stone');
    B.relic(3.5, -34, 1.3);

    B.falling(0, -38.5, 2.5, 2.5, 0);
    B.falling(-1, -42, 2.5, 2.5, 0);
    B.falling(0.5, -45.5, 2.5, 2.5, 0);
    B.falling(0, -49, 2.3, 2.3, 0);
    B.gem(-1, -42, 0.3);

    B.ground(0, -58, 9, 15, 0);
    B.crate(-3, -53, 0);
    B.plate(3, -62, 0, 'g1');
    B.enemy('slime', [-3, -58], [3, -58], 0);
    B.checkpoint(-3.2, -63.5, 0);
    B.hint(-52, 'Push the crate onto the golden plate');
    B.ground(0, -68, 3, 5, 0, { kind: 'stone', deco: false });
    B.gate('g1', 0, -66.6, 0, 3, 'x', 1);

    B.ground(0, -80, 8, 19, 0);
    for (const [x, ph] of [[-2.6, 0], [0, 1.2], [2.6, 2.4]]) B.boulder([x, -88], [x, -72], 0, 3.6, ph);
    B.relic(3.3, -84, 0);
    B.coins(-3.5, -74, -3.5, -86, 4, 0);
    B.hint(-71, 'Boulders! Pick a gap and go');

    B.ground(0, -101.5, 9, 24, 4);
    B.vine(0, -88.75, 0, 4, 'n');
    B.fire(-3.5, -96, 4, 2.2, 0);
    B.relic(-3.5, -98, 4);
    B.enemy('slime', [-2, -104], [2, -104], 4);
    B.chest(0, -108, 4);
  },

  // 5. FROST PEAKS: everything together
  (B) => {
    B.start(0, 3, 0);
    B.ground(0, -2, 8, 16, 0);
    B.enemy('frost', [-2, -7], [2, -7], 0);
    B.coins(0, 1, 0, -8, 5, 0);
    B.ground(0, -17, 4, 14, 0, { deco: false });
    B.log(0, -14, 0, 'x', 2.0, 0);
    B.log(0, -19.5, 0, 'x', 2.0, 1.2);

    B.ground(0, -30, 9, 12, 0);
    B.checkpoint(3, -25.5, 0);
    B.lever(-3.5, -33, 0, 'g1');
    B.ground(4, -34, 3, 4, 3, { kind: 'stone', deco: false });
    B.vine(1.75, -34, 0, 3, 'e');
    B.lever(4, -34.5, 3, 'g1');
    B.relic(4, -33, 3);
    B.hint(-27, 'Two levers this time. One is up the ice wall!');
    B.ground(0, -38.5, 3, 5, 0, { kind: 'stone', deco: false });
    B.gate('g1', 0, -37.3, 0, 3, 'x', 2);

    B.ground(0, -46, 8, 10, 0);
    B.enemy('frost', [-3, -44], [3, -48], 0);
    B.moving([0, -53, 0], [0, -53, 3], 3, 3, 4, 'stone');
    B.hint(-50, 'Ride the stone lift up');

    B.ground(0, -62, 8, 14, 3);
    B.spikes(-2, -61, 4, 1.5, 3);
    B.spikes(2.2, -65, 3.6, 1.5, 3);
    B.relic(-3, -66.5, 3);
    B.coins(2.5, -57, 2.5, -62, 3, 3);

    B.falling(0, -71.5, 2.5, 2.5, 3);
    B.falling(0, -75, 2.5, 2.5, 3);
    B.falling(0, -78.5, 2.5, 2.5, 3);
    B.gem(0, -75, 3.3);

    B.ground(0, -86, 9, 12, 3);
    B.checkpoint(-3, -81.5, 3);
    B.enemy('frost', [-3, -85], [3, -85], 3);
    B.enemy('frost', [3, -89], [-3, -89], 3);
    B.heart(3.5, -82, 3);

    B.ground(0, -104, 10, 24, 7);
    B.vine(0, -91.25, 3, 7, 'n');
    B.log(0, -97, 7, 'x', 2.2, 0);
    B.relic(0, -100, 7);
    B.coins(-3, -95, -3, -103, 4, 7);
    B.chest(0, -111, 7);
  },
];
