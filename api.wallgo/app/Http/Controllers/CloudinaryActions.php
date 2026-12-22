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
        try {

            $uploader = new \Cloudinary\Api\Upload\UploadApi();
            $manager = new ImageManager(new Driver());

            $img = $manager->read($image);

            $img->scale(width: 1200);

            $encodedImage = $img->toWebp(75);

            $tempPath = storage_path('app/temp_' . uniqid() . '.webp');
            $encodedImage->save($tempPath);
            $result = $uploader->upload($tempPath, [
                'folder' => $folder
            ]);

            unlink($tempPath);

            $imageUrl = $result['secure_url'];
            $newSize = strlen($encodedImage);
            return [
                'image_url' => $imageUrl,
                'size' => $newSize,
                'width' => $img->width(),
                'height' => $img->height()
            ];
        } catch (\Exception $e) {
            throw $e;
        }
    }

    public function destroy($url)
    {
        $parts = parse_url($url);
        $path = $parts['path'] ?? null;
        $cloudName = config('services.cloudinary.cloud_name');

        if (
            ($parts['host'] ?? null) !== 'res.cloudinary.com' ||
            !$cloudName ||
            !str_starts_with($path ?? '', "/{$cloudName}/") ||
            !preg_match('#/(image|video)/upload/(?:v\d+/)?(.+)\.[^./]+$#', $path ?? '', $m)
        ) {
            return;
        }

        [, $type, $publicId] = $m;

        try {
            $result = (new \Cloudinary\Api\Upload\UploadApi(config('services.cloudinary.url')))->destroy(urldecode($publicId), [
                'resource_type' => $type,
                'invalidate' => true,
            ]);

            \Illuminate\Support\Facades\Log::info('Cloudinary destroy', [
                'public_id' => $publicId,
                'result' => $result['result'] ?? null,
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Cloudinary destroy: ' . $e->getMessage());
        }
    }

    public function destroyIfReplaced(?string $oldUrl, ?string $newUrl): void
    {
        if ($oldUrl && $oldUrl !== $newUrl && !$this->isReferenced($oldUrl)) {
            $this->destroy($oldUrl);
        }
    }

    private function isReferenced(string $url): bool
    {
        return User::where('avatar_url', $url)->orWhere('banner_url', $url)->exists()
            || Page::where('logo_url', $url)->orWhere('banner_url', $url)->exists()
            || Group::where('logo_url', $url)->orWhere('banner_url', $url)->exists();
    }
}
