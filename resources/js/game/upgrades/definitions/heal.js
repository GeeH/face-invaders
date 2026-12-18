export default {
    id: 'heal',
    name: 'Heal',
    rarity: 'common',
    describe: (balance) => `Repair ${balance.heal_upgrade} lives`,
    apply: ({ state, balance }) => {
        state.heal(balance.heal_upgrade);
    },
};
