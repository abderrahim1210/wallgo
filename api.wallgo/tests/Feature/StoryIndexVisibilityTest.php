<?php

namespace Tests\Feature;

use App\Http\Controllers\StoryController;
use App\Models\Story;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class StoryIndexVisibilityTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Schema::create('users', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('username');
            $table->string('email');
            $table->string('password');
            $table->string('avatar_url')->nullable();
            $table->string('role')->default('user');
            $table->timestamps();
        });
        Schema::create('follows', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('follower_id');
            $table->unsignedBigInteger('following_id');
            $table->timestamps();
        });
        Schema::create('stories', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('page_id')->nullable();
            $table->string('type');
            $table->string('media_url')->nullable();
            $table->string('text_content')->nullable();
            $table->timestamp('expires_at');
            $table->timestamps();
        });
        Schema::create('story_views', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('story_id');
            $table->unsignedBigInteger('viewer_id');
            $table->timestamps();
        });
        Schema::create('likes', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('liketable_id');
            $table->string('liketable_type');
            $table->timestamps();
        });
        Schema::create('pages', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('owner_id');
            $table->string('name');
            $table->string('logo_url')->nullable();
        });
        Schema::create('page_group_follows', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('followable_id');
            $table->string('followable_type');
        });
    }

    protected function tearDown(): void
    {
        foreach (['page_group_follows', 'pages', 'likes', 'story_views', 'stories', 'follows', 'users'] as $table) {
            Schema::dropIfExists($table);
        }

        parent::tearDown();
    }

    public function test_home_story_list_only_includes_users_followed_by_or_following_the_viewer(): void
    {
        $viewer = $this->createUser('viewer');
        $followedUser = $this->createUser('followed');
        $followerUser = $this->createUser('follower');
        $unrelatedUser = $this->createUser('unrelated');

        DB::table('follows')->insert([
            [
                'follower_id' => $viewer->id,
                'following_id' => $followedUser->id,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'follower_id' => $followerUser->id,
                'following_id' => $viewer->id,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);

        $expectedStories = [
            $this->createStory($followedUser)->id,
            $this->createStory($followerUser)->id,
        ];
        $this->createStory($unrelatedUser);

        $request = Request::create('/stories', 'GET');
        $request->setUserResolver(fn () => $viewer);
        $response = (new StoryController())->index($request)->getData(true);

        $this->assertSame(
            $expectedStories,
            array_column($response['friends_stories'], 'id')
        );
    }

    private function createUser(string $username): User
    {
        return User::create([
            'name' => ucfirst($username),
            'username' => $username,
            'email' => "{$username}@example.test",
            'password' => 'password',
        ]);
    }

    private function createStory(User $user): Story
    {
        return Story::create([
            'user_id' => $user->id,
            'type' => 'text',
            'text_content' => 'A story',
            'expires_at' => now()->addHour(),
        ]);
    }
}
