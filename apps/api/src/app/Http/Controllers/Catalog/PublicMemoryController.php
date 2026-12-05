<?php

namespace App\Http\Controllers\Catalog;

use App\Actions\Catalog\ListPublishedMemoriesAction;
use App\Actions\Catalog\ShowPublishedMemoryImageAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\ListPublicMemoriesRequest;
use App\Http\Resources\Catalog\PublicMemoryResource;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicMemoryController extends Controller
{
    public function image(string $disk, string $filename, ShowPublishedMemoryImageAction $action): StreamedResponse
    {
        return $action->execute($disk, $filename);
    }

    public function index(ListPublicMemoriesRequest $request, ListPublishedMemoriesAction $action): AnonymousResourceCollection
    {
        $result = $action->execute($request->limit(), $request->page());

        return PublicMemoryResource::collection($result['items'])->additional(['meta' => $result['meta']]);
    }
}
