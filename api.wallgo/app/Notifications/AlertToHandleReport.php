<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class AlertToHandleReport extends Notification
{
    use Queueable;

    public $report;
    /**
     * Create a new notification instance.
     */
    public function __construct($report)
    {
        $this->report = $report;
    }

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $type = strtolower(class_basename($this->report->reportable_type ?? 'content'));
        $reportable = $this->report->reportable;
        return [
            'user_id' => rand(),
            'user_name' => 'WallGo',
            'user_avatar' => 'https://res.cloudinary.com/dhysaozog/image/upload/v1796568449/logo_gdxfrp.webp',
            'type' => 'report',
            'message_key' => 'notifications.reportStatusChanged.' . $this->report->status,
            'message_params' => [
                'type' => $type,
                'object' => $this->resolveObjectLabel($reportable, $type),
            ],
            'message' => 'Your report has been ' . $this->report->status . ', we will work on processing it promptly.'
        ];
    }

    private function resolveObjectLabel(?object $reportable, string $type): string
    {
        if (!$reportable) {
            return "#{$this->report->reportable_id}";
        }

        $raw = match ($type) {
            'user' => $reportable->username ? '@' . $reportable->username : ($reportable->name ?? null),
            'page', 'group', 'conversation' => $reportable->name ?? $reportable->title ?? null,
            'post', 'reel' => $reportable->title ?? $reportable->caption ?? $reportable->content ?? null,
            'comment', 'message' => $reportable->body ?? $reportable->content ?? $reportable->message ?? null,
            default => $reportable->title ?? $reportable->name ?? $reportable->content ?? null,
        };

        if (empty($raw)) {
            return "#{$this->report->reportable_id}";
        }

        return \Illuminate\Support\Str::limit(trim(strip_tags((string) $raw)), 40);
    }
}
