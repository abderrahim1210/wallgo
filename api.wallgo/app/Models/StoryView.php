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
        return $this->belongsTo(USer::class);
    }
}
