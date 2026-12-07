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
            ->where('story_id', $storyId)
            ->with('viewer:id,name,username,avatar_url')
            ->latest('created_at');
    }
}
