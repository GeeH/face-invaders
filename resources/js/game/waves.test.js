import { describe, expect, it, vi } from 'vitest';
import { Waves, enemyFor, fragments, introducedBy, introducing, waveSize, waveSpeed } from './waves';

const balance = {
    enemies_per_wave: 3,
    extra_enemies_per_wave: 2,
    enemy_health: 1,
    enemy_speed: 100,
    extra_enemy_speed_per_wave: 10,
};

function run(overrides = {}) {
    const spawned = [];
    const events = [];
    const waves = new Waves(
        { ...balance, ...overrides },
        {
            spawn: (enemy) => spawned.push(enemy) > 0,
            onStart: (wave, size) => events.push(['start', wave, size]),
            onCleared: (wave) => events.push(['cleared', wave]),
        },
        100,
    );

    return { waves, spawned, events };
}

describe('ramp', () => {
    it('grows each wave by the extra enemies per wave', () => {
        expect([1, 2, 3].map((wave) => waveSize(balance, wave))).toEqual([3, 5, 7]);
    });

    it('speeds each wave up by the extra speed per wave', () => {
        expect([1, 2, 3].map((wave) => waveSpeed(balance, wave))).toEqual([100, 110, 120]);
    });

    it('stays flat when the increases are zero', () => {
        const flat = { ...balance, extra_enemies_per_wave: 0, extra_enemy_speed_per_wave: 0 };

        expect([waveSize(flat, 1), waveSize(flat, 9)]).toEqual([3, 3]);
        expect([waveSpeed(flat, 1), waveSpeed(flat, 9)]).toEqual([100, 100]);
    });

    it('always has at least one enemy', () => {
        expect(waveSize({ ...balance, enemies_per_wave: 0, extra_enemies_per_wave: 0 }, 1)).toBe(1);
    });
});

describe('Waves', () => {
    it('spawns the first enemy straight away, then one per interval', () => {
        const { waves, spawned } = run();

        waves.start();
        waves.update(0, 0);
        expect(spawned).toHaveLength(1);

        waves.update(99, 1);
        expect(spawned).toHaveLength(1);

        waves.update(1, 1);
        expect(spawned).toHaveLength(2);
    });

    it('spawns exactly the wave size with the wave\'s health and speed', () => {
        const { waves, spawned } = run();

        waves.start(2);
        for (let i = 0; i < 20; i++) waves.update(100, 1);

        expect(spawned).toHaveLength(5);
        expect(spawned[0]).toEqual({ type: 'rock', health: 1, speed: 110 });
    });

    it('clears the wave only once everything has spawned and the last enemy is gone', () => {
        const { waves, events } = run();

        waves.start();
        for (let i = 0; i < 5; i++) waves.update(100, 1);
        expect(events).toEqual([['start', 1, 3]]);

        waves.update(16, 0);
        expect(events).toEqual([['start', 1, 3], ['cleared', 1]]);
        expect(waves.state).toBe('cleared');
    });

    it('does not clear while enemies are still spawning, even if none are alive', () => {
        const { waves, events } = run();

        waves.start();
        waves.update(0, 0);
        waves.update(10, 0);

        expect(events.some(([name]) => name === 'cleared')).toBe(false);
    });

    it('spawns nothing between waves', () => {
        const { waves, spawned } = run({ enemies_per_wave: 1, extra_enemies_per_wave: 0 });

        waves.start();
        waves.update(0, 0);
        waves.update(10, 0);
        for (let i = 0; i < 10; i++) waves.update(1000, 0);

        expect(spawned).toHaveLength(1);
    });

    it('starts the next, bigger wave', () => {
        const { waves, events } = run();

        waves.start();
        waves.next();

        expect(events.at(-1)).toEqual(['start', 2, 5]);
    });

    it('retries a spawn that failed because the pool was full', () => {
        const spawn = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
        const waves = new Waves(balance, { spawn }, 100);

        waves.start();
        waves.update(0, 0);
        waves.update(100, 0);
        waves.update(100, 1);
        waves.update(100, 2);

        expect(spawn).toHaveBeenCalledTimes(4);
        expect(waves.toSpawn).toBe(0);
    });
});

describe('special enemies', () => {
    const specials = {
        ...balance,
        special_enemy_every_waves: 5,
        special_enemy_intro_size: 0.5,
        special_enemy_mix: 0.2,
        tank_health: 3,
        tank_speed: 0.5,
        splitter_pieces: 3,
        splitter_piece_speed: 1.5,
    };
    // Hands out the given rolls in order.
    const rolls = (...values) => () => values.shift();

    it('introduces tanks on wave 5 and splitters on wave 10, then nothing new', () => {
        expect([4, 5, 6, 10, 15, 20].map((wave) => introducing(specials, wave))).toEqual([null, 'tank', null, 'splitter', null, null]);
        expect([4, 5, 9, 10, 30].map((wave) => introducedBy(specials, wave))).toEqual([[], ['tank'], ['tank'], ['tank', 'splitter'], ['tank', 'splitter']]);
    });

    it('follows the interval from the balance', () => {
        const every3 = { ...specials, special_enemy_every_waves: 3 };

        expect([3, 5, 6].map((wave) => introducing(every3, wave))).toEqual(['tank', null, 'splitter']);
    });

    it('sends only normal rocks before the first special enemy', () => {
        expect(enemyFor(specials, 4, () => 0)).toEqual({ type: 'rock', health: 1, speed: 130 });
    });

    it('makes the introducing wave only the new enemy, whatever the roll', () => {
        // Wave 5: speed 100 + 4 × 10 = 140; tanks have 3× health and half speed.
        expect(enemyFor(specials, 5, () => 0.99)).toEqual({ type: 'tank', health: 3, speed: 70 });
        expect(enemyFor(specials, 10, () => 0.99)).toEqual({ type: 'splitter', health: 1, speed: 190 });
    });

    it('shrinks only the introducing waves', () => {
        // Normal sizes: wave 4 is 9, wave 5 is 11, wave 6 is 13; wave 5 is halved, rounded.
        expect([4, 5, 6].map((wave) => waveSize(specials, wave))).toEqual([9, 6, 13]);
    });

    it('mixes every special seen so far into later waves', () => {
        // Wave 12: speed 210. The first roll decides special or not, the second which one.
        expect(enemyFor(specials, 12, rolls(0.19, 0))).toEqual({ type: 'tank', health: 3, speed: 105 });
        expect(enemyFor(specials, 12, rolls(0.19, 0.6))).toEqual({ type: 'splitter', health: 1, speed: 210 });
        expect(enemyFor(specials, 12, rolls(0.2))).toEqual({ type: 'rock', health: 1, speed: 210 });
    });

    it('turns special enemies off when the interval is 0', () => {
        expect(enemyFor({ ...specials, special_enemy_every_waves: 0 }, 10, () => 0).type).toBe('rock');
    });

    it('breaks a splitter into fast one-hit fragments', () => {
        expect(fragments(specials, 12)).toEqual(Array(3).fill({ type: 'fragment', health: 1, speed: 315 }));
    });

    it('spawns the wave\'s special enemies', () => {
        const { waves, spawned } = run(specials);
        waves.random = () => 0.99;

        waves.start(5);
        for (let i = 0; i < 20; i++) waves.update(100, 1);

        expect(spawned.map((enemy) => enemy.type)).toEqual(Array(6).fill('tank'));
    });
});
