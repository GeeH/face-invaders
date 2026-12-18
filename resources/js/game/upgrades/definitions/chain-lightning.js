export default {
    id: 'chain-lightning',
    name: 'Chain lightning',
    rarity: 'rare',
    describe: () => 'Hits arc to +1 more rock',
    apply: ({ arsenal }) => {
        arsenal.chain++;
    },
};
