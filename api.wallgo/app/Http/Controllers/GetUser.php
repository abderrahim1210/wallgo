<?php

namespace App\Http\Controllers;

use App\Models\Follow;
use App\Models\Post;
use App\Models\ProfileView;
use App\Models\Reel;
use App\Models\User;
use App\Models\UserBlock;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class GetUser extends Controller
{
    public function index($id = null)
    {
        $viewer = Auth::user();
        $userId = $id ?: $viewer->id;
        $user = User::withCount(['followers', 'followings'])->findOrFail($userId);

        $isOwner = (int) $user->id === (int) $viewer->id;
        $isModerator = in_array($viewer->role, ['admin', 'moderator'], true);
        $canView = $isOwner || $isModerator || $user->canBeViewedBy($viewer);

        $myFollowings = Follow::where('follower_id', $viewer->id)->pluck('following_id')->flip();
        $map = fn($u) => [
            'id' => $u->id,
            'name' => $u->name,
            'username' => $u->username,
            'avatar_url' => $u->avatar_url,
            'is_following' => $myFollowings->has($u->id),
        ];

        $profile = $isOwner || $isModerator
            ? $user
            : $user->only($canView
                ? ['id', 'name', 'username', 'avatar_url', 'banner_url', 'bio', 'visibility', 'views_count', 'location', 'birth', 'status', 'gender']
                : ['id', 'name', 'username', 'avatar_url', 'banner_url', 'bio', 'visibility', 'views_count']);

        return response()->json([
            'success' => true,
            'user' => $profile,
            'stats' => [
                'postsCount' => Post::where('user_id', $user->id)->whereNull('postable_id')->count(),
                'followers_count' => $user->followers_count,
                'followings_count' => $user->followings_count,
            ],
            'followers_list' => $canView ? $user->followers()->get()->map($map) : [],
            'followings_list' => $canView ? $user->followings()->get()->map($map) : [],
            'can_view_connections' => $canView,
            'blocked' => $this->checkBlock($user->id, $viewer->id),
        ]);
    }
    public function getPosts($id = null)
    {
        $viewer = Auth::user();
        $authenticated_user = $viewer?->id;
        $user_id = empty($id) ? $authenticated_user : $id;

        try {
            $profile = User::find($user_id);
            $canViewPosts = $profile?->canBeViewedBy($viewer) ?? false;
            $posts = [];
            $blocked = !($viewer?->isModerator() ?? false) && $this->checkBlock($user_id, $authenticated_user);
            if ($blocked) {
                return response()->json([
                    'success' => true,
                    'message' => 'User blocked',
                    'blocked' => true,
                    'posts' => []
                ], 200);
            }

            if ($canViewPosts) {
                $posts = Post::with(['user:id,name,username,avatar_url', 'postable:id,name,logo_url'])->withCount(['likes', 'comments'])
                    ->withExists(['likes as is_liked' => function ($q) use ($authenticated_user) {
                        $q->where('user_id', $authenticated_user);
                    }])->withExists(['bookmarks as is_saved' => function ($q) use ($authenticated_user) {
                        $q->where('user_id', $authenticated_user);
                    }])->where('user_id', $user_id)->whereNull('postable_id')->when((int) $user_id !== (int) $authenticated_user, function ($q) {
                        $q->where('visibility', 'public')->where(function ($subQuery) {
                            $subQuery->whereNull('schedule_time')->orWhere('schedule_time', '<=', now());
                        });
                    })->latest()->paginate(10);
            } else {
                $posts = Post::where('id', 0)->paginate(10);
            }
            return response()->json([
                'success' => true,
                'posts' => $posts,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function getReels($id = null)
    {
        $viewer = Auth::user();
        $authenticated_user = $viewer?->id;
        $user_id = empty($id) ? $authenticated_user : $id;

        try {
            $profile = User::find($user_id);
            $canViewReels = $profile?->canBeViewedBy($viewer) ?? false;
            $reels = [];
            $blocked = !($viewer?->isModerator() ?? false) && $this->checkBlock($user_id, $authenticated_user);
            if ($blocked) {
                return response()->json([
                    'success' => true,
                    'message' => 'User blocked',
                    'blocked' => true,
                    'reels' => []
                ], 200);
            }

            if ($canViewReels) {
                $reels = Reel::with(['user:id,username,name,avatar_url', 'comments'])
                    ->where('user_id', $user_id)
                    ->where(function ($query) {
                        $query->whereNull('reelable_id')
                            ->orWhere('reelable_id', 0);
                    })
                    ->when((int) $user_id !== (int) $authenticated_user, function ($q) {
                        $q->where('visibility', 'public');
                    })
                    ->orderByDesc('id')
                    ->paginate(10);
            } else {
                $reels = Reel::where('id', 0)->paginate(10);
            }
            return response()->json([
                'success' => true,
                'reels' => $reels
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    private function checkBlock(int $userId, ?int $authId): bool
    {
        if (!$authId) {
            return false;
        }

        if ((int) $userId === (int) $authId) {
            return false;
        }

        return UserBlock::where('blocker_id', $authId)->where('blocked_id', $userId)->exists();
    }

    public function incrementViews(string $id)
    {
        $user_id = Auth::id();
        if (!$user_id) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }
        $user = User::find($id);
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not exist'
            ]);
        }

        try {
            if ($user_id !== $user->id) {
                $existingView = ProfileView::where('profile_id', $user->id)->where('user_id', $user_id)->first();
                if (!$existingView) {
                    ProfileView::create([
                        'user_id' => $user_id,
                        'profile_id' => $user->id
                    ]);
                    $user->increment('views_count');
                }
            }


            return response()->json([
                'success' => true,
                'views_count' => $user->fresh()->views_count
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error : ' . $e->getMessage()
            ], 500);
        }
    }
}
