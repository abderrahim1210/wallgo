<?php

namespace App\Http\Controllers;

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
        $path = parse_url($url, PHP_URL_PATH);

        if (!preg_match('#/(image|video)/upload/(?:v\d+/)?(.+)\.[^./]+$#', $path, $m)) {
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
}
