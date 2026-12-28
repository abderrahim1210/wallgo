<?php

namespace App\Http\Controllers;

use App\Models\Group;
use App\Models\Page;
use App\Models\User;
use Illuminate\Http\Request;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

class CloudinaryActions extends Controller
{
    public function upload($image, $folder)
    {
        $tempPath = null;
        try {
            $manager = new ImageManager(new Driver());

            $img = $manager->read($image);

            $img->scale(width: 1200);

            $encodedImage = $img->toWebp(75);

            $tempPath = storage_path('app/temp_' . uniqid() . '.webp');
            $encodedImage->save($tempPath);
            $result = $this->uploadApi()->upload($tempPath, [
                'folder' => $folder
            ]);

            $imageUrl = $result['secure_url'];
            $newSize = strlen($encodedImage);
            return [
                'image_url' => $imageUrl,
                'size' => $newSize,
                'width' => $img->width(),
                'height' => $img->height()
            ];
        } finally {
            if ($tempPath && is_file($tempPath)) {
                unlink($tempPath);
            }
        }
    }

    public function destroy($url)
    {
        $cloudName = config('services.cloudinary.cloud_name');
        if (!$cloudName) {
            return;
        }

        $asset = self::assetDetailsFromUrl($url, $cloudName);
        if (!$asset) {
            return;
        }

        $this->destroyByPublicId($asset['public_id'], $asset['resource_type']);
    }

    public function destroyByPublicId(string $publicId, string $resourceType = 'image'): void
    {
        if ($publicId === '' || !in_array($resourceType, ['image', 'video', 'raw'], true)) {
            return;
        }

        try {
            $result = $this->uploadApi()->destroy($publicId, [
                'resource_type' => $resourceType,
                'invalidate' => true,
            ]);

            \Illuminate\Support\Facades\Log::info('Cloudinary destroy', [
                'public_id' => $publicId,
                'resource_type' => $resourceType,
                'result' => $result['result'] ?? null,
            ]);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Cloudinary destroy: ' . $e->getMessage(), [
                'public_id' => $publicId,
                'resource_type' => $resourceType,
            ]);
        }
    }

    private function uploadApi(): \Cloudinary\Api\Upload\UploadApi
    {
        $cloudinary = new \Cloudinary\Cloudinary([
            'cloud' => [
                'cloud_name' => config('services.cloudinary.cloud_name'),
                'api_key' => config('services.cloudinary.api_key'),
                'api_secret' => config('services.cloudinary.api_secret'),
            ],
            'url' => [
                'secure' => true,
            ],
        ]);

        return $cloudinary->uploadApi();
    }

    public static function assetDetailsFromUrl(?string $url, ?string $expectedCloudName = null): ?array
    {
        $parts = $url ? parse_url($url) : false;
        if (!is_array($parts) || ($parts['host'] ?? null) !== 'res.cloudinary.com') {
            return null;
        }

        if (!preg_match(
            '#^/([^/]+)/(image|video|raw)/upload/(.+)$#',
            $parts['path'] ?? '',
            $matches
        )) {
            return null;
        }

        if ($expectedCloudName !== null && $matches[1] !== $expectedCloudName) {
            return null;
        }

        $resourceType = $matches[2];
        $segments = array_map('rawurldecode', explode('/', trim($matches[3], '/')));
        if (!$segments || $segments === ['']) {
            return null;
        }

        $versionIndex = null;
        foreach ($segments as $index => $segment) {
            if (preg_match('/^v\d+$/', $segment)) {
                $versionIndex = $index;
                break;
            }
        }

        if ($versionIndex !== null) {
            $segments = array_slice($segments, $versionIndex + 1);
        }

        if (!$segments || $segments === ['']) {
            return null;
        }

        if ($resourceType !== 'raw') {
            $lastSegment = count($segments) - 1;
            $segments[$lastSegment] = preg_replace('/\.[^.]+$/', '', $segments[$lastSegment]);
        }

        $publicId = trim(implode('/', $segments), '/');
        if ($publicId === '') {
            return null;
        }

        return [
            'public_id' => $publicId,
            'resource_type' => $resourceType,
        ];
    }

    public function destroyIfReplaced(?string $oldUrl, ?string $newUrl): void
    {
        if ($oldUrl && $oldUrl !== $newUrl && !$this->isReferenced($oldUrl)) {
            $this->destroy($oldUrl);
        }
    }

    private function isReferenced(string $url): bool
    {
        $db = \Illuminate\Support\Facades\DB::class;

        return User::where('avatar_url', $url)->orWhere('banner_url', $url)->exists()
            || Page::where('logo_url', $url)->orWhere('banner_url', $url)->exists()
            || Group::where('logo_url', $url)->orWhere('banner_url', $url)->exists()
            || $db::table('posts')->where('media_url', $url)->exists()
            || $db::table('reels')->where('video_url', $url)->exists()
            || $db::table('stories')->where('media_url', $url)->exists()
            || $db::table('message_attachments')->where('media_url', $url)->exists();
    }
}
