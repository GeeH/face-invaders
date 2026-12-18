export default {
    id: 'explosive',
    name: 'Explosive rounds',
    rarity: 'uncommon',
    describe: () => 'Kills explode in a chain',
    apply: ({ arsenal }) => {
        arsenal.explosive++;
    },
};
