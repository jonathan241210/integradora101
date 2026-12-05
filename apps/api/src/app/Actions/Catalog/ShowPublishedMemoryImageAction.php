<?php

namespace App\Actions\Catalog;

use App\Actions\Media\ResolveMediaDiskAction;
use App\Models\VisitorMemory;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ShowPublishedMemoryImageAction
{
    public function execute(string $prefix, string $filename): StreamedResponse
    {
        $diskName = app(ResolveMediaDiskAction::class)->publicDisk();
        abort_unless(['media' => 'media', 'storage' => 'public'][$prefix] === $diskName, 404);

        $path = 'memories/'.$filename;
        $visible = VisitorMemory::query()->publiclyVisible(now())->where('published_image_path', $path)->exists();
        abort_unless($visible, 404);

        $disk = Storage::disk($diskName);
        abort_unless($disk->exists($path), 404);

        return $disk->response($path, headers: ['Cache-Control' => 'private, no-store']);
    }
}
