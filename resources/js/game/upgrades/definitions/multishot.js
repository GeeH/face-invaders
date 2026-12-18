export default {
    id: 'multishot',
    name: 'Multishot',
    rarity: 'uncommon',
    describe: () => '+1 bolt per shot, fanned out',
    apply: ({ arsenal }) => {
        arsenal.shots++;
    },
};
