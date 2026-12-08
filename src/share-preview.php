<?php
/**
 * NEXSUZ: link previews for shared posts (https://nexsuz.com/p/{uuid}).
 *
 * The Angular app has no Open Graph tags, so when Facebook, Messenger, WhatsApp, LinkedIn, ... read a shared post
 * link, .htaccess sends ONLY those link-preview bots here. This file asks the API for the post's Open Graph page
 * (GET {API}/og/p/{uuid}: public posts only; anything else gets a generic page) and returns it unchanged.
 * People never reach this file: they get the app (index.html) as usual.
 *
 * Set the API address below if it is not https://api.nexsuz.com (or set NEXSUZ_API_ORIGIN in the server environment).
 * No passwords or keys are used or needed.
 */
$api = rtrim(getenv('NEXSUZ_API_ORIGIN') ?: 'https://api.nexsuz.com', '/');

$uuid = isset($_GET['uuid']) ? (string) $_GET['uuid'] : '';
if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $uuid)) {
    http_response_code(404);
    exit;
}

$url = $api . '/og/p/' . strtolower($uuid);
$html = null;
$status = 0;

if (function_exists('curl_init')) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,          // never follow: /og/p/ answers directly, no redirect loops
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_USERAGENT => 'NexsuzSharePreview/1.0',
        CURLOPT_HTTPHEADER => ['Accept: text/html'],
    ]);
    $html = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
} else {
    $ctx = stream_context_create(['http' => [
        'method' => 'GET', 'timeout' => 8, 'follow_location' => 0, 'ignore_errors' => true,
        'header' => "Accept: text/html\r\nUser-Agent: NexsuzSharePreview/1.0\r\n",
    ]]);
    $html = @file_get_contents($url, false, $ctx);
    if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
        $status = (int) $m[1];
    }
}

header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex');

if ($status === 200 && is_string($html) && $html !== '') {
    header('Cache-Control: public, max-age=300');
    echo $html;
    exit;
}

// the API could not be reached: a plain preview that says nothing about the post, and no caching
header('Cache-Control: no-store');
$self = 'https://' . ($_SERVER['HTTP_HOST'] ?? 'nexsuz.com') . '/p/' . strtolower($uuid);
$e = static fn ($v) => htmlspecialchars($v, ENT_QUOTES, 'UTF-8');
echo '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>NEXSUZ</title>'
    . '<meta property="og:type" content="website"><meta property="og:site_name" content="NEXSUZ">'
    . '<meta property="og:title" content="NEXSUZ"><meta property="og:description" content="See this post on NEXSUZ.">'
    . '<meta property="og:url" content="' . $e($self) . '"><link rel="canonical" href="' . $e($self) . '"></head>'
    . '<body><p><a href="' . $e($self) . '">See this post on NEXSUZ</a></p></body></html>';
