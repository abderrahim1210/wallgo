<?php

namespace App\Http\Controllers;

use App\Models\Group;
use App\Models\Page;
use App\Models\Post;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AccountController extends Controller
{
    public function destroy(Request $request)
    {
        $user = $request->user();
        $id = $user->id;

        $confirmed = $user->password
            ? Hash::check((string) $request->password, $user->password)
            : $request->input('username') === $user->username;

        if (!$confirmed) {
            return response()->json(['success' => false, 'message' => 'Confirmation is incorrect'], 422);
        }

        if (Page::where('owner_id', $id)->exists()) {
            return response()->json(['success' => false, 'message' => 'Delete or transfer your pages first'], 409);
        }

        $attachments = DB::table('message_attachments')
            ->join('messages', 'messages.id', '=', 'message_attachments.message_id')
            ->where('messages.sender_id', $id)
            ->get(['message_attachments.id', 'media_url']);

        $urls = collect([$user->avatar_url, $user->banner_url])
            ->merge(DB::table('posts')->where('user_id', $id)->pluck('media_url'))
            ->merge(DB::table('reels')->where('user_id', $id)->pluck('video_url'))
            ->merge(DB::table('stories')->where('user_id', $id)->pluck('media_url'))
            ->merge($attachments->pluck('media_url'))
            ->filter()
            ->unique();

        Auth::guard('web')->logout();

        DB::transaction(function () use ($user, $id, $attachments) {
            DB::table('message_attachments')->whereIn('id', $attachments->pluck('id'))->delete();
            DB::table('messages')->where('sender_id', $id)->delete();
            DB::table('conversation_user')->where('user_id', $id)->delete();
            DB::table('posts')->where('user_id', $id)->delete();
            $user->delete();
        });

        $cloudinary = new CloudinaryActions();
        $urls->each(fn($url) => $cloudinary->destroyIfReplaced($url, null));

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['success' => true]);
    }

    public function deactivate(Request $request)
    {
        $request->validate(['password' => ['required', 'current_password']]);

        $request->user()->forceFill([
            'deactivated_at' => now(),
            'remember_token' => \Illuminate\Support\Str::random(60),
        ])->save();

        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['success' => true]);
    }
}
