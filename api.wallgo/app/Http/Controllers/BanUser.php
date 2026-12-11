<?php

namespace App\Http\Controllers;

use App\Models\Follow;
use App\Models\User;
use App\Models\UserBlock;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class BanUser extends Controller
{
    public function blockedUsers()
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        $users = UserBlock::where('blocker_id', Auth::id())
            ->with('blocked:id,name,username,avatar_url')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (UserBlock $block) => [
                'id' => $block->blocked->id,
                'name' => $block->blocked->name,
                'username' => $block->blocked->username,
                'avatar_url' => $block->blocked->avatar_url,
            ]);

        return response()->json([
            'success' => true,
            'users' => $users,
        ]);
    }

    public function ban(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 404);
        }

        $user_id = Auth::id();
        $request->validate([
            'blocked_id' => ['required', 'numeric', 'exists:users,id'],
            'reason' => ['nullable', 'string', 'max:355']
        ]);


        $blockedId = (int) $request->blocked_id;
        if ($blockedId === (int) $user_id) {
            return response()->json([
                'success' => false,
                'message' => "You can't block yourself"
            ], 403);
        }
        $reason = trim((string) $request->reason);

        try {
            DB::transaction(function () use ($user_id, $blockedId, $reason) {
                Follow::where(function ($q) use ($user_id, $blockedId) {
                    $q->where('follower_id', $user_id)->where('following_id', $blockedId);
                })->orWhere(function ($q) use ($user_id, $blockedId) {
                    $q->where('follower_id', $blockedId)->where('following_id', $user_id);
                })->delete();

                $block = UserBlock::where('blocker_id', $user_id)
                    ->where('blocked_id', $blockedId)
                    ->first();

                if ($block) {
                    $block->update([
                        'reason' => $reason !== '' ? $reason : $block->reason,
                    ]);
                } else {
                    UserBlock::create([
                        'blocker_id' => $user_id,
                        'blocked_id' => $blockedId,
                        'reason' => $reason !== '' ? $reason : null,
                    ]);
                }
            });

            return response()->json([
                'success' => true,
                'message' => 'User blocked successfully'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function unblock(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        $authId = Auth::id();
        $request->validate([
            'blocked_id' => ['required', 'numeric', 'exists:users,id']
        ]);

        $blockedId = (int) $request->blocked_id;

        if ($blockedId === (int) $authId) {
            return response()->json([
                'success' => false,
                'message' => "You cannot unblock yourself"
            ], 403);
        }

        try {
            $blockUser = UserBlock::where('blocked_id', $blockedId)->where('blocker_id', $authId)->firstorFail();
            $blockUser->delete();

            return response()->json([
                'success' => true,
                'message' => 'Unblocked successfully'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }
}
