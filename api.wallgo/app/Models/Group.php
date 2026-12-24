<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Group extends Model
{
    protected $fillable = [
        'owner_id',
        'name',
        'description',
        'logo_url',
        'banner_url',
        'type',
        'visibility'
    ];

    public function reports()
    {
        return $this->morphMany(Report::class, 'reportable');
    }

    public function owner()
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function followers()
    {
        return $this->morphToMany(User::class, 'followable', 'page_group_follows');
    }

    public function posts()
    {
        return $this->morphMany(Post::class, 'postable');
    }

    public function reels()
    {
        return $this->morphMany(Reel::class, 'reelable');
    }

    protected static function booted()
    {
        static::deleting(function ($page) {
            $page->posts()->delete();
            $page->followers()->detach();
            $page->reports()->delete();
        });
    }
}
