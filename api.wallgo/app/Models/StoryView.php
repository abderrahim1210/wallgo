<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StoryView extends Model
{
    protected $table = 'story_views';

    protected $fillable = [
        'story_id',
        'viewer_id',
        'viewed_at'
    ];

    public function story()
    {
        return $this->belongsTo(Story::class);
    }

    public function viewer()
    {
        return $this->belongsTo(User::class);
    }

    public function scopeForStoryWithViewers($query, int $storyId)
    {
        return $query
            ->where('story_views.story_id', $storyId)
            ->with('viewer:id,name,username,avatar_url')
            ->select('story_views.*')
            ->selectSub(function ($sub) {
                $sub->selectRaw('1')
                    ->from('likes')
                    ->whereColumn('likes.user_id', 'story_views.viewer_id')
                    ->whereColumn('likes.liketable_id', 'story_views.story_id')
                    ->limit(1);
            }, 'is_liked')
            ->latest('story_views.created_at');
    }
}
