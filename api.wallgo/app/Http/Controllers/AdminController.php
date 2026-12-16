<?php

namespace App\Http\Controllers;

use App\Models\Comment;
use App\Models\Conversation;
use App\Models\Group;
use App\Models\Message;
use App\Models\Page;
use App\Models\Post;
use App\Models\Reel;
use App\Models\Report;
use App\Models\Story;
use App\Models\User;
use App\Notifications\AlertToHandleReport;
use App\Notifications\ModerationActionNotification;
use Cloudinary\Cloudinary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class AdminController extends Controller
{
    private function reportableTypesMap(): array
    {
        return [
            Post::class => Post::class,
            'post' => Post::class,
            'posts' => Post::class,

            Reel::class => Reel::class,
            'reel' => Reel::class,
            'reels' => Reel::class,

            Story::class => Story::class,
            'story' => Story::class,
            'stories' => Story::class,

            User::class => User::class,
            'user' => User::class,
            'users' => User::class,

            Comment::class => Comment::class,
            'comment' => Comment::class,
            'comments' => Comment::class,

            Conversation::class => Conversation::class,
            'conversation' => Conversation::class,
            'conversations' => Conversation::class,

            Message::class => Message::class,
            'message' => Message::class,
            'messages' => Message::class,

            Page::class => Page::class,
            'page' => Page::class,
            'pages' => Page::class,

            Group::class => Group::class,
            'group' => Group::class,
            'groups' => Group::class,
        ];
    }

    public function stats(): JsonResponse
    {
        try {
            $totalUsers = User::count();

            if (Schema::hasColumn('users', 'account_status')) {
                $bannedUsers = User::whereIn('account_status', ['banned', 'suspended'])->count();
                $activeUsers = User::where('account_status', 'active')->count();
            } else {
                $bannedUsers = 0;
                $activeUsers = $totalUsers;
            }

            $totalPosts = Post::count();
            $totalReels = Reel::count();

            $pendingReports = Schema::hasTable('reports')
                ? DB::table('reports')->where('status', 'pending')->count()
                : 0;

            return response()->json([
                'success' => true,
                'stats' => [
                    'totalUsers' => $totalUsers,
                    'activeUsers' => $activeUsers,
                    'bannedUsers' => $bannedUsers,
                    'totalPosts' => $totalPosts,
                    'totalReels' => $totalReels,
                    'pendingReports' => $pendingReports,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to load admin stats: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function reports(Request $request): JsonResponse
    {
        try {
            $query = Report::query()->latest();

            if ($request->filled('status') && $request->status !== 'all') {
                $query->where('status', $request->string('status'));
            }

            if ($request->filled('type') && $request->type !== 'all') {
                $typeKey = strtolower((string) $request->type);
                $map = $this->reportableTypesMap();

                $matchingTypes = collect($map)
                    ->filter(fn($modelClass, $key) => strtolower((string) $key) === $typeKey || strtolower($modelClass) === $typeKey)
                    ->map(fn($modelClass) => $modelClass)
                    ->push($request->string('type')->toString())
                    ->unique()
                    ->values()
                    ->all();

                $query->whereIn('reportable_type', $matchingTypes);
            }

            $reports = $query->paginate($request->integer('per_page', 15));

            $reports->getCollection()->transform(function (Report $report) {
                $reporter = null;
                if ($report->relationLoaded('reporter')) {
                    $reporter = $report->reporter;
                } elseif (method_exists($report, 'reporter')) {
                    $reporter = $report->reporter;
                } elseif (Schema::hasColumn('reports', 'reporter_id') && $report->reporter_id) {
                    $reporter = User::select('id', 'name', 'username', 'email')->find($report->reporter_id);
                } elseif (Schema::hasColumn('reports', 'user_id') && $report->user_id) {
                    $reporter = User::select('id', 'name', 'username', 'email')->find($report->user_id);
                }

                $target = null;
                try {
                    if (method_exists($report, 'reportable')) {
                        $target = $report->reportable;
                    }
                } catch (\Throwable) {
                    $target = null;
                }

                $rawType = (string) $report->reportable_type;
                $normalizedType = strtolower(class_basename($rawType));

                return [
                    'id' => $report->id,
                    'reason' => $report->reason ?? null,
                    'details' => $report->details ?? $report->description ?? null,
                    'status' => $report->status ?? 'pending',
                    'created_at' => $report->created_at,
                    'reportable_type' => $rawType,
                    'reportable_kind' => $normalizedType,
                    'reportable_id' => $report->reportable_id,
                    'reporter' => $reporter ? [
                        'id' => $reporter->id,
                        'name' => $reporter->name ?? null,
                        'username' => $reporter->username ?? null,
                    ] : null,
                    'target_exists' => !is_null($target),
                    'target' => $target ? [
                        'id' => $target->id ?? null,
                        'title' => $target->title ?? $target->name ?? $target->username ?? null,
                        'body' => $target->body ?? $target->content ?? $target->caption ?? $target->message ?? null,
                    ] : null,
                ];
            });

            return response()->json([
                'success' => true,
                'reports' => $reports,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to load reports: ' . $e->getMessage(),
            ], 500);
        }
    }

    private function deleteCloudinaryMedia(object $target): void
    {
        $publicId = $target->public_id ?? null;
        $resourceType = $this->cloudinaryResourceTypeFor($target);

        if ($target instanceof Post || $target instanceof Story) {
            $mediaUrl = $target->media_url ?? null;
            if (empty($publicId)) {
                $publicId = $this->cloudinaryPublicIdFromUrl($mediaUrl, $resourceType);
            }
        }

        if (empty($publicId)) {
            return;
        }

        try {
            $cloudinary = new Cloudinary([
                'cloud' => [
                    'cloud_name' => config('services.cloudinary.cloud_name') ?? env('CLOUDINARY_CLOUD_NAME'),
                    'api_key'    => config('services.cloudinary.api_key') ?? env('CLOUDINARY_API_KEY'),
                    'api_secret' => config('services.cloudinary.api_secret') ?? env('CLOUDINARY_API_SECRET'),
                ],
                'url' => [
                    'secure' => true,
                ],
            ]);

            $cloudinary->uploadApi()->destroy($publicId, [
                'resource_type' => $resourceType,
            ]);
        } catch (\Throwable $e) {
            Log::warning('Failed to delete media from Cloudinary: ' . $e->getMessage(), [
                'public_id' => $publicId,
                'target_type' => get_class($target),
            ]);
        }
    }

    protected function cloudinaryResourceTypeFor(object $target): string
    {
        $mediaType = $target->media_type ?? $target->type ?? null;
        $resourceType = ($target instanceof Reel || $mediaType === 'video') ? 'video' : 'image';

        if ($target instanceof Post || $target instanceof Story) {
            return $this->cloudinaryResourceTypeFromUrl($target->media_url ?? null) ?? $resourceType;
        }

        return $resourceType;
    }

    protected function cloudinaryResourceTypeFromUrl(?string $url): ?string
    {
        if (empty($url)) {
            return null;
        }

        $parts = parse_url($url);
        if (($parts['host'] ?? null) !== 'res.cloudinary.com' || empty($parts['path'])) {
            return null;
        }

        return preg_match('~/(image|video)/upload/~', $parts['path'], $matches)
            ? $matches[1]
            : null;
    }

    protected function cloudinaryPublicIdFromUrl(?string $url, string $resourceType): ?string
    {
        if (empty($url)) {
            return null;
        }

        $parts = parse_url($url);
        if (($parts['host'] ?? null) !== 'res.cloudinary.com' || empty($parts['path'])) {
            return null;
        }

        $uploadPath = "/{$resourceType}/upload/";
        $uploadPosition = strpos($parts['path'], $uploadPath);
        if ($uploadPosition === false) {
            return null;
        }

        $assetPath = substr($parts['path'], $uploadPosition + strlen($uploadPath));
        $segments = explode('/', $assetPath);

        foreach ($segments as $index => $segment) {
            if (preg_match('/^v\d+$/', $segment)) {
                $segments = array_slice($segments, $index + 1);
                break;
            }
        }

        if (empty($segments)) {
            return null;
        }

        $lastSegment = count($segments) - 1;
        $segments[$lastSegment] = preg_replace('/\.[^.]+$/', '', $segments[$lastSegment]);

        $publicId = trim(implode('/', $segments), '/');
        return $publicId !== '' ? rawurldecode($publicId) : null;
    }

    private function cleanupTargetRelations(object $target): void
    {
        if ($target instanceof Reel || $target instanceof Post) {
            if (method_exists($target, 'likes')) {
                $target->likes()->delete();
            }
            if (method_exists($target, 'comments')) {
                foreach ($target->comments()->get() as $comment) {
                    $comment->delete();
                }
            }
            if (method_exists($target, 'bookmarks')) {
                $target->bookmarks()->delete();
            }
            if (method_exists($target, 'postViews')) {
                $target->postViews()->delete();
            }
            if (method_exists($target, 'reelViews')) {
                $target->reelViews()->delete();
            }
        } elseif ($target instanceof Story) {
            if (method_exists($target, 'views')) {
                $target->views()->delete();
            }
            if (method_exists($target, 'likes')) {
                $target->likes()->delete();
            }
        } elseif ($target instanceof Comment) {
            if (method_exists($target, 'likes')) {
                $target->likes()->delete();
            }
        }
    }

    public function deleteModeratedContent(Request $request, string $type, int $id): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:355'],
        ]);
        $reason = trim($validated['reason']);
        if ($reason === '') {
            return response()->json([
                'success' => false,
                'message' => 'A reason is required to remove content.',
            ], 422);
        }

        $contentTypes = [
            'post' => Post::class,
            'reel' => Reel::class,
            'story' => Story::class,
            'comment' => Comment::class,
        ];
        if (!isset($contentTypes[$type])) {
            return response()->json([
                'success' => false,
                'message' => 'Unsupported content type.',
            ], 422);
        }

        $target = $contentTypes[$type]::find($id);
        if (!$target) {
            return response()->json([
                'success' => false,
                'message' => 'Content not found.',
            ], 404);
        }

        try {
            $owner = $target->user;
            DB::transaction(function () use ($target, $type, $owner, $reason, $request) {
                if ($target instanceof Post || $target instanceof Reel || $target instanceof Story) {
                    $this->deleteCloudinaryMedia($target);
                }

                $this->cleanupTargetRelations($target);
                $target->delete();

                if ($owner && !$owner->is($request->user())) {
                    $owner->notify(new ModerationActionNotification(
                        'content_removed',
                        $reason,
                        $type,
                        (int) $request->user()->id,
                    ));
                }
            });

            return response()->json([
                'success' => true,
                'message' => 'Content removed successfully.',
            ]);
        } catch (\Throwable $e) {
            Log::error('Failed to remove moderated content: ' . $e->getMessage(), [
                'content_type' => $type,
                'content_id' => $id,
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to remove content.',
            ], 500);
        }
    }

    public function handleReport(Request $request, Report $report): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['required', 'string', 'in:dismiss,delete_target,resolve'],
        ]);

        try {
            DB::beginTransaction();

            $action = $validated['action'];

            if ($action === 'dismiss') {
                $report->status = 'dismissed';
            } elseif ($action === 'resolve') {
                $report->status = 'resolved';
            } elseif ($action === 'delete_target') {
                $target = null;
                $contentOwner = null;
                $contentType = null;

                if (method_exists($report, 'reportable')) {
                    $target = $report->reportable;
                }

                if ($target instanceof User && $target->role === 'admin') {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'message' => 'Cannot delete an admin account.',
                    ], 403);
                }

                if ($target) {
                    if ($target instanceof Post || $target instanceof Reel || $target instanceof Story || $target instanceof Comment) {
                        $contentOwner = $target->user;
                        $contentType = match (true) {
                            $target instanceof Post => 'post',
                            $target instanceof Reel => 'reel',
                            $target instanceof Story => 'story',
                            default => 'comment',
                        };
                    }

                    if ($target instanceof Post || $target instanceof Reel || $target instanceof Story) {
                        $this->deleteCloudinaryMedia($target);
                    }

                    if (
                        $target instanceof Post ||
                        $target instanceof Reel ||
                        $target instanceof Story ||
                        $target instanceof Comment ||
                        $target instanceof Message
                    ) {
                        $this->cleanupTargetRelations($target);
                    }

                    $target->delete();

                    if ($contentOwner && !$contentOwner->is($request->user())) {
                        $contentOwner->notify(new ModerationActionNotification(
                            'content_removed',
                            (string) ($report->details ?: $report->reason ?: 'Content violated platform policies.'),
                            $contentType,
                            (int) $request->user()->id,
                        ));
                    }
                }

                $report->status = 'resolved';
            }

            if (Schema::hasColumn('reports', 'reviewed_by')) {
                $report->reviewed_by = $request->user()?->id;
            }
            if (Schema::hasColumn('reports', 'reviewed_at')) {
                $report->reviewed_at = now();
            }

            $report->save();
            $report->user->notify(new AlertToHandleReport($report));

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Report updated successfully.',
                'report' => [
                    'id' => $report->id,
                    'status' => $report->status,
                ],
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Failed to handle report: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function users(Request $request): JsonResponse
    {
        try {
            $query = User::query()->latest();

            if ($request->filled('status') && $request->status !== 'all') {
                $query->where('account_status', $request->string('status'));
            }

            if ($request->filled('role') && $request->role !== 'all') {
                $query->where('role', $request->string('role'));
            }

            if ($request->filled('search')) {
                $searchTerm = '%' . $request->string('search')->toString() . '%';
                $query->where(function ($q) use ($searchTerm) {
                    $q->where('name', 'like', $searchTerm)
                        ->orWhere('username', 'like', $searchTerm)
                        ->orWhere('email', 'like', $searchTerm);
                });
            }

            $users = $query->paginate($request->integer('per_page', 15));

            return response()->json([
                'success' => true,
                'users' => $users,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to load users: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function updateUserRole(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['required', 'string', 'in:user,moderator,admin'],
        ]);

        try {
            if ($request->user()->role !== 'admin' || $request->user()->is($user)) {
                return response()->json([
                    'success' => false,
                    'message' => 'You are not allowed to change this user role.',
                ], 403);
            }

            if ($user->role === 'admin' && $validated['role'] !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot change the role of an admin user.',
                ], 403);
            }

            $user->role = $validated['role'];
            $user->save();

            return response()->json([
                'success' => true,
                'message' => 'User role updated successfully.',
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'username' => $user->username,
                    'email' => $user->email,
                    'role' => $user->role,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update user role: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function toggleUserBan(Request $request, User $user): JsonResponse
    {
        try {
            if ($user->role === 'admin' || $request->user()->is($user)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot ban an admin user or your own account.',
                ], 403);
            }

            $isBanned = $user->account_status === 'banned';
            $validated = $request->validate([
                'reason' => [$isBanned ? 'nullable' : 'required', 'string', 'max:355'],
            ]);
            $reason = trim((string) ($validated['reason'] ?? ''));
            if (!$isBanned && $reason === '') {
                return response()->json([
                    'success' => false,
                    'message' => 'A reason is required to ban this user.',
                ], 422);
            }

            $user->account_status = $isBanned ? 'active' : 'banned';
            $user->ban_reason = $isBanned ? null : $reason;
            $user->save();

            $user->notify(new ModerationActionNotification(
                $isBanned ? 'account_unbanned' : 'account_banned',
                $isBanned ? '' : $reason,
                null,
                (int) $request->user()->id,
            ));

            return response()->json([
                'success' => true,
                'message' => $user->account_status === 'banned' ? 'User has been banned.' : 'User has been unbanned.',
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'username' => $user->username,
                    'email' => $user->email,
                    'account_status' => $user->account_status,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to toggle user ban status: ' . $e->getMessage(),
            ], 500);
        }
    }
}
