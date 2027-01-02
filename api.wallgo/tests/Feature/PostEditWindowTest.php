<?php

namespace Tests\Feature;

use App\Http\Controllers\Post as PostController;
use App\Models\Post;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class PostEditWindowTest extends TestCase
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
            $table->timestamp('deactivated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('posts', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->text('content')->nullable();
            $table->timestamp('schedule_time')->nullable();
            $table->timestamp('unlock_time')->nullable();
            $table->string('media_url')->nullable();
            $table->string('media_type')->nullable();
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        Auth::logout();
        Schema::dropIfExists('posts');
        Schema::dropIfExists('users');

        parent::tearDown();
    }

    public function test_post_cannot_be_updated_after_the_one_hour_edit_window(): void
    {
        $user = $this->createUser('expired-post-editor');
        Auth::login($user);
        $createdAt = now()->subHours(2);
        $post = Post::create([
            'user_id' => $user->id,
            'content' => 'Original post',
        ]);
        $post->forceFill(['created_at' => $createdAt, 'updated_at' => $createdAt])->save();
        $request = Request::create('/posts/' . $post->id . '/update', 'PUT', [
            'content' => 'Attempted update',
        ]);

        $response = (new PostController())->update($request, $post->id);

        $this->assertSame(403, $response->getStatusCode());
        $this->assertSame('Original post', $post->fresh()->content);
    }

    public function test_scheduled_post_remains_editable_until_one_hour_after_its_scheduled_time(): void
    {
        $user = $this->createUser('scheduled-post-editor');
        Auth::login($user);
        $createdAt = now()->subHours(6);
        $post = Post::create([
            'user_id' => $user->id,
            'content' => 'Scheduled post',
            'schedule_time' => now()->addHours(2),
        ]);
        $post->forceFill(['created_at' => $createdAt, 'updated_at' => $createdAt])->save();
        $request = Request::create('/posts/' . $post->id . '/update', 'PUT', [
            'content' => 'Updated scheduled post',
        ]);

        $response = (new PostController())->update($request, $post->id);

        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Updated scheduled post', $post->fresh()->content);
    }

    private function createUser(string $username): User
    {
        return User::create([
            'name' => ucfirst($username),
            'username' => $username,
            'email' => $username . '@example.test',
            'password' => 'password',
        ]);
    }
}
