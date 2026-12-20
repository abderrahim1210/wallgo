<?php

namespace App\Http\Controllers;

use App\Models\ContentPerfernce;
use App\Models\Post;
use App\Models\Reel;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ContentPerferenceController extends Controller
{
    public function perference(string $action, Request $request): JsonResponse
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }
        $allowedActions = ['interested', 'not_interested'];
        if (empty($action) || !in_array($action, $allowedActions, true)) {
            return response()->json([
                'success' => false
            ]);
        }

        $request->validate([
            'postable_id' => ['required'],
            'postable_type' => ['required', 'string', 'in:posts,reels'],
        ]);

        $postable_id = (int) $request->postable_id;
        $postable_type = (string) $request->postable_type;
        $postable = null;
        switch ($postable_type) {
            case 'posts':
                $postable = Post::where('id', $postable_id)->first();
                if (!$postable) return response()->json(['success' => false, 'message' => 'Post by id not found'], 404);
                break;
            case 'reels':
                $postable = Reel::where('id', $postable_id)->first();
                if (!$postable) return response()->json(['success' => false, 'message' => 'Reel by id not found'], 404);
                break;
        }

        if ($postable) {
            if ((int) $postable->user_id === (int) Auth::id()) {
                return response()->json([
                    'success' => false
                ]);
            }
            $preference = ContentPerfernce::where('user_id', Auth::id())
                ->where('postable_id', $postable->id)
                ->where('postable_type', get_class($postable))
                ->latest('id')
                ->first();

            if (!$preference) {
                $preference = new ContentPerfernce([
                    'user_id' => (int) Auth::id(),
                    'postable_id' => $postable->id,
                    'postable_type' => get_class($postable),
                    'reason' => '',
                ]);
            }

            $preference->status = $action;
            $preference->save();

            return response()->json([
                'success' => true,
            ], 201);
        } else {
            return response()->json([
                'success' => false
            ]);
        }
    }

    public function index(string $target, int $targetId): JsonResponse
    {
        if (!$targetId) {
            return response()->json([
                'success' => false,
                'message' => 'Id required'
            ]);
        }

        $alloweTargets = ['posts', 'reels'];
        if (empty($target) || !in_array($target, $alloweTargets, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid target'
            ]);
        }

        $postable = null;
        switch ($target) {
            case 'posts':
                $postable = Post::where('id', $targetId)->first();
                if (!$postable) return response()->json(['success' => false, 'message' => 'Post not exist'], 404);
                break;
            case 'reels':
                $postable = Reel::where('id', $targetId)->first();
                if (!$postable) return response()->json(['success' => false, 'message' => 'Post not exist'], 404);
                break;
        }

        if ($postable) {
            $perference = ContentPerfernce::where('user_id', Auth::id())
                ->where('postable_id', $postable->id)
                ->where('postable_type', get_class($postable))
                ->latest('id')
                ->value('status');
            return response()->json([
                'success' => true,
                'status' => $perference
            ], 200);
        } else {
            return response()->json([
                'success' => false
            ]);
        }
    }
}
