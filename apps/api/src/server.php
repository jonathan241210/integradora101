<?php

declare(strict_types=1);

// Artisan's development server serves static files before Laravel's CORS middleware.
$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if (in_array($method, ['GET', 'HEAD'], true)
    && preg_match('~^/(media|storage)/models/([^/\\\\\x00-\x1f]+\.glb)$~iD', $path, $matches) === 1) {
    $directory = realpath(__DIR__.'/public/'.$matches[1].'/models');
    $file = $directory === false ? false : realpath($directory.DIRECTORY_SEPARATOR.$matches[2]);

    if ($file !== false && dirname($file) === $directory && is_file($file) && is_readable($file)) {
        header('Access-Control-Allow-Origin: *');
        header('Content-Type: model/gltf-binary');
        header('Content-Length: '.filesize($file));

        if ($method === 'GET') {
            readfile($file);
        }

        return true;
    }
}

return require __DIR__.'/vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php';
