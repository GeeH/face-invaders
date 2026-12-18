<?php

namespace App\Events\Game;

/**
 * Starts a new run once the last one has ended. The game waits on the
 * game over screen for this (or the space bar) instead of restarting itself.
 */
class StartRun extends GameEvent
{
    public function broadcastAs(): string
    {
        return 'run.start';
    }

    /**
     * @return array{}
     */
    public function broadcastWith(): array
    {
        return [];
    }
}
