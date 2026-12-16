<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class ModerationActionNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly string $action,
        private readonly string $reason,
        private readonly ?string $contentType,
        private readonly int $moderatorId,
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $params = ['reason' => $this->reason];
        if ($this->contentType !== null) {
            $params['contentType'] = $this->contentType;
        }

        return [
            'user_id' => $this->moderatorId,
            'user_name' => 'WallGo',
            'user_avatar' => 'https://res.cloudinary.com/dhysaozog/image/upload/v1796568449/logo_gdxfrp.webp',
            'type' => 'moderation',
            'message_key' => 'notifications.moderation.' . $this->action,
            'message_params' => $params,
            'message' => 'A moderation action was taken on your account or content.',
            'link' => '/notifications/all',
        ];
    }
}
