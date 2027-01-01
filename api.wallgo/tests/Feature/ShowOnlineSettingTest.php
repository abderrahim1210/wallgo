<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class ShowOnlineSettingTest extends TestCase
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
            $table->string('visibility')->default('public');
            $table->boolean('show_online')->default(true);
            $table->boolean('emails_likes_notifications')->default(false);
            $table->boolean('new_follower_alerts')->default(false);
            $table->string('account_status')->nullable();
            $table->timestamp('deactivated_at')->nullable();
            $table->timestamps();
        });
    }

    public function test_a_user_can_turn_off_their_online_status(): void
    {
        $user = User::create([
            'name' => 'Test User',
            'username' => 'test-user',
            'email' => 'test@example.com',
            'password' => 'password',
            'visibility' => 'public',
            'show_online' => true,
        ]);

        $this->actingAs($user)
            ->postJson('/settings', ['show_online' => false])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'show_online' => false,
        ]);
    }
}
