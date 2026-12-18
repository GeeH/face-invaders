export default {
    id: 'blades',
    name: 'Orbiting blades',
    rarity: 'rare',
    describe: () => '+1 blade circles your ship',
    apply: ({ arsenal }) => {
        arsenal.blades++;
    },
};
