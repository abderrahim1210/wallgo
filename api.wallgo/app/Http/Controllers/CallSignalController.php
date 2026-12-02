<?php

namespace App\Http\Controllers;

use App\Events\CallSignalSent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CallSignalController extends Controller
{
    public function send(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'to_user_id' => ['required', 'integer', 'exists:users,id'],
            'signal' => ['required', 'array'],
            'signal.type' => ['required', 'string'],
            'signal.callId' => ['required', 'string'],
            'signal.conversationId' => ['nullable', 'integer'],
            'signal.callType' => ['nullable', 'string', 'in:audio,video'],
            'signal.status' => ['nullable', 'string', 'in:completed,cancelled'],
            'signal.duration' => ['nullable', 'integer', 'min:0'],
            'signal.endedAt' => ['nullable', 'date'],
            'signal.from' => ['nullable', 'array'],
            'signal.from.id' => ['nullable'],
            'signal.from.name' => ['nullable', 'string'],
            'signal.from.avatar' => ['nullable', 'string'],
            'signal.sdp' => ['nullable', 'array'],
            'signal.sdp.type' => ['required_with:signal.sdp', 'in:offer,answer'],
            'signal.sdp.sdp' => ['required_with:signal.sdp', 'string'],
            'signal.candidate' => ['nullable', 'array'],
        ]);

        $sender = $request->user();

        if ((int) $sender->id === (int) $validated['to_user_id']) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot send call signal to yourself.',
            ], 422);
        }

        broadcast(new CallSignalSent(
            senderId: $sender->id,
            targetUserId: (int) $validated['to_user_id'],
            signal: $validated['signal']
        ))->toOthers();

        return response()->json([
            'success' => true,
        ]);
    }
}
