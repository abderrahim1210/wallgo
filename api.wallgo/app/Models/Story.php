<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Story extends Model
{
    protected $fillable = [
        'user_id',
        'type',
        'media_url',
        'text_content',
        'caption',
        'expires_at',
        'public_id',
        'page_id',
        'gradient_class',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function views()
    {
        return $this->hasMany(StoryView::class);
    }

    public function reports()
    {
        return $this->morphMany(Report::class, 'reportable');
    }

    public function message()
    {
        return $this->hasOne(Message::class);
    }

    public function likes()
    {
        return $this->morphMany(Like::class, 'liketable');
    }

    public function page()
    {
        return $this->belongsTo(Page::class);
    }
}
