export default {
    id: 'max-health',
    name: 'Max Health',
    rarity: 'common',
    describe: () => 'One extra life',
    apply: ({ state }) => {
        state.addMaxHealth(1);
    },
};
