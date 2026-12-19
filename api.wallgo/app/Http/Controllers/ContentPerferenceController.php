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
            ContentPerfernce::create([
                'user_id' => (int) Auth::id(),
                'postable_id' => $postable->id,
                'postable_type' => get_class($postable),
                'status' => (string) $action
            ]);

            return response()->json([
                'success' => true,
            ], 201);
        } else {
            return response()->json([
                'success' => false
            ]);
        }
    }
}
