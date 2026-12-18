<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ContentPerfernce extends Model
{
    protected $table = 'content_perferences';

    protected $fillable = [
        'user_id',
        'postable_id',
        'postable_type',
        'status',
        'reason'
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function postable()
    {
        return $this->morphTo();
    }
}
