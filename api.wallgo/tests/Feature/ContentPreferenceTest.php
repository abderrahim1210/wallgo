<?php

namespace Tests\Feature;

use App\Models\ContentPerfernce;
use App\Models\Post;
use App\Models\Reel;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class ContentPreferenceTest extends TestCase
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
            $table->timestamps();
        });

        Schema::create('posts', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->text('content')->nullable();
            $table->timestamps();
        });

        Schema::create('reels', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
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
        Schema::dropIfExists('reels');
        Schema::dropIfExists('posts');
        Schema::dropIfExists('users');

        parent::tearDown();
    }

    public function test_it_reads_and_updates_the_authenticated_users_post_and_reel_preferences(): void
    {
        $owner = $this->createUser('owner');
        $viewer = $this->createUser('viewer');
        $otherViewer = $this->createUser('other-viewer');
        $post = Post::create(['user_id' => $owner->id, 'content' => 'A post']);
        $reel = Reel::create(['user_id' => $owner->id]);

        $this->actingAs($viewer);

        foreach ([
            ['posts', $post],
            ['reels', $reel],
        ] as [$target, $content]) {
            $this->postJson('/perference/interested', [
                'postable_id' => $content->id,
                'postable_type' => $target,
            ])->assertCreated()->assertJsonPath('success', true);

            $this->postJson('/perference/not_interested', [
                'postable_id' => $content->id,
                'postable_type' => $target,
            ])->assertCreated()->assertJsonPath('success', true);

            $this->assertSame(
                1,
                ContentPerfernce::where('user_id', $viewer->id)
                    ->where('postable_id', $content->id)
                    ->where('postable_type', $content::class)
                    ->count()
            );

            $this->getJson("/perference/{$target}/{$content->id}")
                ->assertOk()
                ->assertJsonPath('status', 'not_interested');
        }

        $this->actingAs($otherViewer)
            ->getJson("/perference/posts/{$post->id}")
            ->assertOk()
            ->assertJsonPath('status', null);
    }

    private function createUser(string $username): User
    {
        return User::create([
            'name' => $username,
            'username' => $username,
            'email' => "{$username}@example.com",
            'password' => 'password',
        ]);
    }
}
