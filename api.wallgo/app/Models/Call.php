<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Call extends Model
{
    protected $fillable = [
        'message_id',
        'caller_id',
        'receiver_id',
        'type',
        'status',
        'started_at',
        'accepted_at',
        'ended_at',
        'duration',
    ];

    protected $casts = [
        'accepted_at' => 'datetime',
    ];

    public function message()
    {
        return $this->belongsTo(Message::class);
    }

    public function caller()
    {
        return $this->belongsTo(User::class, 'caller_id');
    }

    public function receiver()
    {
        return $this->belongsTo(User::class, 'receiver_id');
    }
}
