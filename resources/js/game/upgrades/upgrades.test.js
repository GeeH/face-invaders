import { describe, expect, it } from 'vitest';
import { Arsenal } from '../arsenal';
import { RunState } from '../state';
import { applyUpgrade, upgrades } from './index';
import { RARITIES, UpgradeRegistry } from './registry';

const balance = { attack_speed_upgrade: 0.25, turn_speed_upgrade: 0.5, heal_upgrade: 3 };

function context() {
    return {
        player: { fireRate: 2, turnSpeed: 100 },
        state: new RunState({ startingHealth: 5 }),
        arsenal: new Arsenal(),
        balance,
    };
}

describe('the pool', () => {
    it('registers every upgrade in the definitions folder', () => {
        expect(upgrades.all().map((upgrade) => upgrade.id)).toEqual([
            'attack-speed',
            'blades',
            'chain-lightning',
            'drone',
            'explosive',
            'heal',
            'max-health',
            'multishot',
            'nova',
            'piercing',
            'ricochet',
            'turn-speed',
        ]);
    });

    it('describes the balance-driven upgrades using the balance', () => {
        expect(['attack-speed', 'heal', 'max-health', 'turn-speed'].map((id) => upgrades.get(id).describe(balance))).toEqual([
            'Fire 25% faster',
            'Repair 3 lives',
            'One extra life',
            'Turn 50% faster',
        ]);
    });

    it('gives every upgrade a rarity the game knows', () => {
        upgrades.all().forEach((upgrade) => expect(RARITIES).toContain(upgrade.rarity));
    });

    // Boring stat boosts are common, the ones that change how the ship plays are rarer (#83).
    // Moving an upgrade between tiers should be a deliberate change to this list.
    it('puts each upgrade in its tier', () => {
        const tiers = Object.fromEntries(RARITIES.map((rarity) => [rarity, upgrades.all().filter((u) => u.rarity === rarity).map((u) => u.id)]));

        expect(tiers).toEqual({
            common: ['attack-speed', 'heal', 'max-health', 'turn-speed'],
            uncommon: ['explosive', 'multishot', 'nova', 'piercing'],
            rare: ['blades', 'chain-lightning', 'drone', 'ricochet'],
            legendary: [],
        });
    });

    it('keeps every description short enough for a vote card', () => {
        upgrades.all().forEach((upgrade) => expect(upgrade.describe(balance).length).toBeLessThanOrEqual(30));
    });
});

describe('wild upgrades', () => {
    it.each([
        ['multishot', 'shots', 1],
        ['piercing', 'pierce', 0],
        ['ricochet', 'bounces', 0],
        ['explosive', 'explosive', 0],
        ['blades', 'blades', 0],
        ['chain-lightning', 'chain', 0],
        ['drone', 'drones', 0],
        ['nova', 'nova', 0],
    ])('%s stacks %s by one each time', (id, stat, start) => {
        const ctx = context();
        applyUpgrade(upgrades.get(id), ctx);
        applyUpgrade(upgrades.get(id), ctx);

        expect(ctx.arsenal[stat]).toBe(start + 2);
    });
});

describe('upgrades', () => {
    it('attack speed makes the ship fire faster', () => {
        const ctx = context();
        applyUpgrade(upgrades.get('attack-speed'), ctx);

        expect(ctx.player.fireRate).toBe(2.5);
    });

    it('turn speed makes the ship turn faster', () => {
        const ctx = context();
        applyUpgrade(upgrades.get('turn-speed'), ctx);

        expect(ctx.player.turnSpeed).toBe(150);
    });

    it('stacks when picked again', () => {
        const ctx = context();
        applyUpgrade(upgrades.get('attack-speed'), ctx);
        applyUpgrade(upgrades.get('attack-speed'), ctx);

        expect(ctx.player.fireRate).toBeCloseTo(3.125);
    });

    it('heal restores lives up to the max', () => {
        const ctx = context();
        ctx.state.takeDamage(4);
        applyUpgrade(upgrades.get('heal'), ctx);

        expect(ctx.state.health).toBe(4);

        applyUpgrade(upgrades.get('heal'), ctx);
        expect(ctx.state.health).toBe(5);
    });

    it('max health adds a life', () => {
        const ctx = context();
        applyUpgrade(upgrades.get('max-health'), ctx);

        expect(ctx.state).toMatchObject({ health: 6, maxHealth: 6 });
    });

    it('records each upgrade in the run stats', () => {
        const ctx = context();
        applyUpgrade(upgrades.get('heal'), ctx);
        applyUpgrade(upgrades.get('max-health'), ctx);

        expect(ctx.state.stats().upgrades).toEqual(['heal', 'max-health']);
    });
});

describe('UpgradeRegistry', () => {
    const upgrade = (id, rarity) => ({ id, name: id, describe: () => '', apply: () => {}, rarity });

    // Evenly spaced rolls across [0, 1), so weighted draws come out exactly in proportion.
    const evenRolls = (n) => Array.from({ length: n }, (_, i) => () => i / n);

    it('draws upgrades in proportion to their rarity weight', () => {
        const registry = new UpgradeRegistry().register(upgrade('boring', 'common')).register(upgrade('wild', 'rare'));
        const balance = { rarity_weight_common: 3, rarity_weight_rare: 1 };

        const counts = { boring: 0, wild: 0 };
        evenRolls(400).forEach((random) => counts[registry.draw(1, balance, random)[0].id]++);

        expect(counts).toEqual({ boring: 300, wild: 100 });
    });

    it('splits the roll at the weight boundary', () => {
        const registry = new UpgradeRegistry().register(upgrade('a', 'uncommon')).register(upgrade('b', 'legendary'));
        const balance = { rarity_weight_uncommon: 3, rarity_weight_legendary: 1 };

        expect(registry.draw(1, balance, () => 0.74)[0].id).toBe('a');
        expect(registry.draw(1, balance, () => 0.75)[0].id).toBe('b');
    });

    it('draws the rest of a vote from what is left, so a rare upgrade fills the last slot', () => {
        const registry = new UpgradeRegistry().register(upgrade('a', 'common')).register(upgrade('b', 'common')).register(upgrade('c', 'rare'));
        const balance = { rarity_weight_common: 100, rarity_weight_rare: 1 };

        // Always roll 0: the first upgrade left in the pool each time.
        expect(registry.draw(3, balance, () => 0).map((u) => u.id)).toEqual(['a', 'b', 'c']);
        // Always roll just under 1: the last one left.
        expect(registry.draw(3, balance, () => 0.9999).map((u) => u.id)).toEqual(['c', 'b', 'a']);
    });

    it('makes upgrades common unless they say otherwise', () => {
        const registry = new UpgradeRegistry().register(upgrade('a')).register(upgrade('b', 'legendary'));

        expect(registry.get('a').rarity).toBe('common');
        expect(registry.get('b').rarity).toBe('legendary');
    });

    it('rejects an unknown rarity', () => {
        expect(() => new UpgradeRegistry().register(upgrade('a', 'mythic'))).toThrow('unknown rarity "mythic"');
    });

    it('draws different upgrades for a vote', () => {
        const registry = new UpgradeRegistry();
        ['a', 'b', 'c', 'd', 'e'].forEach((id) => registry.register(upgrade(id)));

        for (let i = 0; i < 50; i++) {
            const ids = registry.draw(3).map((u) => u.id);
            expect(new Set(ids).size).toBe(3);
        }
    });

    it('offers the whole pool when asked for more than it has', () => {
        const registry = new UpgradeRegistry().register(upgrade('a')).register(upgrade('b'));

        expect(registry.draw(5)).toHaveLength(2);
    });

    it('gives every upgrade a chance', () => {
        const registry = new UpgradeRegistry();
        ['a', 'b', 'c', 'd'].forEach((id) => registry.register(upgrade(id)));

        const seen = new Set();
        for (let i = 0; i < 200; i++) seen.add(registry.draw(1)[0].id);

        expect(seen).toEqual(new Set(['a', 'b', 'c', 'd']));
    });

    it('rejects upgrades that are missing something', () => {
        const registry = new UpgradeRegistry();

        expect(() => registry.register({ name: 'x', describe: () => '', apply: () => {} })).toThrow('missing its id');
        expect(() => registry.register({ id: 'x', name: 'x', describe: () => '' })).toThrow('missing apply()');
    });

    it('rejects two upgrades with the same id', () => {
        const registry = new UpgradeRegistry().register(upgrade('a'));

        expect(() => registry.register(upgrade('a'))).toThrow('registered twice');
    });
});
