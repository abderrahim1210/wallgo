<?php

namespace App\Http\Controllers;

use App\Models\Page;
use App\Models\Post;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;

class ProfileAnalyticsController extends Controller
{
    public function show()
    {
        $user = Auth::user();

        return Cache::remember("analytics:{$user->id}", 300, fn() => $this->stats(
            Post::where('user_id', $user->id),
            (int) $user->views_count
        ));
    }

    public function page(Page $page)
    {
        abort_unless((int) $page->owner_id === (int) Auth::id(), 403);

        return Cache::remember("analytics:page:{$page->id}", 300, fn() => $this->stats(
            Post::where('postable_id', $page->id)
                ->whereIn('postable_type', ['page', Page::class]),
            (int) ($page->views_count ?? 0)
        ));
    }

    private function stats($query, int $views): array
    {
        $posts = $query->with(['likes', 'comments'])->get();
        $likes = $posts->flatMap->likes;
        $comments = $posts->flatMap->comments;

        $perMonth = fn($items, $month) => $items
            ->filter(fn($i) => $i->created_at?->format('Y-m') === $month)
            ->count();

        return [
            'totals' => [
                'views' => $views,
                'posts' => $posts->count(),
                'likes' => $likes->count(),
                'comments' => $comments->count(),
            ],
            'monthly' => collect(range(5, 0))->map(function ($i) use ($posts, $likes, $comments, $perMonth) {
                $month = now()->startOfMonth()->subMonths($i)->format('Y-m');

                return [
                    'month' => $month,
                    'posts' => $perMonth($posts, $month),
                    'likes' => $perMonth($likes, $month),
                    'comments' => $perMonth($comments, $month),
                ];
            })->values()->all(),
            'types' => $posts->groupBy(fn($p) => $p->media_type ?: 'text')
                ->map(fn($g, $name) => ['name' => $name, 'value' => $g->count()])
                ->values()->all(),
            'top' => $posts->sortByDesc(fn($p) => $p->likes->count() + $p->comments->count())
                ->take(5)
                ->map(fn($p) => [
                    'name' => str($p->content ?: "Post #{$p->id}")->limit(20)->toString(),
                    'likes' => $p->likes->count(),
                    'comments' => $p->comments->count(),
                ])->values()->all(),
        ];
    }
}
