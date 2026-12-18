<?php

use App\Game\GameSettings;
use App\Models\Follower;
use App\Models\User;

beforeEach(function () {
    $this->streamer = User::factory()->create(['display_name' => 'GeeH', 'voting_window_seconds' => 45]);
});

it('returns the streamer, balance and faces for a run', function () {
    $response = $this->getJson(route('play.run', $this->streamer->play_token))
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('streamer', ['name' => 'GeeH', 'voting_window_seconds' => 45])
        ->assertJsonCount(100, 'faces')
        ->assertJsonStructure(['faces' => [['id', 'name', 'avatar', 'fallback']]]);

    // Key order doesn't matter to the game, so compare loosely.
    expect($response->json('balance'))->toEqual([
        'starting_health' => 5,
        'enemies_per_wave' => 10,
        'extra_enemies_per_wave' => 2,
        'enemy_health' => 1,
        'bullet_damage' => 1,
        'enemy_speed' => 200,
        'extra_enemy_speed_per_wave' => 20,
        'special_enemy_every_waves' => 5,
        'special_enemy_intro_size' => 0.4,
        'special_enemy_mix' => 0.15,
        'tank_health' => 3,
        'tank_speed' => 0.6,
        'splitter_pieces' => 3,
        'splitter_piece_speed' => 1.5,
        'fire_rate' => 1.5,
        'turn_speed' => 180,
        'attack_speed_upgrade' => 0.25,
        'turn_speed_upgrade' => 0.25,
        'heal_upgrade' => 3,
        'upgrade_options_per_vote' => 3,
        'rarity_weight_common' => 60,
        'rarity_weight_uncommon' => 30,
        'rarity_weight_rare' => 12,
        'rarity_weight_legendary' => 4,
        'multishot_spread' => 0.14,
        'blast_radius' => 70,
        'blast_radius_per_stack' => 25,
        'chain_range' => 210,
        'blade_orbit' => 100,
        'blade_spin' => 3.2,
        'drone_fire_interval_ms' => 700,
        'nova_interval_ms' => 6000,
        'nova_min_interval_ms' => 1800,
        'nova_radius' => 250,
        'nova_knockback' => 60,
    ]);
});

it('puts followers first, then stock faces', function () {
    Follower::factory()->for($this->streamer, 'streamer')->count(2)->create();

    $faces = $this->getJson(route('play.run', $this->streamer->play_token))->json('faces');

    expect(collect($faces)->take(2)->pluck('id')->all())
        ->toEqualCanonicalizing($this->streamer->followers()->pluck('provider_user_id')->all())
        ->and($faces[2]['id'])->toStartWith('stock-')
        ->and($faces[0]['fallback'])->toContain('/avatars/stock/');
});

it('reads balance at the start of every run', function () {
    config(['game.balance.starting_health' => 9]);

    $this->getJson(route('play.run', $this->streamer->play_token))
        ->assertJsonPath('balance.starting_health', 9);
});

it('uses the admin\'s balance over the defaults', function () {
    GameSettings::save(['starting_health' => 12, 'fire_rate' => '2.5']);

    $this->getJson(route('play.run', $this->streamer->play_token))
        ->assertJsonPath('balance.starting_health', 12)
        ->assertJsonPath('balance.fire_rate', 2.5)
        ->assertJsonPath('balance.enemy_speed', 200);
});

it('sends as many faces as configured', function () {
    config(['game.faces_per_run' => 7]);

    $this->getJson(route('play.run', $this->streamer->play_token))->assertJsonCount(7, 'faces');
});

it('returns 404 for an unknown token', function () {
    $this->getJson(route('play.run', 'not-a-real-token'))->assertNotFound();
});

it('limits how often a run can be started', function () {
    $url = route('play.run', $this->streamer->play_token);

    for ($i = 0; $i < 30; $i++) {
        $this->getJson($url)->assertOk();
    }

    $this->getJson($url)->assertTooManyRequests();
});

it('gives new streamers a 30 second voting window', function () {
    expect(User::factory()->create()->fresh()->voting_window_seconds)->toBe(30);
});

it('tells the game page where to load runs from', function () {
    $this->get($this->streamer->playUrl())
        ->assertSee('data-run-url="'.route('play.run', $this->streamer->play_token).'"', escape: false);
});
