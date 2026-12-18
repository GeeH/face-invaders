export default {
    id: 'ricochet',
    name: 'Ricochet',
    rarity: 'rare',
    describe: () => 'Bolts bounce +1 more time',
    apply: ({ arsenal }) => {
        arsenal.bounces++;
    },
};
