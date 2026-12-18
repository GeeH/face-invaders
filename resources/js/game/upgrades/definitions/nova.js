export default {
    id: 'nova',
    name: 'Nova pulse',
    rarity: 'uncommon',
    describe: () => 'Blasts a shockwave, often',
    apply: ({ arsenal }) => {
        arsenal.nova++;
    },
};
