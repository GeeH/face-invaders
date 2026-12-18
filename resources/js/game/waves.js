// Time between enemies within a wave.
export const SPAWN_INTERVAL_MS = 800;

/**
 * How many enemies wave N has. Waves grow by the balance's per-wave increase;
 * set it to 0 for flat waves. A wave that introduces a special enemy is
 * smaller, since it's all that enemy.
 */
export function waveSize(balance, wave) {
    const size = Math.max(1, balance.enemies_per_wave + (wave - 1) * balance.extra_enemies_per_wave);

    return introducing(balance, wave) ? Math.max(1, Math.round(size * balance.special_enemy_intro_size)) : size;
}

/**
 * How fast wave N's enemies fly, in pixels per second.
 */
export function waveSpeed(balance, wave) {
    return balance.enemy_speed + (wave - 1) * balance.extra_enemy_speed_per_wave;
}

// Special enemies, in the order waves introduce them (#35).
export const SPECIAL_ENEMIES = ['tank', 'splitter'];

/**
 * The special enemy wave N introduces, if any: the first on wave
 * `special_enemy_every_waves`, the next that many waves later, and so on.
 */
export function introducing(balance, wave) {
    const every = balance.special_enemy_every_waves;

    return every > 0 && wave % every === 0 ? (SPECIAL_ENEMIES[wave / every - 1] ?? null) : null;
}

/**
 * The special enemies seen by wave N, introduced on that wave or earlier.
 */
export function introducedBy(balance, wave) {
    const every = balance.special_enemy_every_waves;

    return every > 0 ? SPECIAL_ENEMIES.slice(0, Math.floor(wave / every)) : [];
}

/**
 * One enemy for wave N. The wave that introduces a special enemy is only
 * that enemy, so it's obvious; later waves mix in every special seen so far.
 *
 * @returns {{type: string, health: number, speed: number}}
 */
export function enemyFor(balance, wave, random = Math.random) {
    const speed = waveSpeed(balance, wave);
    const health = balance.enemy_health;
    const debut = introducing(balance, wave);
    const seen = introducedBy(balance, wave);
    let type = 'rock';

    if (debut) {
        type = debut;
    } else if (seen.length > 0 && random() < balance.special_enemy_mix) {
        type = seen[Math.floor(random() * seen.length)];
    }

    if (type === 'tank') {
        return { type, health: health * balance.tank_health, speed: speed * balance.tank_speed };
    }

    return { type, health, speed };
}

/**
 * The small, fast rocks a splitter breaks into when it's destroyed.
 */
export function fragments(balance, wave) {
    return Array.from({ length: balance.splitter_pieces }, () => ({
        type: 'fragment',
        health: balance.enemy_health,
        speed: waveSpeed(balance, wave) * balance.splitter_piece_speed,
    }));
}

/**
 * Runs waves: spawns each wave's enemies over time, then reports the wave
 * cleared once every enemy has spawned and the last one is gone. Nothing
 * spawns between waves, which is when chat votes on an upgrade.
 *
 * Plain JavaScript driven by update(), so it can be tested without Phaser.
 */
export class Waves {
    /**
     * @param {Record<string, number>} balance
     * @param {{spawn: (enemy: {type: string, health: number, speed: number}) => boolean, onStart?: (wave: number, size: number) => void, onCleared?: (wave: number) => void}} callbacks
     *   spawn returns false if it couldn't spawn (e.g. the pool is full); it is retried next interval.
     */
    constructor(balance, { spawn, onStart = () => {}, onCleared = () => {} }, spawnInterval = SPAWN_INTERVAL_MS, random = Math.random) {
        this.balance = balance;
        this.random = random;
        this.spawn = spawn;
        this.onStart = onStart;
        this.onCleared = onCleared;
        this.spawnInterval = spawnInterval;
        this.wave = 0;
        this.state = 'idle';
    }

    start(wave = 1) {
        this.wave = wave;
        this.toSpawn = waveSize(this.balance, wave);
        // Spawn the first enemy straight away.
        this.sinceSpawn = this.spawnInterval;
        this.state = 'spawning';
        this.onStart(wave, this.toSpawn);
    }

    next() {
        this.start(this.wave + 1);
    }

    /**
     * @param {number} delta milliseconds since the last update
     * @param {number} activeEnemies enemies still alive on screen
     */
    update(delta, activeEnemies) {
        if (this.state === 'spawning') {
            this.sinceSpawn += delta;

            while (this.toSpawn > 0 && this.sinceSpawn >= this.spawnInterval) {
                this.sinceSpawn -= this.spawnInterval;

                if (!this.spawn(enemyFor(this.balance, this.wave, this.random))) {
                    break;
                }

                this.toSpawn--;
                activeEnemies++;
            }

            if (this.toSpawn === 0) {
                this.state = 'clearing';
            }
        }

        if (this.state === 'clearing' && activeEnemies === 0) {
            this.state = 'cleared';
            this.onCleared(this.wave);
        }
    }
}
