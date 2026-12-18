<?php

namespace App\Http\Controllers;

use App\Events\Game\StartRun;
use App\Models\User;
use Illuminate\Http\JsonResponse;

/**
 * The streamer starts the next run from a secret URL they can put on a
 * Stream Deck button. GET works too, for Stream Deck's built-in Website action.
 */
class StartRunController extends Controller
{
    public function __invoke(string $token): JsonResponse
    {
        StartRun::dispatch(User::where('play_token', $token)->firstOrFail());

        return response()->json(['message' => 'Starting a new run.']);
    }
}
