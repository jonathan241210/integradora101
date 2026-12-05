<?php

namespace Tests\Feature\Media;

use Illuminate\Support\Facades\Storage;
use Tests\Concerns\CreatesMemoryFixtures;
use Tests\FeatureTestCase;

class PublicMemoryImageTest extends FeatureTestCase
{
    use CreatesMemoryFixtures;

    public function test_api_033_ca05_only_currently_published_memory_images_are_public(): void
    {
        config(['filesystems.media_scopes.public' => 'media']);
        $disk = Storage::fake('media');
        $path = 'memories/'.fake()->uuid().'.jpg';
        $url = '/media/'.$path;
        $disk->put($path, 'image');
        $memory = $this->createMemory(['image_path' => $path]);

        $this->get($url)->assertNotFound();

        $memory->forceFill([
            'status' => 'accepted',
            'published_image_path' => $path,
            'published_at' => now(),
            'published_until' => now()->addDay(),
        ])->save();

        $this->get($url)->assertOk()->assertStreamedContent('image');

        $memory->forceFill(['published_until' => now()->subMinute()])->save();

        $this->get($url)->assertNotFound();
    }
}
