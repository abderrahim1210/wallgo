<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

class Post extends Model
{
    use HasFactory;
    protected $fillable = [
        'user_id',
        'title',
        'content',
        'post_type',
        'schedule_time',
        'expires_at',
        'unlock_time',
        'capsule_status',
        'is_published',
        'media_url',
        'postable_id',
        'postable_type',
        'visibility',
        'media_type',
        'is_anonymous'
    ];

    protected $appends = ['is_owner', 'is_group_owner'];

    protected function casts(): array
    {
        return [
            'is_anonymous' => 'boolean',
        ];
    }

    public function toArray()
    {
        $array = parent::toArray();
        if ($this->is_anonymous) {
            unset($array['user_id']);
            $array['user'] = null;
        }

        return $array;
    }

    public function getIsOwnerAttribute()
    {
        return $this->user_id === Auth::id();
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

    public function reports()
    {
        return $this->morphMany(Report::class, 'reportable');
    }

    public function postable()
    {
        return $this->morphTo();
    }

    public function posts()
    {
        return $this->morphMany(Bookmark::class, 'booktable');
    }

    public function bookmarks()
    {
        return $this->morphMany(Bookmark::class, 'booktable');
    }

    public function getIsGroupOwnerAttribute()
    {
        if ($this->postable_type === \App\Models\Group::class && $this->relationLoaded('postable')) {
            return $this->postable && $this->postable->owner_id === Auth::id();
        }
        return false;
    }

    public function postViews()
    {
        return $this->hasMany(PostView::class);
    }

    protected static function booted(): void
    {
        static::addGlobalScope('activeAuthor', fn($q) =>
        $q->whereHas('user', fn($u) => $u->whereNull('deactivated_at')));
    }
}
