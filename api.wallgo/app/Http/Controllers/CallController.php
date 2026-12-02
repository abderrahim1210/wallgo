<?php

namespace App\Http\Controllers;

use App\Models\Call;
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
            $resolved->update([
                'started_at' => $resolved->started_at ?? now(),
            ]);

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
            $resolved->update([
                'status' => 'rejected',
                'ended_at' => now(),
            ]);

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

    public function end(Request $request)
    {
        $resolved = $this->resolveAuthorizedCall($request);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }
        try {
            $resolved->update([
                'status' => 'completed',
                'ended_at' => $resolved->ended_at ?? now(),
            ]);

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
