// From most to least often drawn. An upgrade without a rarity is common.
export const RARITIES = ['common', 'uncommon', 'rare', 'legendary'];

/**
 * The pool of upgrades chat can vote for between waves.
 *
 * An upgrade is a plain object:
 *
 *   {
 *     id: 'attack-speed',                        // unique, saved in run stats
 *     name: 'Attack speed',                      // shown on the vote card
 *     describe: (balance) => 'Fire 25% faster',  // shown under the name
 *     apply: ({ player, state, balance }) => {}, // change the run
 *     rarity: 'rare',                            // optional, see RARITIES; default common
 *   }
 *
 * Upgrades in ./definitions register themselves (see ./index.js), so adding
 * one never touches the core game loop.
 *
 * Rarer upgrades are drawn less often: each rarity's weight comes from the
 * balance (`rarity_weight_<rarity>`), so admins can tune it.
 */
export class UpgradeRegistry {
    constructor() {
        this.upgrades = new Map();
    }

    register(upgrade) {
        for (const key of ['id', 'name']) {
            if (typeof upgrade?.[key] !== 'string' || upgrade[key] === '') {
                throw new Error(`Upgrade is missing its ${key}.`);
            }
        }

        for (const key of ['describe', 'apply']) {
            if (typeof upgrade[key] !== 'function') {
                throw new Error(`Upgrade "${upgrade.id}" is missing ${key}().`);
            }
        }

        if (upgrade.rarity !== undefined && !RARITIES.includes(upgrade.rarity)) {
            throw new Error(`Upgrade "${upgrade.id}" has an unknown rarity "${upgrade.rarity}".`);
        }

        if (this.upgrades.has(upgrade.id)) {
            throw new Error(`Upgrade "${upgrade.id}" is registered twice.`);
        }

        this.upgrades.set(upgrade.id, { ...upgrade, rarity: upgrade.rarity ?? 'common' });

        return this;
    }

    get(id) {
        return this.upgrades.get(id);
    }

    all() {
        return [...this.upgrades.values()];
    }

    /**
     * A random selection of different upgrades for one vote, each picked in
     * proportion to its rarity's weight in the balance. A rarity without a
     * weight counts as 1, so every upgrade is equally likely by default.
     */
    draw(count, balance = {}, random = Math.random) {
        const pool = this.all();
        const drawn = [];

        while (drawn.length < count && pool.length > 0) {
            const weights = pool.map((upgrade) => balance[`rarity_weight_${upgrade.rarity}`] ?? 1);
            let roll = random() * weights.reduce((sum, weight) => sum + weight, 0);
            let i = 0;

            while (i < pool.length - 1 && roll >= weights[i]) {
                roll -= weights[i];
                i++;
            }

            drawn.push(...pool.splice(i, 1));
        }

        return drawn;
    }
}
