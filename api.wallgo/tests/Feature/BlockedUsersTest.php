<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserBlock;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class BlockedUsersTest extends TestCase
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
            $table->timestamps();
        });

        Schema::create('user_blocks', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('blocker_id');
            $table->unsignedBigInteger('blocked_id');
            $table->timestamps();
        });
    }

    public function test_it_returns_only_users_blocked_by_the_authenticated_user(): void
    {
        $user = $this->createUser('owner');
        $blockedUser = $this->createUser('blocked');
        $anotherUser = $this->createUser('another-owner');
        $anotherBlockedUser = $this->createUser('another-blocked');

        UserBlock::create([
            'blocker_id' => $user->id,
            'blocked_id' => $blockedUser->id,
        ]);
        UserBlock::create([
            'blocker_id' => $anotherUser->id,
            'blocked_id' => $anotherBlockedUser->id,
        ]);

        $this->actingAs($user)
            ->getJson('/blocked-users')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(1, 'users')
            ->assertJsonPath('users.0.id', $blockedUser->id)
            ->assertJsonPath('users.0.username', $blockedUser->username);
    }

    public function test_it_requires_authentication(): void
    {
        $this->getJson('/blocked-users')->assertUnauthorized();
    }

    private function createUser(string $username): User
    {
        return User::create([
            'name' => $username,
            'username' => $username,
            'email' => "{$username}@example.com",
            'password' => 'password',
            'avatar_url' => null,
        ]);
    }
}
