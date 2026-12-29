<?php

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\Page;
use App\Models\Story;
use App\Models\StoryView;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class StoryController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $myStories = Story::with(['user:id,username,name,avatar_url'])
            ->withExists([
                'views as is_seen' => function ($q) use ($user) {
                    $q->where('viewer_id', $user->id);
                }
            ])
            ->where('user_id', $user->id)
            ->where('expires_at', '>', now())
            ->whereNull('page_id')
            ->orderBy('created_at', 'asc')
            ->get();

        $friendsStories = Story::with(['user:id,username,name,avatar_url', 'page:id,name,logo_url'])
            ->withExists([
                'views as is_seen' => function ($q) use ($user) {
                    $q->where('viewer_id', $user->id);
                }
            ])
            ->withExists(['likes as is_liked' => function ($q) use ($user) {
                $q->where('user_id', $user->id);
            }])
            ->where('user_id', '!=', $user->id)
            ->whereNull('page_id')
            ->where('expires_at', '>', now())
            ->whereHas('user', function ($query) use ($user) {
                $query->whereHas('followers', function ($followers) use ($user) {
                    $followers->whereKey($user->id);
                })->orWhereHas('followings', function ($followings) use ($user) {
                    $followings->whereKey($user->id);
                });
            })
            ->orderBy('created_at', 'asc')
            ->get();

        $pagesStories = Story::with(['user:id,name,avatar_url', 'page:id,owner_id,name,logo_url'])
            ->withExists([
                'views as is_seen' => function ($q) use ($user) {
                    $q->where('viewer_id', $user->id);
                }
            ])
            ->withExists(['likes as is_liked' => function ($q) use ($user) {
                $q->where('user_id', $user->id);
            }])
            ->whereNotNull('page_id')
            ->where('expires_at', '>', now())
            ->whereHas('page', function ($q) use ($user) {
                $q->where('owner_id', $user->id)
                    ->orWhereHas('followers', function ($followers) use ($user) {
                        $followers->where('users.id', $user->id);
                    });
            })
            ->orderBy('created_at', 'asc')
            ->get();

        return response()->json([
            'success'         => true,
            'my_stories'      => $myStories,
            'friends_stories' => $friendsStories,
            'pages_stories'   => $pagesStories,
        ]);
    }

    public function create(Request $request): JsonResponse
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        $user = User::find(Auth::id());

        $validated = $request->validate([
            'type' => ['required', 'string', 'in:video,image,text'],
            'text_content' => ['nullable', 'string', 'max:355'],
            'caption' => ['nullable', 'string', 'max:355'],
            'media_url' => ['nullable', 'required_if:type,image,video', 'max:51200'],
            'expires_at' => ['nullable', 'string', 'in:12,24'],
            'public_id' => ['nullable', 'string', 'required_with:media_url'],
            'page_id' => ['nullable', 'integer', 'exists:pages,id'],
            'music' => 'nullable|array',
            'music.name' => 'required_with:music|string|max:255',
            'music.artist_name' => 'required_with:music|string|max:255',
            'music.audio' => 'required_with:music|url:https|max:2048',
            'music.shareurl' => 'required_with:music|url:https|max:2048',
        ]);

        $data = $request->all();
        $page = null;
        if ($request->filled('page_id')) {
            $page = Page::findOrFail((int) $request->input('page_id'));
            if ((int) $page->owner_id !== (int) $user->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to publish stories for this page'
                ], 403);
            }
        }

        $hours = (int) ($data['expires_at'] ?? 24);
        try {
            $textContent = isset($validated['text_content']) ? trim($validated['text_content']) ?: null : null;
            $caption     = isset($validated['caption']) ? trim($validated['caption']) ?: null : null;
            $mediaUrl    = isset($validated['media_url']) ? trim((string) $validated['media_url']) ?: null : null;
            $hours       = (int) ($validated['expires_at'] ?? 24);

            Story::create([
                'user_id'        => $user->id,
                'type'           => $validated['type'],
                'media_url'      => $mediaUrl,
                'public_id'      => $validated['public_id'] ?? null,
                'text_content'   => $textContent,
                'caption'        => $caption,
                'expires_at'     => now()->addHours($hours),
                'gradient_class' => $validated['gradient_class'] ?? null,
                'page_id'        => $page?->id,
                'music'          => $validated['music'] ?? null,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Story created successfully'
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function show(int $user_id)
    {
        if (!$user_id) return;
        $user = User::findOrFail($user_id);
        abort_unless($user->canBeViewedBy(Auth::user()), 404);
        $stories = Story::with(['user:id,username,avatar_url', 'page:id,name,logo_url'])->withCount('views')->withExists([
            'views as is_seen' => function ($q) {
                $q->where('viewer_id', Auth::id());
            }
        ])
            ->withExists(['likes as is_liked' => function ($q) {
                $q->where('user_id', Auth::id());
            }])
            ->where('user_id', $user->id)
            ->whereNull('page_id')
            ->where('expires_at', '>', now())
            ->orderBy('created_at', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'stories' => $stories
        ], 200);
    }

    public function showPage(int $page_id)
    {
        $page = Page::findOrFail($page_id);
        $userId = Auth::id();

        $stories = Story::with(['user:id,name,username,avatar_url', 'page:id,owner_id,name,logo_url'])
            ->withCount('views')
            ->withExists([
                'views as is_seen' => function ($q) use ($userId) {
                    $q->where('viewer_id', $userId);
                }
            ])
            ->withExists(['likes as is_liked' => function ($q) use ($userId) {
                $q->where('user_id', $userId);
            }])
            ->where('page_id', $page->id)
            ->where('expires_at', '>', now())
            ->orderBy('created_at', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'stories' => $stories
        ], 200);
    }

    public function incrementView(int $id)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        if (!$id) return response()->json(['success' => false, 'message' => 'Id required']);

        $viewerId = Auth::id();

        try {
            $story = Story::where('id', $id)->where('expires_at', '>', now())->first();
            if (!$story) {
                return response()->json([
                    'success' => false,
                    'message' => 'Story not found or expired'
                ], 404);
            }

            if ((int) $story->user_id !== $viewerId) {
                $view = StoryView::firstOrCreate([
                    'story_id' => $story->id,
                    'viewer_id' => $viewerId
                ]);

                if ($view->wasRecentlyCreated) {
                    $story->increment('views_count');
                }
            }

            $viewCount = StoryView::where('story_id', $story->id)->count();

            return response()->json([
                'success' => true,
                'views_count' => $viewCount
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function destroy(int $id): JsonResponse
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        $user_id = Auth::id();
        $story = Story::where('id', $id)->where('user_id', $user_id)->first();

        if (!$story) {
            return response()->json([
                'success' => false,
                'message' => 'Story not exist or permission denied'
            ], 403);
        }

        try {
            if ($story->media_url || $story->public_id) {
                $resourceType = $story->type === 'video' ? 'video' : 'image';
                $cloudinary = new CloudinaryActions();
                if ($story->public_id) {
                    $cloudinary->destroyByPublicId($story->public_id, $resourceType);
                } else {
                    $cloudinary->destroy($story->media_url);
                }
            }

            $story->views()->delete();
            $story->delete();

            return response()->json([
                'success' => true,
                'message' => 'Story deleted successfully'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function replyStory(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        $messageText = trim((string) $request->message);
        $story = Story::findOrFail((int) $request->story_id);
        $senderId = Auth::id();
        $receiverId = (int) $story->user_id;
        $request->validate([
            'message' => ['required', 'string', 'max:155'],
            'story_id' => ['required', 'integer', 'exists:stories,id']
        ]);

        try {
            $result = DB::transaction(function () use ($senderId, $receiverId, $story, $messageText) {
                $conversation = Conversation::whereHas('users', function ($q) use ($senderId) {
                    $q->where('users.id', $senderId);
                })
                    ->whereHas('users', function ($q) use ($receiverId) {
                        $q->where('users.id', $receiverId);
                    })
                    ->has('users', '=', 2)
                    ->first();

                if (!$conversation) {
                    $conversation = Conversation::create();

                    $conversation->users()->attach([$senderId, $receiverId]);
                }

                $msg = Message::create([
                    'conversation_id' => $conversation->id,
                    'sender_id'       => $senderId,
                    'content'         => $messageText,
                    'story_id'        => $story->id,
                    'is_read'         => false,
                ]);

                return [
                    'message'      => $msg,
                ];
            });

            return response()->json([
                'success'      => true,
                'message'      => 'Reply sent successfully',
                'conversation_user_id' => $story->user_id
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function viewers(Request $request, int $story_id)
    {
        $user = $request->user();

        $story = Story::where('id', $story_id)->where('user_id', $user->id)->first();

        if (!$story) {
            return response()->json([
                'success' => false,
                'message' => 'Story by this id not exist'
            ], 404);
        }

        $views = StoryView::forStoryWithViewers($story->id)->get();

        $viewers = $views->map(function ($view) {
            return [
                'id'        => $view->viewer?->id,
                'name'      => $view->viewer?->name,
                'username'  => $view->viewer?->username,
                'avatar_url' => $view->viewer?->avatar_url,
                'viewed_at' => $view->viewed_at ?? $view->created_at,
                'is_liked' => $view->is_liked
            ];
        })->filter(fn($item) => !is_null($item['id']))->values();

        return response()->json([
            'success'      => true,
            'views_count'  => $viewers->count(),
            'viewers'      => $viewers,
        ], 200);
    }

    public function hasStory(int $user_id)
    {
        $user = User::find($user_id);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not found',
            ], 404);
        }

        $currentUserId = Auth::id();

        $activeStoriesQuery = Story::where('user_id', $user->id)
            ->whereNull('page_id')
            ->where('expires_at', '>', now());

        $hasStories = (clone $activeStoriesQuery)->exists();

        $hasUnseen = $hasStories && (clone $activeStoriesQuery)
            ->whereDoesntHave('views', function ($q) use ($currentUserId) {
                $q->where('viewer_id', $currentUserId);
            })
            ->exists();

        return response()->json([
            'success' => true,
            'has_stories' => $hasStories,
            'has_unseen' => $hasUnseen,
        ], 200);
    }

    public function hasPageStory(int $page_id)
    {
        $page = Page::find($page_id);

        if (!$page) {
            return response()->json([
                'success' => false,
                'message' => 'Page not found',
            ], 404);
        }

        $currentUserId = Auth::id();
        $activeStoriesQuery = Story::where('page_id', $page->id)
            ->where('expires_at', '>', now());

        $hasStories = (clone $activeStoriesQuery)->exists();
        $hasUnseen = $hasStories && (clone $activeStoriesQuery)
            ->whereDoesntHave('views', function ($q) use ($currentUserId) {
                $q->where('viewer_id', $currentUserId);
            })
            ->exists();

        return response()->json([
            'success' => true,
            'has_stories' => $hasStories,
            'has_unseen' => $hasUnseen,
        ], 200);
    }
}
