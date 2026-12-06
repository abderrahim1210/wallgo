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
use App\Notifications\AlertToSendReport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ReportController extends Controller
{
    public function send(Request $request)
    {
        $user_id = Auth::id();
        if (!$user_id) return response()->json(['success' => false, 'message' => 'User not found'], 401);
        $request->validate([
            'reason' => ['string', 'required'],
            'description' => ['nullable', 'string']
        ]);
        try {
            $reportable = null;
            switch ($request->reportable_type) {
                case 'post':
                    $reportable = Post::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Post by id $request->reportable_id not found"]);
                    break;
                case 'user':
                    $reportable = User::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Post by id $request->reportable_id not found"]);
                    break;
                case 'page':
                    $reportable = Page::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Page by id $request->reportable_id not found"]);
                    break;
                case 'group':
                    $reportable = Group::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Group by id $request->reportable_id not found"]);
                    break;
                case 'comment':
                    $reportable = Comment::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Comment by id $request->reportable_id not found"]);
                    break;
                case 'reel':
                    $reportable = Reel::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Reel by id $request->reportable_id not found"]);
                    break;
                case 'conversation':
                    $reportable = Conversation::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Conversation by id $request->reportable_id not found"]);
                    break;
                case 'message':
                    $reportable = Message::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Message by id $request->reportable_id not found"]);
                    break;
                case 'story':
                    $reportable = Story::select('id')->find($request->reportable_id);
                    if (!$reportable) return response()->json(['success' => false, 'message' => "Story by id $request->reportable_id not found"]);
                    break;
            }

            Report::create([
                'user_id' => $user_id,
                'reason' => $request->reason,
                'description' => $request->description,
                'reportable_id' => $reportable->id,
                'reportable_type' => $reportable ? get_class($reportable) : null
            ]);

            $user = User::find($user_id);
            $user->notify(new AlertToSendReport());
            return response()->json([
                'success' => true,
                'message' => 'Report send succefully'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }
}
