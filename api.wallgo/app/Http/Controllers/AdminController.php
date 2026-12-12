<?php

namespace App\Http\Controllers;

use App\Models\Post;
use App\Models\Reel;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AdminController extends Controller
{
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
}
