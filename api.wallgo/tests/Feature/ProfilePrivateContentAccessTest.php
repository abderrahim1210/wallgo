<?php

namespace Tests\Feature;

use App\Http\Controllers\GetUser;
use App\Http\Controllers\Post as PostController;
use App\Http\Controllers\ReelController;
use App\Models\Post;
use App\Models\Reel;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class ProfilePrivateContentAccessTest extends TestCase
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
            $table->string('visibility')->default('public');
            $table->timestamps();
        });
        Schema::create('follows', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('follower_id');
            $table->unsignedBigInteger('following_id');
            $table->timestamps();
        });
        Schema::create('user_blocks', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('blocker_id');
            $table->unsignedBigInteger('blocked_id');
            $table->timestamps();
        });
        Schema::create('posts', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->string('title')->nullable();
            $table->text('content')->nullable();
            $table->string('post_type')->nullable();
            $table->timestamp('schedule_time')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('unlock_time')->nullable();
            $table->string('capsule_status')->nullable();
            $table->string('media_url')->nullable();
            $table->unsignedBigInteger('postable_id')->nullable();
            $table->string('postable_type')->nullable();
            $table->string('visibility')->default('public');
            $table->string('media_type')->nullable();
            $table->unsignedInteger('views_count')->default(0);
            $table->timestamps();
        });
        Schema::create('reels', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->string('video_url')->nullable();
            $table->string('caption')->nullable();
            $table->string('public_id')->nullable();
            $table->unsignedBigInteger('reelable_id')->nullable();
            $table->string('reelable_type')->nullable();
            $table->unsignedInteger('views_count')->default(0);
            $table->timestamps();
        });
        Schema::create('groups', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('owner_id');
            $table->string('name');
            $table->string('visibility')->default('public');
            $table->timestamps();
        });
        Schema::create('page_group_follows', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('followable_id');
            $table->string('followable_type');
        });
        Schema::create('comments', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->text('content')->nullable();
            $table->unsignedBigInteger('reply_to')->nullable();
            $table->string('commentable_type')->nullable();
            $table->unsignedBigInteger('commentable_id')->nullable();
            $table->timestamps();
        });
        Schema::create('likes', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('liketable_type');
            $table->unsignedBigInteger('liketable_id');
            $table->timestamps();
        });
        Schema::create('bookmarks', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('booktable_type');
            $table->unsignedBigInteger('booktable_id');
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        foreach (['bookmarks', 'likes', 'comments', 'page_group_follows', 'groups', 'reels', 'posts', 'user_blocks', 'follows', 'users'] as $table) {
            Schema::dropIfExists($table);
        }

        parent::tearDown();
    }

    public function test_private_profile_posts_and_reels_are_only_visible_to_followers_and_moderators(): void
    {
        $profile = $this->createUser('profile');
        $profile->forceFill(['visibility' => 'private'])->save();
        $post = Post::create(['user_id' => $profile->id, 'content' => 'Private post']);
        $reel = Reel::create(['user_id' => $profile->id, 'video_url' => 'private-reel.mp4']);
        $viewer = $this->createUser('viewer');
        $moderator = $this->createUser('moderator', 'moderator');
        DB::table('user_blocks')->insert([
            'blocker_id' => $moderator->id,
            'blocked_id' => $profile->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $controller = new GetUser();

        Auth::login($viewer);
        $this->assertSame([], $controller->getPosts($profile->id)->getData(true)['posts']['data']);
        $this->assertSame([], $controller->getReels($profile->id)->getData(true)['reels']['data']);

        DB::table('follows')->insert([
            'follower_id' => $viewer->id,
            'following_id' => $profile->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->assertSame($post->id, $controller->getPosts($profile->id)->getData(true)['posts']['data'][0]['id']);
        $this->assertSame($reel->id, $controller->getReels($profile->id)->getData(true)['reels']['data'][0]['id']);

        Auth::login($moderator);
        $this->assertSame($post->id, $controller->getPosts($profile->id)->getData(true)['posts']['data'][0]['id']);
        $this->assertSame($reel->id, $controller->getReels($profile->id)->getData(true)['reels']['data'][0]['id']);
    }

    public function test_private_profile_followers_and_followings_are_hidden_from_non_followers(): void
    {
        $profile = $this->createUser('private-connections');
        $profile->forceFill(['visibility' => 'private'])->save();
        $follower = $this->createUser('connection-follower');
        $following = $this->createUser('connection-following');
        $viewer = $this->createUser('connection-viewer');
        $moderator = $this->createUser('connection-moderator', 'moderator');
        DB::table('follows')->insert([
            [
                'follower_id' => $follower->id,
                'following_id' => $profile->id,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'follower_id' => $profile->id,
                'following_id' => $following->id,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
        $controller = new GetUser();

        Auth::login($viewer);
        $response = $controller->index($profile->id)->getData(true);
        $this->assertFalse($response['can_view_connections']);
        $this->assertSame([], $response['followers_list']);
        $this->assertSame([], $response['followings_list']);

        DB::table('follows')->insert([
            'follower_id' => $viewer->id,
            'following_id' => $profile->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $response = $controller->index($profile->id)->getData(true);
        $this->assertTrue($response['can_view_connections']);
        $this->assertContains($follower->id, array_column($response['followers_list'], 'id'));
        $this->assertContains($following->id, array_column($response['followings_list'], 'id'));

        Auth::login($moderator);
        $response = $controller->index($profile->id)->getData(true);
        $this->assertTrue($response['can_view_connections']);
        $this->assertContains($follower->id, array_column($response['followers_list'], 'id'));
        $this->assertContains($following->id, array_column($response['followings_list'], 'id'));
    }

    public function test_home_feeds_hide_private_posts_and_reels_from_non_followers(): void
    {
        $privateProfile = $this->createUser('private-profile');
        $privateProfile->forceFill(['visibility' => 'private'])->save();
        $publicProfile = $this->createUser('public-profile');
        $privatePost = Post::create(['user_id' => $privateProfile->id, 'content' => 'Private post']);
        $publicPost = Post::create(['user_id' => $publicProfile->id, 'content' => 'Public post']);
        $privateReel = Reel::create(['user_id' => $privateProfile->id, 'video_url' => 'private-reel.mp4']);
        $publicReel = Reel::create(['user_id' => $publicProfile->id, 'video_url' => 'public-reel.mp4']);
        $viewer = $this->createUser('home-viewer');
        Auth::login($viewer);

        $postFeed = (new PostController())->index()->getData(true)['posts']['data'];
        $reelFeed = (new ReelController())->index()->getData(true)['reels']['data'];

        $this->assertSame([$publicPost->id], array_column($postFeed, 'id'));
        $this->assertSame([$publicReel->id], array_column($reelFeed, 'id'));

        DB::table('follows')->insert([
            'follower_id' => $viewer->id,
            'following_id' => $privateProfile->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $postFeed = (new PostController())->index()->getData(true)['posts']['data'];
        $reelFeed = (new ReelController())->index()->getData(true)['reels']['data'];

        $this->assertContains($privatePost->id, array_column($postFeed, 'id'));
        $this->assertContains($privateReel->id, array_column($reelFeed, 'id'));
    }

    private function createUser(string $username, string $role = 'user'): User
    {
        return User::create([
            'name' => ucfirst($username),
            'username' => $username,
            'email' => $username . '@example.test',
            'password' => 'password',
            'role' => $role,
        ]);
    }
}
