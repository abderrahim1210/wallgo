<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;

use App\Models\Comment as ModelsComment;
use Database\Factories\UserFactory;
use Dom\Comment;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'username',
        'email',
        'password',
        'birth',
        'phone',
        'status',
        'gender',
        'location',
        'bio',
        'avatar_url',
        'banner_url',
        'online',
        'show_online',
        'last_seen_at',
        'status',
        'account_status',
        'suspended_until',
        'role',
        'ban_reason',
        'deactivated_at',
        'visibility'
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'ban_reason',
    ];

    public function followers()
    {
        return $this->belongsToMany(User::class, 'follows', 'following_id', 'follower_id');
    }

    public function followings()
    {
        return $this->belongsToMany(User::class, 'follows', 'follower_id', 'following_id');
    }

    public function posts()
    {
        return $this->hasMany(Post::class);
    }

    public function likes()
    {
        return $this->hasMany(Like::class);
    }

    public function reports()
    {
        return $this->morphMany(Report::class, 'reportable');
    }

    public function comments()
    {
        return $this->hasMany(ModelsComment::class);
    }

    public function pages()
    {
        return $this->morphedByMany(GroupPageFollow::class, 'followable');
    }

    public function reels()
    {
        return $this->hasMany(Reel::class);
    }

    public function reelViews()
    {
        return $this->hasMany(ReelViews::class);
    }

    public function postViews()
    {
        return $this->hasMany(PostView::class);
    }

    public function profileViews()
    {
        return $this->hasMany(User::class);
    }

    public function conversations()
    {
        return $this->belongsToMany(Conversation::class, 'conversation_user');
    }

    public function messages()
    {
        return $this->hasMany(Message::class, 'sender_id');
    }

    public function stories()
    {
        return $this->hasMany(Story::class);
    }

    public function views()
    {
        return $this->hasOne(StoryView::class);
    }

    public function blocks()
    {
        return $this->hasMany(UserBlock::class, 'blocker_id');
    }

    public function blockeds()
    {
        return $this->hasMany(UserBlock::class, 'blocked_id');
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isModerator(): bool
    {
        return in_array($this->role, ['admin', 'moderator'], true);
    }

    public function canBeViewedBy(?User $viewer): bool
    {
        if (!$viewer) {
            return false;
        }

        return $viewer->is($this)
            || $viewer->isModerator()
            || $this->visibility !== 'private'
            || $this->followers()->whereKey($viewer->getKey())->exists();
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_seen_at' => 'datetime',
            'show_online' => 'boolean',
            'password' => 'hashed',
        ];
    }
}
