<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Reel extends Model
{
    protected $fillable = [
        'user_id',
        'video_url',
        'caption',
        'audio_name',
        'audio_url',
        'likes_count',
        'comments_count',
        'public_id',
        'reelable_id',
        'reelable_type',
        'visibility'
    ];

    public function reelable()
    {
        return $this->morphTo();
    }

    public function reports()
    {
        return $this->morphMany(Report::class, 'reportable');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function likes()
    {
        return $this->morphMany(Like::class, 'liketable');
    }

    public function comments()
    {
        return $this->morphMany(Comment::class, 'commentable');
    }

    public function bookmarks()
    {
        return $this->morphMany(Bookmark::class, 'booktable');
    }

    public function reelViews()
    {
        return $this->hasMany(ReelViews::class);
    }

    protected static function booted(): void
    {
        static::addGlobalScope('activeAuthor', fn($q) =>
        $q->whereHas('user', fn($u) => $u->whereNull('deactivated_at')));
    }
}
