export default {
    id: 'piercing',
    name: 'Piercing rounds',
    rarity: 'uncommon',
    describe: () => 'Bolts punch through +1 rock',
    apply: ({ arsenal }) => {
        arsenal.pierce++;
    },
};
