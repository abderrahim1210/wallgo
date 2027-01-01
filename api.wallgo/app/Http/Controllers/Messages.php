<?php

namespace App\Http\Controllers;

use App\Events\MessageSent;
use App\Events\MessagesRead;
use App\Events\CallStatusUpdated;
use App\Models\Call;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class Messages extends Controller
{
    public function send(Request $request)
    {
        $user_id = Auth::id();

        if (!$user_id) {
            return response()->json(['success' => false, 'message' => 'User unauthorized'], 401);
        }

        $user = User::find($user_id);

        $data = $request->validate([
            'content' => ['nullable', 'string', 'max:10000', 'required_without_all:attachments,receiver_id'],
            'conversation_id' => ['required_without:receiver_id', 'nullable', 'integer', 'exists:conversations,id'],
            'attachments' => ['nullable', 'array'],
            'attachments.*.media_url' => ['required_with:attachments', 'url', 'max:2048'],
            'attachments.*.public_id' => ['required_with:attachments', 'string'],
            'attachments.*.position' => ['nullable', 'numeric'],
            'reply_to' => ['nullable', 'integer', 'exists:messages,id'],
            'type' => ['nullable', 'string', 'in:audio,video'],
            'receiver_id' => ['nullable', 'integer', 'exists:users,id', 'different:' . $user->id],
            'status' => ['nullable', 'string', 'in:ringing,completed,missed,rejected,cancelled'],
            'started_at' => ['nullable', 'date'],
            'ended_at' => ['nullable', 'date'],
            'duration' => ['nullable', 'numeric'],
        ]);

        $isCall = !empty($data['status']) && !empty($data['receiver_id']);

        if (!empty($data['conversation_id'])) {
            $conversation = $user->conversations()->whereKey($data['conversation_id'])->first();
        } else {
            $conversation = $user->conversations()
                ->whereHas('users', fn($q) => $q->where('users.id', $data['receiver_id']))
                ->first();
        }

        if (!$conversation) {
            return response()->json([
                'success' => false,
                'message' => 'Conversation not found or you are not a participant',
            ], 403);
        }

        if ($isCall && !$conversation->users()->whereKey($data['receiver_id'])->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'The call receiver is not a participant in this conversation',
            ], 403);
        }

        $content = trim($data['content'] ?? '');
        $attachments = $data['attachments'] ?? [];
        $reply_to = $data['reply_to'] ?? null;

        if (!$isCall && $content === '' && count($attachments) === 0) {
            return response()->json([
                'success' => false,
                'message' => 'A message or attachment is required',
            ], 422);
        }

        $call = null;
        if ($isCall) {
            $participantIds = [(int) $user->id, (int) $data['receiver_id']];
            sort($participantIds);

            $callData = DB::transaction(function () use ($conversation, $user, $data, $content, $reply_to, $participantIds) {
                User::whereKey($participantIds)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get(['id']);

                $ringTimeoutCutoff = now()->subSeconds(60);
                $activeCallCutoff = now()->subSeconds(60);
                $staleCalls = Call::where('status', 'ringing')
                    ->where(function ($query) use ($ringTimeoutCutoff, $activeCallCutoff) {
                        $query->where(function ($query) use ($ringTimeoutCutoff) {
                            $query->whereNull('accepted_at')
                                ->where('created_at', '<', $ringTimeoutCutoff);
                        })->orWhere(function ($query) use ($activeCallCutoff) {
                            $query->whereNotNull('accepted_at')
                                ->where('updated_at', '<', $activeCallCutoff);
                        });
                    })
                    ->where(function ($query) use ($participantIds) {
                        $query->whereIn('caller_id', $participantIds)
                            ->orWhereIn('receiver_id', $participantIds);
                    })
                    ->with('message')
                    ->get();
                $staleCallUpdates = [];

                foreach ($staleCalls as $staleCall) {
                    $staleStatus = $staleCall->accepted_at ? 'cancelled' : 'missed';
                    $staleCall->update([
                        'status' => $staleStatus,
                        'ended_at' => now(),
                    ]);
                    $conversationId = $staleCall->message?->conversation_id;
                    if ($conversationId !== null) {
                        $staleCallUpdates[] = [
                            'conversation_id' => (int) $conversationId,
                            'call' => [
                                'id' => (int) $staleCall->id,
                                'message_id' => (int) $staleCall->message_id,
                                'status' => $staleStatus,
                                'duration' => 0,
                                'ended_at' => $staleCall->ended_at,
                            ],
                        ];
                    }
                }

                $hasActiveCall = Call::where('status', 'ringing')
                    ->where(function ($query) use ($participantIds) {
                        $query->whereIn('caller_id', $participantIds)
                            ->orWhereIn('receiver_id', $participantIds);
                    })
                    ->where(function ($query) use ($ringTimeoutCutoff, $activeCallCutoff) {
                        $query->where(function ($query) use ($ringTimeoutCutoff) {
                            $query->whereNull('accepted_at')
                                ->where('created_at', '>=', $ringTimeoutCutoff);
                        })->orWhere(function ($query) use ($activeCallCutoff) {
                            $query->whereNotNull('accepted_at')
                                ->where('updated_at', '>=', $activeCallCutoff);
                        });
                    })
                    ->exists();

                if ($hasActiveCall) {
                    return [
                        'busy' => true,
                        'stale_call_updates' => $staleCallUpdates,
                    ];
                }

                $message = $conversation->messages()->create([
                    'sender_id' => $user->id,
                    'content' => $content,
                    'is_read' => false,
                    'reply_to' => $reply_to,
                ]);
                $call = $message->call()->create([
                    'caller_id' => $user->id,
                    'receiver_id' => (int) $data['receiver_id'],
                    'type' => $data['type'] ?? 'audio',
                    'status' => $data['status'],
                    'started_at' => isset($data['started_at'])
                        ? \Carbon\Carbon::parse($data['started_at'])
                        : now(),
                ]);

                return [
                    'busy' => false,
                    'message' => $message,
                    'call' => $call,
                    'stale_call_updates' => $staleCallUpdates,
                ];
            });

            foreach ($callData['stale_call_updates'] as $staleCallUpdate) {
                broadcast(new CallStatusUpdated(
                    $staleCallUpdate['conversation_id'],
                    $staleCallUpdate['call']
                ));
            }

            if ($callData['busy']) {
                return response()->json([
                    'success' => false,
                    'code' => 'CALL_BUSY',
                    'message' => 'One of the participants is already on a call.',
                ], 409);
            }

            $message = $callData['message'];
            $call = $callData['call'];
        } else {
            $message = $conversation->messages()->create([
                'sender_id' => $user->id,
                'content' => $content,
                'is_read' => false,
                'reply_to' => $reply_to,
            ]);

            foreach ($attachments as $index => $att) {
                $message->medias()->create([
                    'media_url' => $att['media_url'],
                    'public_id' => $att['public_id'],
                    'position' => $att['position'] ?? $index,
                ]);
            }
        }

        $conversation->touch();

        $recipientIds = $conversation->users()
            ->where('users.id', '!=', $user->id)
            ->pluck('users.id')
            ->map(fn ($id) => (int) $id)
            ->all();

        broadcast(new MessageSent(
            $this->messagePayload($message, (int) $user->id),
            (int) $conversation->id,
            $recipientIds,
        ))->toOthers();

        return response()->json([
            'success' => true,
            'message' => $this->messagePayload($message, (int) $user->id),
            'call'    => $call ? [
                'id'              => $call->id,
                'conversation_id' => $conversation->id,
                'status'          => $call->status,
                'type'            => $call->type,
            ] : null,
        ], 201);
    }

    public function send_audio(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized'
            ], 401);
        }

        $user_id = Auth::id();
        $request->validate([
            'media_url' => ['required', 'string'],
            'public_id' => ['nullable', 'string'],
            'duration' => ['nullable', 'string'],
            'conversation_id' => ['required', 'numeric', 'exists:conversations,id']
        ]);

        $user = User::find($user_id);
        $conversation = $user->conversations()->whereKey((int) $request->conversation_id)->first();

        if (!$conversation) {
            return response()->json([
                'success' => false,
                'message' => 'You are not a participant in this conversation',
            ], 403);
        }

        try {
            $message = $conversation->messages()->create([
                'sender_id' => $user->id,
                'content' => '',
                'is_read' => false,
            ]);
            $message->medias()->create([
                'media_url' => $request->media_url,
                'public_id' => $request->public_id ?? null,
                'duration' => $request->duration,
                'type' => 'audio',
            ]);

            $conversation->touch();
            $messagePayload = $this->messagePayload($message, (int) $user->id);
            $recipientIds = $conversation->users()
                ->where('users.id', '!=', $user->id)
                ->pluck('users.id')
                ->map(fn ($id) => (int) $id)
                ->all();
            broadcast(new MessageSent($messagePayload, (int) $conversation->id, $recipientIds))->toOthers();

            return response()->json([
                'success' => true,
                'message' => $messagePayload,
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function messages(Request $request)
    {
        $user_id = Auth::id();

        if (!$user_id) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized',
            ], 401);
        }

        $user = User::find($user_id);

        $data = $request->validate([
            'conversation_id' => ['required', 'integer', 'exists:conversations,id'],
        ]);

        $conversation = $user->conversations()->whereKey($data['conversation_id'])->first();

        if (!$conversation) {
            return response()->json([
                'success' => false,
                'message' => 'You are not a participant in this conversation',
            ], 403);
        }

        $unreadMessages = $conversation->messages()
            ->where('sender_id', '!=', $user->id)
            ->where('is_read', false)
            ->get(['id', 'sender_id']);

        if ($unreadMessages->isNotEmpty()) {
            Message::whereIn('id', $unreadMessages->pluck('id'))->update(['is_read' => true]);

            broadcast(new MessagesRead(
                (int) $conversation->id,
                (int) $user->id,
                $unreadMessages->pluck('id')->map(fn($id) => (int) $id)->all(),
            ))->toOthers();
        }

        $messages = $conversation->messages()
            ->orderBy('created_at')
            ->orderBy('id')
            ->get()
            ->map(fn(Message $message) => $this->messagePayload($message, (int) $user->id));

        return response()->json([
            'success' => true,
            'messages' => $messages,
        ]);
    }


    private function messagePayload(Message $message, int $currentUserId): array
    {
        $reply = $message->messageToReply;
        return [
            'id' => $message->id,
            'sender_id' => (int) $message->sender_id,
            'sender' => (int) $message->sender_id === $currentUserId ? 'me' : 'them',
            'content' => $message->content,
            'attachments' => $message->medias()->get(),
            'call' => $message->call()->first(),
            'conversation_id' => $message->conversation_id,
            'is_read' => (bool) $message->is_read,
            'time' => $message->created_at?->format('H:i') ?? '',
            'can_edit' => $message->created_at ? abs($message->created_at->diffInMinutes(now())) <= 45 : false,
            'created_at' => $message->created_at,
            'updated_at' => $message->updated_at,
            'edited' => (bool) $message->edited,
            'message_to_reply' => $reply ? [
                'id' => $reply->id,
                'sender_id' => (int) $reply->sender_id,
                'sender' => (int) $reply->sender_id === $currentUserId ? 'me' : 'them',
                'content' => $reply->content,
                'time' => $reply->created_at?->format('H:i') ?? '',
                'attachments' => $reply->medias ?? [],
                'call' => $reply->call ?? null
            ] : null,
            'story' => $message->story_id ? $message->story()->first() : null
        ];
    }

    public function update(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        $user_id = Auth::id();
        $request->validate([
            'message_id' => ['required', 'numeric', 'exists:messages,id'],
            'content' => ['required', 'string']
        ]);

        $message = Message::where('sender_id', $user_id)->findOrFail((int) $request->message_id);
        try {
            $content = trim($request->content);
            if ($message->content !== $content) {
                $message->update([
                    'content' => $content,
                    'edited' => true,
                ]);

                return response()->json([
                    'success' => true,
                    'message' => 'Message edited successfully'
                ], 200);
            }

            return response()->json([
                'success' => true,
                'message' => 'Nothing to update'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }

    public function destroy(string $id)
    {
        if (!$id) {
            return response()->json([
                'success' => false,
                'message' => 'Id required'
            ]);
        }

        $id = (int) $id;
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'User unauthorized'
            ], 401);
        }

        $user_id = Auth::id();
        $message = Message::where('sender_id', $user_id)->findOrFail($id);
        try {
            $cloudinary = new \App\Http\Controllers\CloudinaryActions();
            foreach ($message->medias as $media) {
                $asset = \App\Http\Controllers\CloudinaryActions::assetDetailsFromUrl(
                    $media->media_url,
                    config('services.cloudinary.cloud_name')
                );
                $resourceType = $asset['resource_type'] ?? match ($media->type) {
                    'video', 'audio' => 'video',
                    'document' => 'raw',
                    default => 'image',
                };

                if ($media->public_id) {
                    $cloudinary->destroyByPublicId($media->public_id, $resourceType);
                } else {
                    $cloudinary->destroy($media->media_url);
                }
            }
            $message->delete();
            return response()->json([
                'success' => true,
                'message' => 'Message deleted successfully'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ], 500);
        }
    }
}
