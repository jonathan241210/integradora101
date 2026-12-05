<?php

use App\Http\Controllers\Catalog\PublicMemoryController;
use Illuminate\Support\Facades\Route;

Route::get('/{disk}/memories/{filename}', [PublicMemoryController::class, 'image'])
    ->where('disk', 'media|storage')
    ->where('filename', '[a-f0-9-]+\.(?:jpe?g|png|webp)')
    ->name('memories.public-image');

Route::get('/', function () {
    return view('welcome');
});
