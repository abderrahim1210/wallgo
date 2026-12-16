<?php

namespace Tests\Feature;

use App\Http\Controllers\AdminController;
use App\Models\Post;
use App\Models\Report;
use App\Models\Story;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AdminReportContentDeletionTest extends TestCase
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
            $table->timestamps();
        });

        Schema::create('posts', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->text('content');
            $table->string('media_url')->nullable();
            $table->string('media_type')->nullable();
            $table->timestamps();
        });

        Schema::create('reports', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->string('reason');
            $table->text('description')->nullable();
            $table->string('reportable_type');
            $table->unsignedBigInteger('reportable_id');
            $table->string('status')->default('pending');
            $table->timestamps();
        });

        Schema::create('likes', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('liketable_type');
            $table->unsignedBigInteger('liketable_id');
            $table->timestamps();
        });

        Schema::create('comments', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('reply_to')->nullable();
            $table->string('commentable_type');
            $table->unsignedBigInteger('commentable_id');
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
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('post_id');
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        Schema::dropIfExists('bookmarks');
        Schema::dropIfExists('posts_views');
        Schema::dropIfExists('comments');
        Schema::dropIfExists('likes');
        Schema::dropIfExists('reports');
        Schema::dropIfExists('posts');
        Schema::dropIfExists('users');

        parent::tearDown();
    }

    public function test_it_deletes_a_reported_image_post_and_keeps_the_resolved_report(): void
    {
        Notification::fake();

        $user = $this->createUser();
        $post = Post::create([
            'user_id' => $user->id,
            'content' => 'Reported image post',
        ]);
        $report = Report::create([
            'user_id' => $user->id,
            'reason' => 'spam',
            'reportable_type' => Post::class,
            'reportable_id' => $post->id,
        ]);

        $request = Request::create('/admin/reports/' . $report->id . '/handle', 'POST', [
            'action' => 'delete_target',
        ]);
        $request->setUserResolver(static fn() => $user);

        $response = (new AdminController())->handleReport($request, $report);

        $this->assertSame(200, $response->getStatusCode());
        $this->assertDatabaseMissing('posts', ['id' => $post->id]);
        $this->assertDatabaseHas('reports', [
            'id' => $report->id,
            'status' => 'resolved',
        ]);
    }

    public function test_it_extracts_the_public_id_from_a_cloudinary_post_image_url(): void
    {
        $controller = new class extends AdminController {
            public function resourceType(string $url): ?string
            {
                return $this->cloudinaryResourceTypeFromUrl($url);
            }

            public function extractPublicId(string $url): ?string
            {
                return $this->cloudinaryPublicIdFromUrl($url, 'image');
            }
        };

        $this->assertSame(
            'wallgo_medias/post-image',
            $controller->extractPublicId(
                'https://res.cloudinary.com/demo/image/upload/v1234567890/wallgo_medias/post-image.webp'
            )
        );
        $this->assertNull($controller->extractPublicId('https://example.com/image.jpg'));
    }

    public function test_it_detects_and_extracts_a_cloudinary_post_video(): void
    {
        $controller = new class extends AdminController {
            public function resourceType(string $url): ?string
            {
                return $this->cloudinaryResourceTypeFromUrl($url);
            }

            public function extractPublicId(string $url, string $resourceType): ?string
            {
                return $this->cloudinaryPublicIdFromUrl($url, $resourceType);
            }
        };
        $url = 'https://res.cloudinary.com/demo/video/upload/v1234567890/wallgo_medias/post-video.mp4';

        $this->assertSame('video', $controller->resourceType($url));
        $this->assertSame('wallgo_medias/post-video', $controller->extractPublicId($url, 'video'));
    }

    public function test_it_uses_video_resource_type_for_reported_video_stories(): void
    {
        $controller = new class extends AdminController {
            public function resourceTypeFor(object $target): string
            {
                return $this->cloudinaryResourceTypeFor($target);
            }
        };
        $story = new Story([
            'type' => 'video',
            'media_url' => 'https://res.cloudinary.com/demo/video/upload/v1234567890/wallgo_stories/story-video.mp4',
            'public_id' => 'wallgo_stories/story-video',
        ]);

        $this->assertSame('video', $controller->resourceTypeFor($story));
    }

    public function test_it_persists_post_media_type(): void
    {
        $user = $this->createUser();
        $post = Post::create([
            'user_id' => $user->id,
            'content' => 'Reported video post',
            'media_url' => 'https://res.cloudinary.com/demo/video/upload/post.mp4',
            'media_type' => 'video',
        ]);

        $this->assertSame('video', $post->fresh()->media_type);
    }

    private function createUser(): User
    {
        return User::create([
            'name' => 'Admin',
            'username' => 'admin',
            'email' => 'admin@example.com',
            'password' => 'password',
            'role' => 'admin',
        ]);
    }
}
