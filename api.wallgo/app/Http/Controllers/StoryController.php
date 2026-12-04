<?php

namespace App\Http\Controllers;

use App\Models\Story;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class StoryController extends Controller
{
    public function create(Request $request): JsonResponse
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        $user = User::find(Auth::id());

        $request->validate([
            'type' => ['required', 'string', 'in:video,image,text'],
            'text_content' => ['nullable', 'string', 'max:355'],
            'caption' => ['nullable', 'string', 'max:355'],
            'media_url' => ['nullable', 'file', 'required_if:type,image,video', 'max:51200'],
            'expires_at' => ['nullable', 'string', 'in:12,24']
        ]);

        $data = $request->all();
        $hours = (int) ($data['expires_at'] ?? 24);
        try {
            $textContent = null;
            $caption = null;
            $mediaUrl = null;
            if (!empty(trim($data['text_content']))){
                $textContent = (string) trim($data['text_content']);
            }

            if (!empty(trim($data['caption']))){
                $caption = (string) trim($data['caption']);
            }
            
            if (!empty(trim($data['media_url']))){
                $mediaUrl = (string) trim($data['media_url']);
            }
            Story::create([
                'user_id' => $user->id,
                'type' => $data['type'],
                'media_url' => $mediaUrl,
                'text_content' => $textContent,
                'caption' => $caption,
                'expires_at' => now()->addHours($hours),
                'gradient_class' => $data['gradient_class'] ?? null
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
}
