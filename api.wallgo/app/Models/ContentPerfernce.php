<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Query\Builder as QueryBuilder;

class ContentPerfernce extends Model
{
    protected $table = 'content_perferences';

    protected $fillable = [
        'user_id',
        'postable_id',
        'postable_type',
        'status',
        'reason',
    ];

    public static function personalizeFeed(Builder $query, int $userId): Builder
    {
        $model = $query->getModel();
        $table = $model->getTable();
        $morphType = $model->getMorphClass();
        $qualifiedId = $query->getQuery()->getGrammar()->wrap("{$table}.id");

        $query->whereNotExists(function (QueryBuilder $preferences) use ($table, $morphType, $userId) {
            $preferences->selectRaw('1')
                ->from('content_perferences as feed_preferences')
                ->whereColumn('feed_preferences.postable_id', "{$table}.id")
                ->where('feed_preferences.postable_type', $morphType)
                ->where('feed_preferences.user_id', $userId)
                ->where('feed_preferences.status', 'not_interested');
        });

        return $query->orderByRaw(
            "CASE WHEN EXISTS (SELECT 1 FROM content_perferences AS feed_preferences WHERE feed_preferences.postable_id = {$qualifiedId} AND feed_preferences.postable_type = ? AND feed_preferences.user_id = ? AND feed_preferences.status = ?) THEN 0 ELSE 1 END",
            [$morphType, $userId, 'interested'],
        );
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function postable()
    {
        return $this->morphTo();
    }
}
