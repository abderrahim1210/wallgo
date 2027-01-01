<?php

namespace Tests\Feature;

use App\Models\Call;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CallBusyStateTest extends TestCase
{
    use RefreshDatabase;

    public function test_stale_unanswered_call_is_marked_missed_and_does_not_block_a_new_call(): void
    {
        [$caller, $receiver, $conversation] = $this->createConversation();
        $staleCall = $this->createCall($conversation, $receiver, $caller, now()->subMinutes(2));

        $this->actingAs($caller)->postJson('/messages/send', [
            'receiver_id' => $receiver->id,
            'type' => 'audio',
            'status' => 'ringing',
        ])->assertCreated();

        $this->assertDatabaseHas('calls', [
            'id' => $staleCall->id,
            'status' => 'missed',
        ]);
        $this->assertDatabaseHas('calls', [
            'caller_id' => $caller->id,
            'receiver_id' => $receiver->id,
            'status' => 'ringing',
        ]);
    }

    public function test_recently_heartbeating_accepted_call_still_blocks_a_new_call(): void
    {
        [$caller, $receiver, $conversation] = $this->createConversation();
        $activeCall = $this->createCall($conversation, $caller, $receiver, now()->subMinutes(5));
        $activeCall->update(['accepted_at' => now()->subMinutes(4)]);

        $this->actingAs($caller)->postJson('/messages/send', [
            'receiver_id' => $receiver->id,
            'type' => 'audio',
            'status' => 'ringing',
        ])->assertStatus(409)
            ->assertJsonPath('code', 'CALL_BUSY');

        $this->assertDatabaseHas('calls', [
            'id' => $activeCall->id,
            'status' => 'ringing',
        ]);
    }

    public function test_accepted_call_without_a_recent_heartbeat_is_cancelled_and_does_not_block(): void
    {
        [$caller, $receiver, $conversation] = $this->createConversation();
        $staleCall = $this->createCall($conversation, $receiver, $caller, now()->subMinutes(5));
        DB::table('calls')->where('id', $staleCall->id)->update([
            'accepted_at' => now()->subMinutes(4),
            'updated_at' => now()->subMinutes(3),
        ]);

        $this->actingAs($caller)->postJson('/messages/send', [
            'receiver_id' => $receiver->id,
            'type' => 'audio',
            'status' => 'ringing',
        ])->assertCreated();

        $this->assertDatabaseHas('calls', [
            'id' => $staleCall->id,
            'status' => 'cancelled',
        ]);
        $this->assertDatabaseHas('calls', [
            'caller_id' => $caller->id,
            'receiver_id' => $receiver->id,
            'status' => 'ringing',
        ]);
    }

    private function createConversation(): array
    {
        $caller = User::factory()->create();
        $receiver = User::factory()->create();
        $conversation = Conversation::create();
        $conversation->users()->attach([$caller->id, $receiver->id]);

        return [$caller, $receiver, $conversation];
    }

    private function createCall(
        Conversation $conversation,
        User $caller,
        User $receiver,
        \Illuminate\Support\Carbon $createdAt
    ): Call {
        $message = Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $caller->id,
            'content' => '',
            'is_read' => false,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ]);

        return $message->call()->create([
            'caller_id' => $caller->id,
            'receiver_id' => $receiver->id,
            'type' => 'audio',
            'status' => 'ringing',
            'started_at' => $createdAt->toISOString(),
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ]);
    }
}
