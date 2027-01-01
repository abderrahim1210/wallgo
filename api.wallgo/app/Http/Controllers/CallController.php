<?php

namespace App\Http\Controllers;

use App\Events\CallStatusUpdated;
use App\Models\Call;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class CallController extends Controller
{
    public function accept(Request $request)
    {
        $resolved = $this->resolveAuthorizedCall($request);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }
        try {
            $updated = Call::whereKey($resolved->getKey())
                ->where('status', 'ringing')
                ->whereNull('accepted_at')
                ->update([
                    'accepted_at' => now(),
                    'started_at' => $resolved->started_at ?? now(),
                ]);

            if ($updated === 0) {
                return response()->json([
                    'success' => false,
                    'message' => 'This call is no longer available.',
                ], 409);
            }

            return response()->json([
                'success' => true,
                'call' => $resolved->fresh()
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }


    public function reject(Request $request)
    {
        $resolved = $this->resolveAuthorizedCall($request);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }
        try {
            $call = $this->finalizeWhileRinging($resolved, 'rejected', 0);

            return response()->json([
                'success' => true,
                'call' => $call
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function end(Request $request)
    {
        $resolved = $this->resolveAuthorizedCall($request);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }
        $validated = $request->validate([
            'status' => ['nullable', 'in:completed,cancelled'],
            'duration' => ['nullable', 'integer', 'min:0'],
        ]);
        try {
            $status = $validated['status'] ?? 'completed';
            $duration = $status === 'completed'
                ? ($validated['duration'] ?? $this->durationSinceStart($resolved))
                : 0;
            $call = $this->finalizeWhileRinging($resolved, $status, $duration);

            return response()->json([
                'success' => true,
                'call' => $call
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function missed(Request $request)
    {
        $resolved = $this->resolveAuthorizedCall($request);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }
        try {
            $call = $this->finalizeWhileRinging($resolved, 'missed', 0);

            return response()->json([
                'success' => true,
                'call' => $call,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function heartbeat(Request $request): JsonResponse
    {
        $resolved = $this->resolveAuthorizedCall($request);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        $updated = Call::whereKey($resolved->getKey())
            ->where('status', 'ringing')
            ->whereNotNull('accepted_at')
            ->update(['updated_at' => now()]);

        if ($updated === 0) {
            return response()->json([
                'success' => false,
                'message' => 'This call is no longer active.',
            ], 409);
        }

        return response()->json(['success' => true]);
    }

    private function finalizeWhileRinging(Call $call, string $status, int $duration): Call
    {
        $updated = Call::whereKey($call->getKey())
            ->where('status', 'ringing')
            ->update([
                'status' => $status,
                'ended_at' => now(),
                'duration' => $duration,
            ]);

        $call = $call->fresh();
        if ($updated > 0) {
            $this->broadcastCallStatus($call);
        }

        return $call;
    }

    private function broadcastCallStatus(Call $call): void
    {
        $conversationId = $call->message?->conversation_id;
        if ($conversationId === null) {
            throw new \LogicException('Call message is not associated with a conversation');
        }

        broadcast(new CallStatusUpdated((int) $conversationId, [
            'id' => (int) $call->id,
            'message_id' => (int) $call->message_id,
            'status' => $call->status,
            'duration' => $call->duration,
            'ended_at' => $call->ended_at ? Carbon::parse($call->ended_at)->toISOString() : null,
        ]));
    }

    private function durationSinceStart(Call $call): int
    {
        if (!$call->started_at) {
            return 0;
        }

        return (int) max(0, Carbon::parse($call->started_at)->diffInSeconds(now()));
    }

    private function resolveAuthorizedCall(Request $request): Call | JsonResponse
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }
        $request->validate([
            'call_id' => ['required', 'integer', 'exists:calls,id'],
            'conversation_id' => ['nullable', 'integer', 'exists:conversations,id'],
        ]);

        $user_id = Auth::id();

        $query = Call::where('id', (int) $request->call_id)->where(function ($q) use ($user_id) {
            $q->where('caller_id', $user_id)->orWhere('receiver_id', $user_id);
        });

        if ($request->filled('conversation_id')) {
            $query->whereHas('message', function ($messageQuery) use ($request) {
                $messageQuery->where('conversation_id', (int) $request->conversation_id);
            });
        }

        return $query->firstOrFail();
    }
}
