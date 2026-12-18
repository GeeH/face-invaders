import Phaser from 'phaser';
import { HEIGHT, WIDTH } from './config';
import { parseGive } from './arsenal';
import { listen } from './live';
import { initSfx, toggleMute } from './sfx';
import BootScene from './scenes/BootScene';
import GameScene from './scenes/GameScene';
import HudScene from './scenes/HudScene';
import VoteScene from './scenes/VoteScene';

const parent = document.getElementById('game');

// Add ?debug to the game URL to see physics hitboxes. It also drives the game loop with
// timers instead of requestAnimationFrame, so it keeps running in headless browsers.
const params = new URLSearchParams(window.location.search);
const debug = params.has('debug');

// ?local-vote lets keys 1–N pick the upgrade (for development and demos);
// ?vote-seconds=N shortens local votes while testing.
// ?mute starts with sound off; M toggles it (and is remembered in this browser).
// ?give=multishot*3,blades starts every run with those upgrades (with ?local-vote or ?debug).

const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: WIDTH,
    height: HEIGHT,
    // Black, like an arcade screen, so the neon glows as it should.
    backgroundColor: '#000000',
    physics: {
        default: 'arcade',
        arcade: { debug },
    },
    fps: debug ? { forceSetTimeOut: true, target: 60 } : {},
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, GameScene, HudScene, VoteScene],
    callbacks: {
        postBoot: (game) => initSfx(game, { muted: params.has('mute') }),
        preBoot: (game) => {
            game.registry.set('streamer', parent.dataset.streamer);
            game.registry.set('runUrl', parent.dataset.runUrl);
            game.registry.set('voteUrl', parent.dataset.voteUrl);
            game.registry.set('localVote', debug || params.has('local-vote'));
            // OBS gives browser sources window.obsstudio. Anywhere else, the number keys pick too.
            game.registry.set('keyPick', debug || params.has('local-vote') || typeof window.obsstudio === 'undefined');
            game.registry.set('voteSeconds', Number(params.get('vote-seconds')) || null);
            game.registry.set('give', debug || params.has('local-vote') ? parseGive(params.get('give')) : []);
        },
    },
});

window.addEventListener('keydown', (event) => {
    if (event.key === 'm' || event.key === 'M') {
        toggleMute();
    }
});

// Live events from Laravel are passed on as game events for whichever scene cares.
listen(parent.dataset.channel, {
    ping: (payload) => game.events.emit('ping', payload),
    'vote.tally': (payload) => game.events.emit('vote.tally', payload),
    'vote.closed': (payload) => game.events.emit('vote.closed', payload),
    'run.start': (payload) => game.events.emit('run.start', payload),
});

if (debug) {
    window.faceInvaders = game;
}
