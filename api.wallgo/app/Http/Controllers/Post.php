<?php

namespace App\Http\Controllers;

use App\Models\ContentPerfernce;
use App\Models\Group;
use App\Models\Page;
use App\Models\Post as ModelsPost;
use App\Models\PostView;
use App\Models\Report;
use App\Models\User;
use BcMath\Number;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Carbon;

class Post extends Controller
{
    private const POST_EDIT_WINDOW_HOURS = 1;

    public function create(Request $request)
    {
        $request->validate([
            'content' => ['nullable', 'string', 'max:255', 'required_without:media_url'],
            'post_type' => ['string', 'in:regular,time_capsule,schedule_time'],
            'schedule_time' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date'],
            'unlock_time' => ['nullable', 'date'],
            'capsule_status' => ['nullable', 'string', 'in:published,active'],
            'media_url' => ['nullable', 'string'],
            'postable_id' => ['nullable'],
            'postable_type' => ['nullable', 'string', 'in:page,group'],
            'visibility' => ['nullable', 'string', 'in:public,private'],
            'media_type' => ['nullable', 'string', 'in:video,image'],
            'is_anonymous' => ['sometimes', 'boolean']
        ]);

        $data = $request->all();

        $user = User::findOrFail(Auth::id());
        if (!$user) return response()->json(['success' => false, 'message' => 'User unauthorized'], 401);
        try {
            if (empty($data['media_url']) && empty($data['content'])) {
                return response()->json([
                    'success' => false,
                    'message' => "Content can't be a empty"
                ]);
            }

            $postable = null;
            $type = $request->postable_type;
            $postable_id = (int) $request->postable_id;
            if ($postable_id && $type) {
                switch ($type) {
                    case 'page':
                        $postable = Page::find($postable_id);
                        if (!$postable) return response()->json(['success' => false, 'message' => 'Page by this id not found']);
                        break;
                    case 'group':
                        $postable = Group::find($postable_id);
                        if (!$postable) return response()->json(['success' => false, 'message' => 'Group by this id not found']);
                        break;
                }
            }

            $isAnonymous = $request->boolean('is_anonymous');
            if ($isAnonymous && !($postable instanceof Group)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Anonymous posts are only available in groups'
                ], 422);
            }
            if ($isAnonymous && (int) $postable->owner_id !== (int) $user->id && !$postable->followers()->where('users.id', $user->id)->exists()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Only group members can publish anonymously'
                ], 403);
            }

            ModelsPost::create([
                'user_id' => $user->id,
                'content' => $data['content'],
                'schedule_time' => $request->filled('schedule_time')
                    ? Carbon::parse($request->input('schedule_time'))->utc()->format('Y-m-d H:i:s')
                    : null,
                'expires_at' => $data['expires_at'] ?? null,
                'unlock_time' => $request->filled('unlock_time')
                    ? Carbon::parse($request->input('unlock_time'))->utc()->format('Y-m-d H:i:s')
                    : null,
                'capsule_status' => $data['capsule_status'] ?? null,
                'media_url' => $data['media_url'] ?? null,
                'visibility' => $data['visibility'] ?? 'public',
                'post_type' => $data['post_type'] ?? 'regular',
                'postable_id' => $postable->id ?? null,
                'postable_type' => $postable ? get_class($postable) : null,
                'media_type' => $data['media_type'] ?? null,
                'is_anonymous' => $isAnonymous
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Post uploaded successfully'
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => "Upload failed : " . $e->getMessage()
            ]);
        }
    }


    public function index()
    {
        $user = User::findOrFail(Auth::id());
        $user_id = $user->id;
        try {
            if ($user) {
                $postsQuery = ModelsPost::withCount(['likes', 'comments'])->with(['user:id,username,name,avatar_url,visibility', 'postable' => function ($morphTo) {
                    $morphTo->morphWith([
                        Group::class => [],
                        Page::class  => [],
                    ]);
                },])->withExists(['likes as is_liked' => function ($query) use ($user_id) {
                    $query->where('user_id', $user_id);
                }])->withExists(['user as is_owner' => function ($q) use ($user_id) {
                    $q->where('id', $user_id);
                }])->withExists(['bookmarks as is_saved' => function ($q) use ($user_id) {
                    $q->where('user_id', $user_id);
                }])
                    ->whereHas('user', function ($q) use ($user_id) {
                        $q->where('visibility', 'public')
                            ->orWhere('id', $user_id)
                            ->orWhere(function ($privateQ) use ($user_id) {
                                $privateQ->where('visibility', 'private')
                                    ->whereHas('followers', function ($f) use ($user_id) {
                                        $f->where('follower_id', $user_id);
                                    });
                            });
                    })
                    ->where('visibility', 'public')
                    ->where(function ($query) use ($user_id) {
                        $query->whereNull('schedule_time')
                            ->orWhere('schedule_time', '<=', now())
                            ->orWhere('user_id', $user_id);
                    })
                    ->where(function ($query) use ($user_id) {
                        $query
                            ->whereNull('postable_type')

                            ->orWhere('postable_type', Page::class)

                            ->orWhere(function ($q) {
                                $q->where('postable_type', Group::class)
                                    ->whereHasMorph('postable', [Group::class], fn($g) => $g->where('visibility', 'public'));
                            })

                            ->orWhere(function ($q) use ($user_id) {
                                $q->where('postable_type', Group::class)
                                    ->whereHasMorph(
                                        'postable',
                                        [Group::class],
                                        fn($g) =>
                                        $g->whereHas('followers', fn($f) => $f->where('user_id', $user_id))
                                    );
                            });
                    });
                $posts = ContentPerfernce::personalizeFeed($postsQuery, $user_id)
                    ->orderByRaw('views_count DESC, RANDOM()')
                    ->paginate(10);

                $stories = \App\Models\Story::query()
                    ->select('id', 'user_id')
                    ->whereIn('user_id', $posts->pluck('user_id')->unique())
                    ->whereNull('page_id')
                    ->where('expires_at', '>', now())
                    ->withExists(['views as is_seen' => fn($q) => $q->where('viewer_id', $user_id)])
                    ->get()
                    ->groupBy('user_id');

                $posts->getCollection()->each(function ($post) use ($stories) {
                    $mine = $stories->get($post->user_id);

                    $post->user?->setAttribute('has_stories', (bool) $mine);
                    $post->user?->setAttribute('has_unseen', (bool) $mine?->contains(fn($s) => !$s->is_seen));
                });
                return response()->json([
                    'success' => true,
                    'posts' => $posts
                ]);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ]);
        }
    }

    public function update(Request $request, $id)
    {
        $user = User::findOrFail(Auth::id());
        if (!$user) return response()->json(['success' => false, 'message' => 'User not found'], 401);
        $post = ModelsPost::where('id', $id)->where('user_id', $user->id)->first();
        if (!$post) return response()->json(['success' => false, 'message' => 'Post not found', 404]);
        $editWindowStartsAt = Carbon::parse($post->created_at);
        if ($post->schedule_time) {
            $scheduledAt = Carbon::parse($post->schedule_time);
            if ($scheduledAt->greaterThan($editWindowStartsAt)) {
                $editWindowStartsAt = $scheduledAt;
            }
        }
        if (now()->greaterThan($editWindowStartsAt->addHours(self::POST_EDIT_WINDOW_HOURS))) {
            return response()->json([
                'success' => false,
                'message' => 'The post edit window has expired.',
            ], 403);
        }
        $request->validate([
            'schedule_time' => ['sometimes', 'nullable', 'date'],
            'unlock_time' => ['sometimes', 'nullable', 'date'],
        ]);
        $data = $request->all();
        if (array_key_exists('schedule_time', $data)) {
            $data['schedule_time'] = $request->filled('schedule_time')
                ? Carbon::parse($request->input('schedule_time'))->utc()->format('Y-m-d H:i:s')
                : null;
        }
        if (array_key_exists('unlock_time', $data)) {
            $data['unlock_time'] = $request->filled('unlock_time')
                ? Carbon::parse($request->input('unlock_time'))->utc()->format('Y-m-d H:i:s')
                : null;
        }
        try {
            $previousMediaUrl = $post->media_url;
            if (array_key_exists('media_url', $data) && $request->filled('media_url') && str_starts_with($request->media_url, 'data:image')) {
                $fn = new \App\Http\Controllers\MediaValide();
                $res = $fn->valide($request->media_url);
                if ($res) {
                    $data['media_url'] = $res['image_url'] ?? $res['secure_url'] ?? $res['url'];
                } else {
                    return response()->json([
                        'success' => false,
                        'message' => 'Failed to upload post media'
                    ], 422);
                }
            } elseif (array_key_exists('media_url', $data)) {
                $data['media_url'] = $request->filled('media_url') ? $request->input('media_url') : null;
                $cloudName = config('services.cloudinary.cloud_name');
                if (
                    $request->filled('media_url') &&
                    $request->input('media_url') !== $previousMediaUrl &&
                    !$cloudName
                ) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Cloudinary is not configured'
                    ], 500);
                }
                if (
                    $request->filled('media_url') &&
                    $request->input('media_url') !== $previousMediaUrl &&
                    !\App\Http\Controllers\CloudinaryActions::assetDetailsFromUrl(
                        $request->input('media_url'),
                        $cloudName
                    )
                ) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Invalid Cloudinary media URL'
                    ], 422);
                }
                if (!$request->filled('media_url')) {
                    $data['media_type'] = null;
                }
            }

            $post->update($data);
            if ($previousMediaUrl && $previousMediaUrl !== $post->media_url) {
                (new \App\Http\Controllers\CloudinaryActions())->destroy($previousMediaUrl);
            }
            return response()->json([
                'success' => true,
                'message' => 'Post updated successfully'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : '  . $e->getMessage()
            ]);
        }
    }

    public function destroy($id)
    {
        $user = User::findOrFail(Auth::id());
        $post = ModelsPost::findOrFail($id);
        if (!$user) return response()->json(['success' => false, 'message' => 'User not found'], 401);
        if (!$post) return response()->json(['success' => false, 'message' => 'Post by this id not found'], 404);

        if ($post->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => "You don't have permission for delete this post"
            ]);
        }
        try {
            if ($post->media_url) {
                $cloudinary = new \App\Http\Controllers\CloudinaryActions();
                $cloudinary->destroy($post->media_url);
            }


            $post->likes()->delete();
            $post->comments()->delete();
            $post->reports()->delete();
            $post->delete();

            return response()->json([
                'success' => true,
                'message' => 'Post deleted successfully'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ]);
        }
    }

    public function report(Request $request)
    {
        $user = User::findOrFail(Auth::id());
        if (!$user) return response()->json(['success' => false, 'message' => 'User not found'], 401);
        $post = ModelsPost::select('id')->where('id', $request->id)->first();
        if (!$post) return response()->json(['success' => false, 'message' => 'Post not found'], 404);
        $request->validate([
            'reason' => ['string', 'required'],
            'description' => ['nullable', 'string']
        ]);
        try {
            $post->reports()->create([
                'user_id' => $user->id,
                'reason' => $request->reason,
                'description' => $request->description
            ]);
            return response()->json([
                'success' => true,
                'message' => 'Report send succefully'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ]);
        }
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
        $post = ModelsPost::find($id);
        if (!$post) {
            return response()->json([
                'success' => false,
                'message' => 'Post not exist'
            ]);
        }

        try {
            $existingView = PostView::where('post_id', $post->id)->where('user_id', $user_id)->first();
            if (!$existingView) {
                PostView::create([
                    'user_id' => $user_id,
                    'post_id' => $post->id
                ]);
                $post->increment('views_count');
            }


            return response()->json([
                'success' => true,
                'views_count' => $post->fresh()->views_count
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error : ' . $e->getMessage()
            ], 500);
        }
    }

    public function view(int $id)
    {
        $post = ModelsPost::with(['user', 'postable'])->findOrFail($id);
        $viewer = Auth::user();

        $isOwner = (int) $post->user_id === (int) $viewer->id;
        $canModerate = in_array($viewer->role, ['admin', 'moderator'], true);

        $allowed = $isOwner || $canModerate;

        if (!$allowed) {
            $group = $post->postable instanceof Group ? $post->postable : null;

            $allowed = $post->user?->canBeViewedBy($viewer)
                && $post->visibility === 'public'
                && (!$post->schedule_time || Carbon::parse($post->schedule_time)->isPast())
                && (!$group
                    || $group->visibility === 'public'
                    || (int) $group->owner_id === (int) $viewer->id
                    || $group->followers()->where('users.id', $viewer->id)->exists());
        }

        if (!$allowed) {
            return response()->json(['success' => false, 'message' => 'Post not found.'], 404);
        }

        $post->setAttribute('is_owner', $isOwner);

        if (!$isOwner && $post->unlock_time && Carbon::parse($post->unlock_time)->isFuture()) {
            $post->content = null;
            $post->media_url = null;
        }

        if ($post->is_anonymous && !$isOwner && !$canModerate) {
            $post->setRelation('user', null);
            $post->makeHidden('user_id');
        } elseif ($post->user) {
            $stories = \App\Models\Story::where('user_id', $post->user_id)
                ->whereNull('page_id')
                ->where('expires_at', '>', now());

            $post->user->setAttribute('has_stories', (clone $stories)->exists());
            $post->user->setAttribute('has_unseen', (clone $stories)
                ->whereDoesntHave('views', fn($q) => $q->where('viewer_id', $viewer->id))
                ->exists());
        }

        return response()->json(['success' => true, 'post' => $post]);
    }
}
