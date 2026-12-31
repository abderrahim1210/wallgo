<?php

namespace App\Http\Controllers;

use App\Models\Follow;
use App\Models\Story;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class GetUsers extends Controller
{
    public function get()
    {
        $userId = Auth::id();
        if (!$userId) {
            return response()->json(['success' => false, 'message' => 'User not found'], 401);
        }

        try {
            $followingIds = Follow::where('follower_id', $userId)->pluck('following_id');

            $suggestedUsers = User::whereIn('id', function ($query) use ($followingIds) {
                $query->select('following_id')
                    ->from('follows')
                    ->whereIn('follower_id', $followingIds);
            })
                ->where('id', '!=', $userId)
                ->whereNotIn('id', $followingIds)
                ->select('id', 'name', 'username', 'avatar_url')
                ->take(10)
                ->get();

            $follows = User::with('followings:id,name,username,avatar_url')
                ->find($userId)
                ?->followings ?? collect();

            $targetUserIds = $suggestedUsers->pluck('id')
                ->merge($follows->pluck('id'))
                ->unique()
                ->values();

            $storiesByUser = $targetUserIds->isEmpty()
                ? collect()
                : Story::query()
                ->select('id', 'user_id')
                ->whereIn('user_id', $targetUserIds)
                ->whereNull('page_id')
                ->where('expires_at', '>', now())
                ->withExists(['views as is_seen' => fn($q) => $q->where('viewer_id', $userId)])
                ->get()
                ->groupBy('user_id');

            $attachStoryFlags = function ($users) use ($storiesByUser) {
                $users->each(function ($u) use ($storiesByUser) {
                    $mine = $storiesByUser->get($u->id);
                    $u->setAttribute('has_stories', (bool) $mine?->isNotEmpty());
                    $u->setAttribute('has_unseen', (bool) $mine?->contains(fn($s) => !$s->is_seen));
                });
            };

            $attachStoryFlags($suggestedUsers);
            $attachStoryFlags($follows);

            return response()->json([
                'success' => true,
                'users'   => $suggestedUsers,
                'follows' => $follows,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage(),
            ], 500);
        }
    }
}
