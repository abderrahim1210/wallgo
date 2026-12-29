<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\NewPasswordController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\BanUser;
use App\Http\Controllers\BookmarkController;
use App\Http\Controllers\CallController;
use App\Http\Controllers\CallSignalController;
use App\Http\Controllers\CommentController;
use App\Http\Controllers\ContentPerferenceController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\EditProfile;
use App\Http\Controllers\FollowController;
use App\Http\Controllers\ForgotPassword;
use App\Http\Controllers\GetUser;
use App\Http\Controllers\GetUsers;
use App\Http\Controllers\GroupController;
use App\Http\Controllers\Like as ControllersLike;
use App\Http\Controllers\Messages;
use App\Http\Controllers\Messenger;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PageController;
use App\Http\Controllers\Post;
use App\Http\Controllers\PresenceController;
use App\Http\Controllers\ProfileAnalyticsController;
use App\Http\Controllers\ReelController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\Settings;
use App\Http\Controllers\StoryController;
use App\Http\Controllers\UpdatePageGroup;
use App\Models\Group;
use App\Models\Notification;
use App\Models\Page;
use App\Models\Post as ModelsPost;
use App\Models\Search;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;

Route::get('/user', function () {
    $user = Auth::user();
    if (!$user) {
        return response()->json(['success' => false], 401);
    }
    return response()->json(['success' => true, 'user' => [
        'id' => $user->id,
        'email' => $user->email,
        'username' => $user->username,
        'name' => $user->name,
        'avatar_url' => $user->avatar_url,
        'visibility' => $user->visibility,
        'emails_likes_notifications' => $user->emails_likes_notifications,
        'new_follower_alerts' => $user->new_follower_alerts,
        'role' => $user->role,
        'account_status' => $user->account_status,
    ]]);
});

Route::get('/get_user/{id?}', [GetUser::class, 'index']);

Route::middleware(['auth:sanctum', 'check.account.status', 'active'])->group(function () {
    Route::post('/edit_profile', [EditProfile::class, 'edit']);

    Route::post('/settings', [Settings::class, 'update']);

    Route::post('/send_report', [ReportController::class, 'send']);

    Route::get('/get_suggested_users', [GetUsers::class, 'get']);

    Route::post('/add_follow', [FollowController::class, 'add_follow']);

    Route::get('/check_follow/{id}', [FollowController::class, 'checkFollow']);

    Route::delete('/logout', [AuthenticatedSessionController::class, 'destroy']);

    Route::get('/follows', function () {
        $user_id = Auth::id();
        $follows = User::find($user_id)->followings;
        return response()->json([
            'follows' => $follows
        ]);
    });

    Route::post('/add_like', [ControllersLike::class, 'create']);

    Route::get('/my_posts', [GetUser::class, 'getPosts']);

    Route::get('/get_posts/{id?}', [GetUser::class, 'getPosts']);
    Route::get('/get_reels/{id?}', [GetUser::class, 'getReels']);

    Route::get('/get_my_pages', function () {
        $user_id = Auth::id();
        $pages = Page::select('id', 'owner_id', 'name')->where('owner_id', $user_id)->get();
        return response()->json([
            'success' => true,
            'pages' => $pages
        ]);
    });

    Route::get('/get_my_groups', function () {
        $user_id = Auth::id();
        $groups = Group::select('id', 'owner_id', 'name')->where('owner_id', $user_id)->get();
        return response()->json([
            'success' => true,
            'groups' => $groups
        ]);
    });

    Route::get('/post_preview/{id}', function ($id) {
        if (!$id) {
            return response()->json([
                'success' => false,
                'message' => "Id required for return informations"
            ], 404);
        }
        $user_id = Auth::id();
        $viewer = Auth::user();

        try {
            $post = ModelsPost::withCount(['likes', 'comments'])->with(['user:id,username,name,avatar_url,visibility', 'postable:id,name,logo_url'])->withExists(['likes as is_liked' => function ($query) use ($user_id) {
                $query->where('user_id', $user_id);
            }])->withExists(['bookmarks as is_saved' => function ($q) use ($user_id) {
                $q->where('user_id', $user_id);
            }])
                ->find($id);
            if (!$post || !$post->user?->canBeViewedBy($viewer)) {
                return response()->json([
                    'success' => false,
                    'message' => "Post by id $id not found"
                ], 404);
            }

            return response()->json([
                'success' => true,
                'post' => $post
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ]);
        }
    });

    Route::get('/search', [SearchController::class, 'search']);

    Route::prefix('/posts')->group(function () {
        Route::get('/', [Post::class, 'index']);
        Route::get('/saved', [BookmarkController::class, 'index']);
        Route::post('/create', [Post::class, 'create']);
        Route::post('/{id}/view', [Post::class, 'incrementViews']);
        Route::put('/{id}/update', [Post::class, 'update']);
        Route::delete('/{id}', [Post::class, 'destroy']);
    });

    Route::prefix('/post')->group(function () {
        Route::get('/{id}', function ($id) {
            if (empty($id)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Post id required'
                ]);
            }
            try {
                $post = ModelsPost::with('user')->findOrFail($id);
                if (!$post->user?->canBeViewedBy(Auth::user())) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Post not found.',
                    ], 404);
                }
                return response()->json([
                    'success' => true,
                    'post' => $post
                ]);
            } catch (\Exception $e) {
                return response()->json([
                    'success' => false,
                    'message' => 'Failed : ' . $e->getMessage()
                ]);
            }
        });
        Route::post('/save', [BookmarkController::class, 'save']);
    });

    Route::prefix('/reels')->group(function () {
        Route::post('/create', [ReelController::class, 'create']);
        Route::put('/{id}/edit', [ReelController::class, 'update']);
        Route::get('/', [ReelController::class, 'index']);
        Route::get('/{id}', [ReelController::class, 'show']);
        Route::get('/{id}/preview', [ReelController::class, 'preview']);
        Route::delete('/{id}', [ReelController::class, 'destroy']);
        Route::post('/{id}/view', [ReelController::class, 'incrementViews']);
    });

    Route::prefix('/groups')->group(function () {
        Route::get('/', [GroupController::class, 'index']);
        Route::get('/requests', [GroupController::class, 'requests']);
        Route::get('/{group_id}/followers', [GroupController::class, 'followers']);
        Route::post('/create', [GroupController::class, 'store']);
        Route::put('/{id}', [UpdatePageGroup::class, 'update']);
        Route::delete('/{id}', [GroupController::class, 'destroy']);
        Route::delete('/{group_id}/{post_id}', [GroupController::class, 'deletePost']);
        Route::delete('/delete_reel/{id}/{reel_id}/{type}', [GroupController::class, 'deleteReel']);
        Route::delete('/{group_id}/remove_member/{user_id}', [GroupController::class, 'removeMember']);
    });

    Route::prefix('/pages')->group(function () {
        Route::get('/', [PageController::class, 'index']);
        Route::get('/{page_id}/followers', [PageController::class, 'followers']);
        Route::post('/create', [PageController::class, 'store']);
        Route::post('/follow', [PageController::class, 'follow']);
        Route::patch('/{id}/impression', [UpdatePageGroup::class, 'incrementView']);
        Route::put('/{id}', [UpdatePageGroup::class, 'update']);
        Route::delete('/{id}', [PageController::class, 'destroy']);
        Route::delete('/{page_id}/remove_member/{user_id}', [PageController::class, 'removeMember']);
        Route::delete('/delete_comment/{page_id}/{comment_id}', [PageController::class, 'deleteComment']);
    });

    Route::prefix('/notifications')->group(function () {
        Route::get('/', [NotificationController::class, 'index']);
        Route::get('/all', [NotificationController::class, 'all']);
        Route::get('/noread', [NotificationController::class, 'not_read']);
        Route::post('/is_read/{type?}', [NotificationController::class, 'mark_as_read']);
        Route::get('/not_read', function () {
            if (!Auth::check()) {
                return response()->json([
                    'success' => false,
                    'message' => 'User unauthorized'
                ], 401);
            }

            $user_id = Auth::id();
            $notifications = Notification::where('notifiable_id', $user_id)->whereNull('read_at')->count();
            return response()->json([
                'success' => true,
                'notifications' => $notifications
            ]);
        });
    });

    Route::prefix('/analytics')->group(function () {
        Route::get('/profile', [ProfileAnalyticsController::class, 'show']);
        Route::get('/pages/{page}', [ProfileAnalyticsController::class, 'page']);
    });

    Route::prefix('/comments')->group(function () {
        Route::get('/{type?}/{id}', [CommentController::class, 'index']);
        Route::post('/create', [CommentController::class, 'create']);
        Route::delete('/{id}', [CommentController::class, 'destroy']);
    });

    Route::get('/searches', function () {
        $results = Search::where('searchs_count', '>=', 100)->limit(3)->get();
        return response()->json([
            'success' => true,
            'searches' => $results
        ]);
    });

    Route::get('/check_follow_group', [GroupController::class, 'checkFollow']);

    Route::post('/send_request', [GroupController::class, 'send_req']);

    Route::post('/request/change_status', [GroupController::class, 'changeStatus']);

    Route::get('/last_searches', [SearchController::class, 'get_searches']);

    Route::delete('/searches/{id}', [SearchController::class, 'deleteTerm']);

    Route::post('/profiles/{id}/view', [GetUser::class, 'incrementViews']);

    Route::prefix('/messenger')->group(function () {
        Route::get('/', [Messenger::class, 'index']);
        Route::get('/{id}', [Messenger::class, 'show']);
        Route::put('/read_conversation', [Messenger::class, 'read_conversation']);
        Route::put('/change_theme', [Messenger::class, 'change_theme']);
    });

    Route::prefix('/messages')->group(function () {
        Route::post('/send', [Messages::class, 'send']);
        Route::post('/send_audio', [Messages::class, 'send_audio']);
        Route::get('/conversation', [Messages::class, 'messages']);
        Route::put('/edit', [Messages::class, 'update']);
        Route::delete('/{id}', [Messages::class, 'destroy']);
    });

    Route::prefix('/conversations')->group(function () {
        Route::delete('/{id}/{type}', [ConversationController::class, 'destroy']);
        Route::post('/{id}/typing', [ConversationController::class, 'typing']);
    });

    Route::prefix('/presence')->group(function () {
        Route::post('/ping', [PresenceController::class, 'ping']);
        Route::post('/offline', [PresenceController::class, 'offline']);
    });

    Route::post('/calls/signal', [CallSignalController::class, 'send']);

    Route::prefix('/calls')->group(function () {
        Route::patch('/accept', [CallController::class, 'accept']);
        Route::patch('/reject', [CallController::class, 'reject']);
        Route::patch('/missed', [CallController::class, 'missed']);
        Route::patch('/end', [CallController::class, 'end']);
    });

    Route::prefix('/stories')->group(function () {
        Route::get('/', [StoryController::class, 'index']);
        Route::post('/create', [StoryController::class, 'create']);
        Route::get('/page/{page_id}', [StoryController::class, 'showPage']);
        Route::get('/{user_id}', [StoryController::class, 'show']);
        Route::delete('/{id}', [StoryController::class, 'destroy']);
        Route::post('/{id}/view', [StoryController::class, 'incrementView']);
        Route::post('/reply', [StoryController::class, 'replyStory']);
        Route::get('/views/{story_id}', [StoryController::class, 'viewers']);
        Route::get('/has_story/{user_id}', [StoryController::class, 'hasStory']);
        Route::get('/has_page_story/{page_id}', [StoryController::class, 'hasPageStory']);
    });

    Route::get('/blocked-users', [BanUser::class, 'blockedUsers']);
    Route::post('/ban', [BanUser::class, 'ban']);
    Route::delete('/unblock', [BanUser::class, 'unblock']);

    Route::get('/perference/{target}/{targetId}', [ContentPerferenceController::class, 'index'])->whereNumber('targetId');
    Route::post('/perference/{action}', [ContentPerferenceController::class, 'perference']);

    Route::delete('/account', [AccountController::class, 'destroy']);
    Route::post('/account/deactivate', [AccountController::class, 'deactivate'])->middleware('throttle:5,1');
});

Route::middleware(['auth:sanctum', 'role:admin,moderator', 'check.account.status', 'active'])->prefix('admin')->group(function () {
    Route::get('/stats', [AdminController::class, 'stats']);

    Route::get('/reports', [AdminController::class, 'reports']);
    Route::post('/reports/{report}/handle', [AdminController::class, 'handleReport']);

    Route::get('/users', [AdminController::class, 'users']);
    Route::patch('/users/{user}/role', [AdminController::class, 'updateUserRole']);
    Route::post('/users/{user}/toggle-ban', [AdminController::class, 'toggleUserBan']);
    Route::delete('/content/{type}/{id}', [AdminController::class, 'deleteModeratedContent'])
        ->whereIn('type', ['post', 'reel', 'story', 'comment'])
        ->whereNumber('id');
});

Route::post('/send_link_email', [ForgotPassword::class, 'send_link']);

Route::post('/reset_password', [NewPasswordController::class, 'store']);

Route::middleware(['throttle:5,1'])->group(function () {
    Route::get('/groups/{id}', [GroupController::class, 'show']);
    Route::get('/pages/{id}', [PageController::class, 'show']);

    Route::get('/groups/{id}/posts', [GroupController::class, 'posts']);
    Route::get('/groups/{id}/reels', [GroupController::class, 'reels']);
    Route::get('/pages/{id}/posts', [PageController::class, 'posts']);
    Route::get('/pages/{id}/reels', [PageController::class, 'reels']);
});

Route::get('/music', function (Request $request) {
    return Http::get('https://api.jamendo.com/v3.0/tracks/', [
        'client_id' => config('services.jamendo.client_id'),
        'format' => 'json',
        'limit' => 20,
        'search' => $request->query('q'),
        'ccnd' => 'false',
    ])->throw()->json('results');
})->middleware('throttle:30,1');

require __DIR__ . '/auth.php';
