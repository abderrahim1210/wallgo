<?php

namespace Tests\Feature;

use App\Http\Controllers\GetUser;
use App\Http\Controllers\Post as PostController;
use App\Http\Controllers\ReelController;
use App\Models\Group;
use App\Models\Post;
use App\Models\Reel;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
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
            $table->boolean('is_anonymous')->default(false);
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
        Schema::create('content_perferences', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('postable_id');
            $table->string('postable_type');
            $table->string('status');
            $table->text('reason')->nullable();
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        Schema::dropIfExists('content_perferences');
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

    public function test_profile_shows_future_scheduled_posts_only_to_the_owner(): void
    {
        $profile = $this->createUser('scheduled-profile');
        $viewer = $this->createUser('scheduled-viewer');
        $futurePost = Post::create([
            'user_id' => $profile->id,
            'content' => 'Future scheduled post',
            'schedule_time' => now()->addDay(),
        ]);
        $publishedScheduledPost = Post::create([
            'user_id' => $profile->id,
            'content' => 'Published scheduled post',
            'schedule_time' => now()->subMinute(),
        ]);
        $controller = new GetUser();

        Auth::login($viewer);
        $viewerPostIds = array_column($controller->getPosts($profile->id)->getData(true)['posts']['data'], 'id');
        $this->assertContains($publishedScheduledPost->id, $viewerPostIds);
        $this->assertNotContains($futurePost->id, $viewerPostIds);

        Auth::login($profile);
        $ownerPostIds = array_column($controller->getPosts($profile->id)->getData(true)['posts']['data'], 'id');
        $this->assertContains($publishedScheduledPost->id, $ownerPostIds);
        $this->assertContains($futurePost->id, $ownerPostIds);
    }

    public function test_create_stores_the_full_scheduled_datetime_in_utc(): void
    {
        $user = $this->createUser('scheduled-author');
        Auth::login($user);
        $request = Request::create('/posts/create', 'POST', [
            'content' => 'Scheduled post',
            'post_type' => 'regular',
            'schedule_time' => '2030-01-02T03:04:05+02:00',
            'visibility' => 'public',
        ]);

        $response = (new PostController())->create($request)->getData(true);

        $this->assertTrue($response['success']);
        $this->assertSame('2030-01-02 01:04:05', Post::firstOrFail()->schedule_time);
    }

    public function test_group_members_can_publish_anonymous_posts_without_exposing_their_user_id(): void
    {
        $author = $this->createUser('anonymous-author');
        $group = Group::create(['owner_id' => $this->createUser('anonymous-owner')->id, 'name' => 'Test group']);
        DB::table('page_group_follows')->insert([
            'user_id' => $author->id,
            'followable_id' => $group->id,
            'followable_type' => Group::class,
        ]);
        Auth::login($author);
        $request = Request::create('/posts/create', 'POST', [
            'content' => 'Anonymous group post',
            'post_type' => 'regular',
            'postable_id' => $group->id,
            'postable_type' => 'group',
            'is_anonymous' => '1',
        ]);

        $response = (new PostController())->create($request);
        $post = Post::with('user')->firstOrFail();
        $postData = $post->toArray();

        $this->assertTrue($response->getData(true)['success']);
        $this->assertTrue($post->is_anonymous);
        $this->assertArrayNotHasKey('user_id', $postData);
        $this->assertNull($postData['user']);
    }

    public function test_non_members_cannot_publish_anonymous_group_posts(): void
    {
        $author = $this->createUser('anonymous-outsider');
        $group = Group::create(['owner_id' => $this->createUser('anonymous-group-owner')->id, 'name' => 'Test group']);
        Auth::login($author);
        $request = Request::create('/posts/create', 'POST', [
            'content' => 'Anonymous group post',
            'post_type' => 'regular',
            'postable_id' => $group->id,
            'postable_type' => 'group',
            'is_anonymous' => '1',
        ]);

        $response = (new PostController())->create($request);

        $this->assertSame(403, $response->getStatusCode());
        $this->assertSame(0, Post::count());
    }

    public function test_schedule_time_migration_changes_the_column_to_datetime(): void
    {
        Schema::table('posts', function (Blueprint $table): void {
            $table->date('schedule_time')->nullable()->change();
        });

        $migration = require database_path('migrations/2026_12_22_213000_change_posts_schedule_time_to_datetime.php');
        $migration->up();

        $this->assertSame('datetime', Schema::getColumnType('posts', 'schedule_time'));
    }

    public function test_unlock_time_migration_changes_the_column_to_datetime(): void
    {
        Schema::table('posts', function (Blueprint $table): void {
            $table->date('unlock_time')->nullable()->change();
        });

        $migration = require database_path('migrations/2026_12_22_215500_change_posts_unlock_time_to_datetime.php');
        $migration->up();

        $this->assertSame('datetime', Schema::getColumnType('posts', 'unlock_time'));
    }

    public function test_create_stores_the_full_unlock_datetime_in_utc(): void
    {
        $user = $this->createUser('time-capsule-author');
        Auth::login($user);
        $request = Request::create('/posts/create', 'POST', [
            'content' => 'Time capsule post',
            'post_type' => 'time_capsule',
            'unlock_time' => '2030-01-02T03:04:05+02:00',
            'visibility' => 'public',
        ]);

        $response = (new PostController())->create($request)->getData(true);

        $this->assertTrue($response['success']);
        $this->assertSame('2030-01-02 01:04:05', Post::firstOrFail()->unlock_time);
        $this->assertSame('time_capsule', Post::firstOrFail()->post_type);
    }

    public function test_update_stores_the_full_unlock_datetime_in_utc(): void
    {
        $user = $this->createUser('time-capsule-editor');
        Auth::login($user);
        $post = Post::create([
            'user_id' => $user->id,
            'content' => 'Time capsule post',
            'media_url' => 'https://example.test/image.jpg',
            'post_type' => 'time_capsule',
        ]);
        $request = Request::create('/posts/' . $post->id . '/update', 'PUT', [
            'content' => 'Updated time capsule post',
            'post_type' => 'time_capsule',
            'media_url' => $post->media_url,
            'unlock_time' => '2030-01-02T03:04:05+02:00',
        ]);

        $response = (new PostController())->update($request, $post->id)->getData(true);

        $this->assertTrue($response['success']);
        $this->assertSame('2030-01-02 01:04:05', $post->fresh()->unlock_time);
    }

    public function test_update_persists_media_uploaded_directly_to_cloudinary(): void
    {
        config(['services.cloudinary.cloud_name' => 'wallgo-cloud']);

        $user = $this->createUser('media-editor');
        Auth::login($user);
        $post = Post::create([
            'user_id' => $user->id,
            'content' => 'Post with uploaded media',
        ]);
        $mediaUrl = 'https://res.cloudinary.com/wallgo-cloud/image/upload/v1234567890/wallgo_medias/photo.webp';
        $request = Request::create('/posts/' . $post->id . '/update', 'PUT', [
            'content' => 'Post with new media',
            'post_type' => 'regular',
            'media_url' => $mediaUrl,
            'media_type' => 'image',
        ]);

        $response = (new PostController())->update($request, $post->id)->getData(true);

        $this->assertTrue($response['success']);
        $this->assertSame($mediaUrl, $post->fresh()->media_url);
    }

    public function test_home_feeds_hide_private_posts_and_reels_from_non_followers(): void
    {
        $privateProfile = $this->createUser('private-profile');
        $privateProfile->forceFill(['visibility' => 'private'])->save();
        $publicProfile = $this->createUser('public-profile');
        $privatePost = Post::create(['user_id' => $privateProfile->id, 'content' => 'Private post']);
        $publicPost = Post::create(['user_id' => $publicProfile->id, 'content' => 'Public post']);
        $publishedScheduledPost = Post::create([
            'user_id' => $publicProfile->id,
            'content' => 'Published scheduled post',
            'schedule_time' => now()->subMinute(),
        ]);
        $futureScheduledPost = Post::create([
            'user_id' => $publicProfile->id,
            'content' => 'Future scheduled post',
            'schedule_time' => now()->addDay(),
        ]);
        $privateReel = Reel::create(['user_id' => $privateProfile->id, 'video_url' => 'private-reel.mp4']);
        $publicReel = Reel::create(['user_id' => $publicProfile->id, 'video_url' => 'public-reel.mp4']);
        $viewer = $this->createUser('home-viewer');
        $ownerFutureScheduledPost = Post::create([
            'user_id' => $viewer->id,
            'content' => 'Owner future scheduled post',
            'schedule_time' => now()->addDay(),
        ]);
        Auth::login($viewer);

        $postResponse = (new PostController())->index()->getData(true);
        $this->assertTrue($postResponse['success'], $postResponse['message'] ?? 'Post feed failed');
        $postFeed = $postResponse['posts']['data'];
        $reelFeed = (new ReelController())->index()->getData(true)['reels']['data'];

        $postIds = array_column($postFeed, 'id');
        $this->assertContains($publicPost->id, $postIds);
        $this->assertContains($publishedScheduledPost->id, $postIds);
        $this->assertNotContains($futureScheduledPost->id, $postIds);
        $this->assertContains($ownerFutureScheduledPost->id, $postIds);
        $this->assertSame([$publicReel->id], array_column($reelFeed, 'id'));

        DB::table('follows')->insert([
            'follower_id' => $viewer->id,
            'following_id' => $privateProfile->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $postResponse = (new PostController())->index()->getData(true);
        $this->assertTrue($postResponse['success'], $postResponse['message'] ?? 'Post feed failed');
        $postFeed = $postResponse['posts']['data'];
        $reelFeed = (new ReelController())->index()->getData(true)['reels']['data'];

        $postIds = array_column($postFeed, 'id');
        $this->assertContains($privatePost->id, $postIds);
        $this->assertContains($publishedScheduledPost->id, $postIds);
        $this->assertNotContains($futureScheduledPost->id, $postIds);
        $this->assertContains($ownerFutureScheduledPost->id, $postIds);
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
