<?php

namespace Tests\Feature;

use App\Http\Controllers\AdminController;
use App\Models\Comment;
use App\Models\Post;
use App\Models\Reel;
use App\Models\Story;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AdminContentModerationTest extends TestCase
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
            $table->string('role')->default('user');
            $table->string('account_status')->default('active');
            $table->text('ban_reason')->nullable();
            $table->timestamps();
        });

        Schema::create('posts', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->text('content')->nullable();
            $table->string('media_url')->nullable();
            $table->string('media_type')->nullable();
            $table->timestamps();
        });
        Schema::create('reels', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->string('video_url')->nullable();
            $table->string('caption')->nullable();
            $table->string('public_id')->nullable();
            $table->timestamps();
        });
        Schema::create('stories', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->string('type');
            $table->string('media_url')->nullable();
            $table->string('public_id')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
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
        Schema::create('posts_views', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('post_id');
            $table->unsignedBigInteger('user_id');
            $table->timestamps();
        });
        Schema::create('reel_views', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('reel_id');
            $table->unsignedBigInteger('user_id');
            $table->timestamps();
        });
        Schema::create('story_views', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('story_id');
            $table->unsignedBigInteger('viewer_id');
            $table->timestamps();
        });
        Schema::create('reports', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('reason')->nullable();
            $table->text('description')->nullable();
            $table->string('reportable_type');
            $table->unsignedBigInteger('reportable_id');
            $table->string('status')->default('pending');
            $table->timestamps();
        });
        Schema::create('notifications', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        foreach ([
            'notifications',
            'reports',
            'story_views',
            'reel_views',
            'posts_views',
            'bookmarks',
            'likes',
            'comments',
            'stories',
            'reels',
            'posts',
            'users',
        ] as $table) {
            Schema::dropIfExists($table);
        }

        parent::tearDown();
    }

    public function test_it_removes_supported_content_and_notifies_its_owner_with_the_reason(): void
    {
        $admin = $this->createUser('admin');
        $controller = new AdminController();
        $targets = [
            ['post', Post::class, ['content' => 'Spam post']],
            ['reel', Reel::class, ['video_url' => 'https://example.test/reel.mp4']],
            ['story', Story::class, ['type' => 'text']],
            ['comment', Comment::class, [
                'content' => 'Spam comment',
                'commentable_type' => Post::class,
                'commentable_id' => 999,
            ]],
        ];

        foreach ($targets as [$type, $model, $attributes]) {
            $owner = $this->createUser('user');
            $target = $model::create(['user_id' => $owner->id, ...$attributes]);
            if ($type === 'post') {
                $comment = Comment::create([
                    'user_id' => $owner->id,
                    'content' => 'A reply to the removed post',
                    'commentable_type' => Post::class,
                    'commentable_id' => $target->id,
                ]);
                DB::table('likes')->insert([
                    'user_id' => $admin->id,
                    'liketable_type' => Comment::class,
                    'liketable_id' => $comment->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
            $request = Request::create("/admin/content/{$type}/{$target->id}", 'DELETE', [
                'reason' => 'Violates community guidelines',
            ]);
            $request->setUserResolver(static fn() => $admin);

            $response = $controller->deleteModeratedContent($request, $type, $target->id);

            $this->assertSame(200, $response->getStatusCode(), "Failed to remove {$type}.");
            $this->assertDatabaseMissing($target->getTable(), ['id' => $target->id]);
            if ($type === 'post') {
                $this->assertDatabaseMissing('comments', ['id' => $comment->id]);
                $this->assertDatabaseMissing('likes', [
                    'liketable_type' => Comment::class,
                    'liketable_id' => $comment->id,
                ]);
            }
            $notification = DB::table('notifications')
                ->where('notifiable_id', $owner->id)
                ->first();
            $this->assertNotNull($notification, "No owner notification was created for {$type}.");
            $data = json_decode($notification->data, true);
            $this->assertSame('notifications.moderation.content_removed', $data['message_key']);
            $this->assertSame('Violates community guidelines', $data['message_params']['reason']);
        }
    }

    public function test_it_notifies_a_user_when_their_account_is_banned_and_unbanned(): void
    {
        $admin = $this->createUser('admin');
        $user = $this->createUser('user');
        $controller = new AdminController();

        $banRequest = Request::create('/admin/users/' . $user->id . '/toggle-ban', 'POST', [
            'reason' => 'Repeated harassment',
        ]);
        $banRequest->setUserResolver(static fn() => $admin);
        $banResponse = $controller->toggleUserBan($banRequest, $user);

        $this->assertSame(200, $banResponse->getStatusCode());
        $this->assertSame('banned', $user->fresh()->account_status);
        $this->assertSame('Repeated harassment', $user->fresh()->ban_reason);
        $this->assertArrayNotHasKey('ban_reason', $user->fresh()->toArray());

        $unbanRequest = Request::create('/admin/users/' . $user->id . '/toggle-ban', 'POST');
        $unbanRequest->setUserResolver(static fn() => $admin);
        $unbanResponse = $controller->toggleUserBan($unbanRequest, $user->fresh());

        $this->assertSame(200, $unbanResponse->getStatusCode());
        $this->assertSame('active', $user->fresh()->account_status);
        $this->assertNull($user->fresh()->ban_reason);

        $messages = DB::table('notifications')
            ->where('notifiable_id', $user->id)
            ->pluck('data')
            ->map(fn(string $data) => json_decode($data, true)['message_key'])
            ->all();
        $this->assertSame([
            'notifications.moderation.account_banned',
            'notifications.moderation.account_unbanned',
        ], $messages);
    }

    private function createUser(string $role): User
    {
        return User::create([
            'name' => ucfirst($role),
            'username' => $role . '_' . uniqid(),
            'email' => $role . '_' . uniqid() . '@example.test',
            'password' => 'password',
            'role' => $role,
        ]);
    }
}
