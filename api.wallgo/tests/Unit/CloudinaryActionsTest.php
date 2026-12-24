<?php

namespace Tests\Unit;

use App\Http\Controllers\CloudinaryActions;
use Tests\TestCase;

class CloudinaryActionsTest extends TestCase
{
    public function test_it_extracts_public_id_from_transformed_cloudinary_urls(): void
    {
        config(['services.cloudinary.cloud_name' => 'wallgo-cloud']);

        $asset = CloudinaryActions::assetDetailsFromUrl(
            'https://res.cloudinary.com/wallgo-cloud/image/upload/c_fill,w_1200/v1234567890/posts/my-photo.jpg',
            'wallgo-cloud'
        );

        $this->assertSame([
            'public_id' => 'posts/my-photo',
            'resource_type' => 'image',
        ], $asset);
    }

    public function test_it_keeps_file_extension_for_raw_assets(): void
    {
        config(['services.cloudinary.cloud_name' => 'wallgo-cloud']);

        $asset = CloudinaryActions::assetDetailsFromUrl(
            'https://res.cloudinary.com/wallgo-cloud/raw/upload/v1234567890/messages/report.pdf',
            'wallgo-cloud'
        );

        $this->assertSame([
            'public_id' => 'messages/report.pdf',
            'resource_type' => 'raw',
        ], $asset);
    }

    public function test_it_rejects_urls_from_other_clouds(): void
    {
        config(['services.cloudinary.cloud_name' => 'wallgo-cloud']);

        $this->assertNull(CloudinaryActions::assetDetailsFromUrl(
            'https://res.cloudinary.com/another-cloud/image/upload/v1234567890/photo.jpg',
            'wallgo-cloud'
        ));
    }

    public function test_it_rejects_urls_without_an_asset_after_the_version(): void
    {
        config(['services.cloudinary.cloud_name' => 'wallgo-cloud']);

        $this->assertNull(CloudinaryActions::assetDetailsFromUrl(
            'https://res.cloudinary.com/wallgo-cloud/image/upload/v1234567890',
            'wallgo-cloud'
        ));
    }
}
