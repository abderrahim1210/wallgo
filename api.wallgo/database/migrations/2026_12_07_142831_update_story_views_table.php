<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('story_views', function (Blueprint $table) {
            $table->dropUnique('story_views_story_id_unique');
            $table->dropUnique('story_views_viewer_id_unique');
            $table->unique(['story_id', 'viewer_id'], 'story_views_story_id_viewer_id_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('story_views', function (Blueprint $table) {
            $table->dropUnique('story_views_story_id_viewer_id_unique');
            $table->unique('story_id', 'story_views_story_id_unique');
            $table->unique('viewer_id', 'story_views_viewer_id_unique');
        });
    }
};
