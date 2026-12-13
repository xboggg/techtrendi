<?php
/**
 * TechTrendi OG Meta Tag Renderer for Search Engine & Social Media Crawlers
 *
 * Serves pre-rendered HTML with correct meta tags to:
 * - Googlebot, Bingbot, and other search engine crawlers
 * - WhatsApp, Facebook, Twitter, and other social media crawlers
 * Regular users get the normal React SPA via index.html.
 */

// Supabase config — use localhost to avoid Cloudflare caching issues
$SUPABASE_URL = 'http://localhost:8000';
$SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNjQxNzY5MjAwLCJleHAiOjE3OTk1MzU2MDB9.lbPqMemEL_VFnCma2zeuJ1MfFLNQ7_VXRgaacXeeReQ';
$SITE_URL = 'https://techtrendi.com';
$DEFAULT_IMAGE = 'https://techtrendi.com/og-image.jpg';
$SITE_NAME = 'TechTrendi';

// File-based cache to survive Supabase timeouts
$CACHE_DIR = __DIR__ . '/og-cache';
$CACHE_TTL = 86400; // 24 hours

if (!is_dir($CACHE_DIR)) {
    @mkdir($CACHE_DIR, 0755, true);
}

function cache_key($section, $slug) {
    return preg_replace('/[^a-z0-9_-]/', '', $section . '_' . $slug);
}

function get_cache($section, $slug) {
    global $CACHE_DIR, $CACHE_TTL;
    $file = $CACHE_DIR . '/' . cache_key($section, $slug) . '.json';
    if (file_exists($file) && (time() - filemtime($file)) < $CACHE_TTL) {
        $data = json_decode(file_get_contents($file), true);
        if ($data) return $data;
    }
    return null;
}

function set_cache($section, $slug, $data) {
    global $CACHE_DIR;
    $file = $CACHE_DIR . '/' . cache_key($section, $slug) . '.json';
    @file_put_contents($file, json_encode($data));
}

// Get the request path
$path = isset($_GET['path']) ? trim($_GET['path'], '/') : '';

// Short links (13 Dec 2026): /s/<code>. A short link to one of our own pages previews as
// that page (its title and picture), so a shared guide or scam alert looks right on
// WhatsApp, Telegram and Facebook. A link to any other site keeps the safety-page
// preview: we never dress up someone else's link with a trustworthy-looking card.
if (preg_match('#^s/([a-z0-9][a-z0-9-]{2,39})$#', $path, $m)) {
    $code = $m[1];
    $link = null;
    $ctx = stream_context_create(['http' => [
        'method' => 'POST',
        'header' => "apikey: " . $SUPABASE_ANON_KEY . "\r\n"
            . "Authorization: Bearer " . $SUPABASE_ANON_KEY . "\r\n"
            . "Content-Type: application/json\r\n"
            . "Accept: application/json\r\n"
            . "Content-Profile: techtrendi\r\n"
            . "Accept-Profile: techtrendi\r\n",
        'content' => json_encode(['p_code' => $code]),
        'timeout' => 3,
        'ignore_errors' => true,
    ]]);
    $response = @file_get_contents($SUPABASE_URL . '/rest/v1/rpc/get_short_link', false, $ctx);
    $ok = isset($http_response_header[0]) && preg_match('#^HTTP/\S+ 200#', $http_response_header[0]);
    if ($ok && $response) {
        $data = json_decode($response, true);
        if (is_array($data) && ($data['status'] ?? '') === 'active' && !empty($data['url'])) $link = $data;
    }
    $own = null; // our own page's path ('' = homepage), or null for any other site
    $own_query = []; // that page's own ?query, e.g. a Life Progress Bar ?share=
    if ($link) {
        $u = parse_url($link['url']);
        $host = strtolower($u['host'] ?? '');
        $scheme = strtolower($u['scheme'] ?? '');
        $tp = trim($u['path'] ?? '', '/');
        if (in_array($scheme, ['http', 'https'], true)
            && in_array($host, ['techtrendi.com', 'www.techtrendi.com'], true)
            && !isset($u['user']) && !preg_match('#^s(/|$)#', $tp)) {
            $own = $tp;
            if (isset($u['query'])) parse_str($u['query'], $own_query);
        }
    }
    if ($own === null) {
        serve_og('Where this link goes', 'TechTrendi short links show you where they go before you open them.',
            $DEFAULT_IMAGE, 'image/jpeg', $SITE_URL . '/s/' . $code, '', '', '', 'website');
    }
    // Carry on below as if the bot had asked for our own page, with that page's own
    // query (not the short link's), so pages that read e.g. ?share= preview correctly.
    $path = $own;
    $_GET = $own_query;
    $_GET['path'] = $own;
}

$parts = explode('/', $path);

// Handle single-segment pages (no slug needed)
$section = $parts[0];

// Data bundle pages (20 Oct 2026): the social image the checker draws after every run
// (storage/data-bundles/og-ghana.jpg, 1200x630, under 300 KB), with ?v=YYYYMMDDHH of the
// latest check so WhatsApp and Facebook pick up a new image. Same titles as the pages.
if (preg_match('#^(tools-preview/)?data-bundles/(ghana)(/(at|mtn|telecel))?$#', $path, $m)) {
    $country = $m[2];
    $net = isset($m[4]) ? $m[4] : '';
    $names = ['at' => 'AT', 'mtn' => 'MTN', 'telecel' => 'Telecel'];
    $v = '';
    $latest = @json_decode((string) @file_get_contents(__DIR__ . '/storage/data-bundles/' . $country . '-latest.json'), true);
    if (is_array($latest) && !empty($latest['checked_at'])) {
        $ts = strtotime($latest['checked_at']);
        if ($ts) $v = '?v=' . gmdate('YmdH', $ts);
    }
    // Same as the network page (DataBundlesNetwork.tsx networkSeo).
    $title = $net ? $names[$net] . ' Data Bundles in Ghana: What to Buy Today' : 'Ghana Data Bundles Compared: AT, MTN, Telecel';
    $desc = $net
        ? 'What to buy on ' . $names[$net] . ' Ghana: the most data for your money, every ' . $names[$net] . ' bundle with its price, how long it lasts and how to buy it.'
        : 'Compare Ghana mobile data bundles from AT, MTN and Telecel: the most data for your money, the cheapest plan for a month, and the best value of each type.';
    // Each network page has its own image (og-ghana-mtn.jpg ..., 29 Oct 2026); the comparison image
    // is the fallback while a network's file is missing.
    $img = 'og-' . $country . ($net ? '-' . $net : '') . '.jpg';
    if ($net && !is_file(__DIR__ . '/storage/data-bundles/' . $img)) $img = 'og-' . $country . '.jpg';
    serve_og(
        htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
        htmlspecialchars($desc, ENT_QUOTES, 'UTF-8'),
        $SITE_URL . '/storage/data-bundles/' . $img . $v, 'image/jpeg', $SITE_URL . '/' . $path, '', '', '', 'website'
    );
    exit;
}

// Ei Tech! memes (11 Nov 2026): /ei-tech and /ei-tech/<slug>. The build prerenders every meme
// page (src/data/eiTech.ts), so the share title, text and picture are read from that page's own
// og: tags here; adding a meme needs no change in this file.
if (preg_match('#^ei-tech(/[a-z0-9-]+)?$#', $path)) {
    $html = @file_get_contents(__DIR__ . '/' . $path . '.html');
    $og = [];
    if ($html !== false) {
        foreach (['title', 'description', 'image'] as $k) {
            if (preg_match('#<meta[^>]*property="og:' . $k . '"[^>]*content="([^"]*)"#', $html, $mm)
                || preg_match('#<meta[^>]*content="([^"]*)"[^>]*property="og:' . $k . '"#', $html, $mm)) {
                $og[$k] = html_entity_decode($mm[1], ENT_QUOTES, 'UTF-8');
            }
        }
    }
    if (count($og) === 3) {
        $t = preg_replace('/\s*\|\s*TechTrendi\s*$/i', '', $og['title']);
        serve_og(
            htmlspecialchars($t, ENT_QUOTES, 'UTF-8'),
            htmlspecialchars($og['description'], ENT_QUOTES, 'UTF-8'),
            $og['image'], 'image/jpeg', $SITE_URL . '/' . $path, '', '', '', 'website'
        );
    }
    serve_default(); // unknown meme or page missing
    exit;
}

// One scam alert (21 Nov 2026): /scam-alerts/<slug>. Read live from the table (so an alert
// added after the last build still previews right), picture = the 1200x630 card that
// /opt/tech-news/scam_share_cards.py draws into images/scam-alerts/share/<slug>.jpg, with
// ?v=<file time> so WhatsApp/Facebook refetch a redrawn card. No card yet -> the list picture.
if (preg_match('#^scam-alerts/([a-z0-9-]{1,80})$#', $path, $m)) {
    $slug = $m[1];
    $alert = null;
    $ch = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL => $SUPABASE_URL . '/rest/v1/security_scam_alerts?slug=eq.' . urlencode($slug) . '&is_published=eq.true&select=title,description,created_at&limit=1',
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 3,
        CURLOPT_CONNECTTIMEOUT => 2,
        CURLOPT_HTTPHEADER => [
            'apikey: ' . $SUPABASE_ANON_KEY,
            'Authorization: Bearer ' . $SUPABASE_ANON_KEY,
            'Accept: application/json',
            'Accept-Profile: techtrendi'
        ]
    ]);
    $response = curl_exec($ch);
    $http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($http_code === 200 && $response) {
        $rows = json_decode($response, true);
        if (is_array($rows) && isset($rows[0]['title'])) $alert = $rows[0];
    }
    if (!$alert) {
        // Unknown or unpublished alert, or the database did not answer: the list page's preview.
        serve_og('Scam Alerts - Latest Scam Warnings',
            'Stay informed about the latest scams and fraud attempts. Real-time scam alerts to protect you and your family.',
            $SITE_URL . '/og-scam-alerts.jpg', 'image/jpeg', $SITE_URL . '/scam-alerts', '', '', '', 'website');
    }
    $desc = trim(preg_replace('/\s+/u', ' ', (string) ($alert['description'] ?? '')));
    // Cut near 155 characters at a space (the server's PHP has no mbstring: /u keeps UTF-8 whole).
    if (preg_match('/^.{0,155}/su', $desc, $mm) && strlen($mm[0]) < strlen($desc)) {
        $cut = $mm[0];
        $sp = strrpos($cut, ' ');
        $desc = rtrim(($sp !== false && $sp > 80) ? substr($cut, 0, $sp) : $cut, " ,.;:-") . '…';
    }
    $card = __DIR__ . '/images/scam-alerts/share/' . $slug . '.jpg';
    $img = is_file($card)
        ? $SITE_URL . '/images/scam-alerts/share/' . $slug . '.jpg?v=' . filemtime($card)
        : $SITE_URL . '/og-scam-alerts.jpg';
    serve_og(
        htmlspecialchars('Scam Alert: ' . $alert['title'], ENT_QUOTES, 'UTF-8'),
        htmlspecialchars($desc, ENT_QUOTES, 'UTF-8'),
        $img, 'image/jpeg', $SITE_URL . '/scam-alerts/' . $slug, '', 'Scam Alerts',
        htmlspecialchars((string) ($alert['created_at'] ?? ''), ENT_QUOTES, 'UTF-8'), 'article'
    );
}

// Static pages with custom OG tags — unique title/description per page
$static_pages = [
    'books/think-before-you-click' => [
        'title' => 'Think Before You Click - Cyber Safety Ebook for Ghana',
        'description' => 'The complete guide to staying safe online in Ghana. Learn to protect your MoMo, passwords, and family from scams. 20 chapters, 25 real scams exposed.',
        'image' => 'https://techtrendi.com/images/books/think-before-you-click-og.jpg',
    ],
    'tools' => [
        'title' => '130+ Free Online Tools - No Signup Required',
        'description' => 'Free online tools for everyone: password generators, QR codes, resume builders, calculators, and more. No signup needed.',
        'image' => 'https://techtrendi.com/og-tools.jpg', // 27 Nov 2026, same as Tools.tsx
    ],
    'store' => [
        'title' => 'DigiStore - Digital Products, Ebooks and Templates',
        'description' => 'Ebooks, templates, spreadsheets, and tools built by TechTrendi. Designed to help you work smarter.',
        'image' => 'https://techtrendi.com/og-store.jpg', // 27 Nov 2026, same as DigiStore.tsx
    ],
    'start-here' => [
        'title' => 'Start Here - Your Guide to TechTrendi',
        'description' => 'New to TechTrendi? Start here. 125+ free tools, expert articles, daily tech news, and honest reviews.',
        'image' => $DEFAULT_IMAGE,
    ],
    'security' => [
        'title' => 'Security Hub - Protect Yourself Online',
        'description' => 'Your cybersecurity command center. Threat alerts, scam warnings, security tools, and expert advice to keep you safe online.',
        'image' => 'https://techtrendi.com/og-security.jpg', // 27 Nov 2026, same as Security.tsx
    ],
    // Owner's own share picture (21 Nov 2026), same as the page's og:image in ScamAlerts.tsx.
    'scam-alerts' => [
        'title' => 'Scam Alerts - Latest Scam Warnings',
        'description' => 'Stay informed about the latest scams and fraud attempts. Real-time scam alerts to protect you and your family.',
        'image' => 'https://techtrendi.com/og-scam-alerts.jpg',
    ],
    'blog' => [
        'title' => 'TechTrendi Blog - Expert Tech Guides and Articles',
        'description' => 'In-depth technology articles covering smartphones, AI, cybersecurity, productivity, and more. Written for real people, not experts.',
        'image' => 'https://techtrendi.com/og-blog.jpg', // 27 Nov 2026, same as Blog.tsx
    ],
    'news' => [
        'title' => 'Tech News - Latest Technology Headlines',
        'description' => 'Daily tech news from Ghana and around the world. Smartphones, AI, cybersecurity, gadgets, and more.',
        'image' => 'https://techtrendi.com/og-news-v2.jpg', // 27 Nov 2026 v2 (owner's screenshot + real topics), same as News.tsx
    ],
    'reviews' => [
        'title' => 'Product Reviews - Honest Tech Reviews',
        'description' => 'Honest, no-nonsense product reviews. Phones, laptops, gadgets, software, and more.',
        'image' => $DEFAULT_IMAGE,
    ],
    'guides' => [
        'title' => 'Tech Guides and Tutorials - TechTrendi',
        'description' => 'Practical technology guides for everyday people. From setting up devices to staying safe online.',
        'image' => $DEFAULT_IMAGE,
    ],
    'about' => [
        'title' => 'About TechTrendi - Technology Made Simple',
        'description' => 'TechTrendi is a Ghana-based technology education platform helping everyday people stay safe, productive, and informed in the digital age.',
        'image' => $DEFAULT_IMAGE,
    ],
    'contact' => [
        'title' => 'Contact Us - TechTrendi',
        'description' => 'Have questions, feedback, or want to partner with us? Get in touch with the TechTrendi team.',
        'image' => $DEFAULT_IMAGE,
    ],
    'privacy' => [
        'title' => 'Privacy Policy - TechTrendi',
        'description' => 'How TechTrendi collects, uses, and protects your personal information.',
        'image' => $DEFAULT_IMAGE,
    ],
    'terms' => [
        'title' => 'Terms of Service - TechTrendi',
        'description' => 'Terms and conditions for using TechTrendi website and services.',
        'image' => $DEFAULT_IMAGE,
    ],
    'cookies' => [
        'title' => 'Cookie Policy - TechTrendi',
        'description' => 'How TechTrendi uses cookies and similar technologies.',
        'image' => $DEFAULT_IMAGE,
    ],
    'disclosure' => [
        'title' => 'Affiliate Disclosure - TechTrendi',
        'description' => 'How TechTrendi earns revenue and our commitment to honest, unbiased content.',
        'image' => $DEFAULT_IMAGE,
    ],
    'cyber-awareness' => [
        'title' => 'Cyber Awareness Tips - Protect Yourself Online',
        'description' => 'Quick, practical cybersecurity tips to keep you safe online. Learn about passwords, phishing, privacy, and more.',
        'image' => 'https://techtrendi.com/images/og-cyber-awareness.jpg',
    ],
    'creepy-tech' => [
        'title' => 'Creepy Tech - The Dark Side of Technology',
        'description' => 'Disturbing tech facts, surveillance stories, and privacy nightmares you need to know about.',
        'image' => 'https://techtrendi.com/images/og-creepy-tech.jpg',
    ],
];

// Check full path first (e.g. books/think-before-you-click), then section for hub pages (only if no slug)
$static_key = isset($static_pages[$path]) ? $path : null;
if ($static_key === null && count($parts) < 2 && isset($static_pages[$section])) {
    $static_key = $section;
}
if ($static_key !== null) {
    $page = $static_pages[$static_key];
    $og_url = $SITE_URL . '/' . $static_key;
    serve_og(
        htmlspecialchars($page['title'], ENT_QUOTES, 'UTF-8'),
        htmlspecialchars($page['description'], ENT_QUOTES, 'UTF-8'),
        $page['image'], 'image/jpeg', $og_url, '', '', '', 'website'
    );
    exit;
}

if (count($parts) < 2) {
    serve_default();
    exit;
}

$slug = $parts[1];

// Determine table and fields based on section
$table = '';
$fields = '';
$title_field = 'title';
$desc_field = 'excerpt';
$image_field = 'cover_image';
$type = 'article';

switch ($section) {
    case 'news':
        $table = 'news';
        $fields = 'title,slug,excerpt,cover_image,category,author,tags,created_at';
        break;
    case 'blog':
    case 'guides':
        $table = 'articles';
        $fields = 'title,slug,excerpt,cover_image,category,author,tags,created_at,content_type';
        break;
    case 'reviews':
        $table = 'reviews';
        $fields = 'title,slug,verdict,image,category,rating,price';
        $desc_field = 'verdict';
        $image_field = 'image';
        break;
    case 'tools':
        // Life Progress Bar shared-stats link: personalized title + OG image
        // rendered server-side from the same base64url payload the client
        // encodes (see src/lib/lifeShareLink.ts). Falls through to the
        // generic tool OG tags below if there's no share param.
        if ($slug === 'life-progress-bar' && !empty($_GET['share'])) {
            $share = $_GET['share'];
            $decoded = decode_life_share($share);
            if ($decoded !== null) {
                $pct = isset($decoded['p']) ? round(floatval($decoded['p']), 1) : null;
                $days = isset($decoded['d']) ? intval($decoded['d']) : null;
                $title = ($pct !== null)
                    ? "I've lived {$pct}% of my life so far"
                    : 'My Life Progress';
                $desc = ($days !== null)
                    ? number_format($days) . " days lived. See your own life in perspective — free tool by TechTrendi."
                    : 'See your life in perspective with fascinating stats. Free tool by TechTrendi.';
                $og_image = 'https://db2.techtrendi.com/api/og/life-card.png?share=' . urlencode($share);
                $og_url = $SITE_URL . '/tools/life-progress-bar?share=' . urlencode($share);
                serve_og(
                    htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
                    htmlspecialchars($desc, ENT_QUOTES, 'UTF-8'),
                    $og_image, 'image/png', $og_url, '', '', '', 'website'
                );
                exit;
            }
        }
        // Every tool page is prerendered with its own title, description and share picture
        // (/og/tools/<id>.jpg, 28 Nov 2026), so read them from that page, like the memes below.
        $og_url = $SITE_URL . '/tools/' . $slug;
        if (preg_match('#^[a-z0-9-]{2,80}$#', $slug)) {
            $html = @file_get_contents(__DIR__ . '/tools/' . $slug . '.html');
            $og = [];
            if ($html !== false) {
                foreach (['title', 'description', 'image'] as $k) {
                    if (preg_match('#<meta[^>]*property="og:' . $k . '"[^>]*content="([^"]*)"#', $html, $mm)
                        || preg_match('#<meta[^>]*content="([^"]*)"[^>]*property="og:' . $k . '"#', $html, $mm)) {
                        $og[$k] = html_entity_decode($mm[1], ENT_QUOTES, 'UTF-8');
                    }
                }
            }
            if (count($og) === 3) {
                $t = preg_replace('/\s*\|\s*TechTrendi\s*$/i', '', $og['title']);
                serve_og(
                    htmlspecialchars($t, ENT_QUOTES, 'UTF-8'),
                    htmlspecialchars($og['description'], ENT_QUOTES, 'UTF-8'),
                    $og['image'], 'image/jpeg', $og_url, '', '', '', 'website'
                );
                exit;
            }
        }
        // Fallback: title from the address
        $tool_title = ucwords(str_replace('-', ' ', $slug));
        serve_og(
            htmlspecialchars($tool_title . ' - Free Online Tool', ENT_QUOTES, 'UTF-8'),
            htmlspecialchars($tool_title . ' - Free online tool by TechTrendi. No signup required.', ENT_QUOTES, 'UTF-8'),
            $DEFAULT_IMAGE, 'image/jpeg', $og_url, '', '', '', 'website'
        );
        exit;
    default:
        // Category pages (e.g. /ai-tech, /phones, /security)
        $cat_title = ucwords(str_replace('-', ' ', $section));
        if (count($parts) >= 2) {
            $cat_title .= ': ' . ucwords(str_replace('-', ' ', $slug));
        }
        $og_url = $SITE_URL . '/' . $path;
        serve_og(
            htmlspecialchars($cat_title . ' - TechTrendi', ENT_QUOTES, 'UTF-8'),
            htmlspecialchars($cat_title . ' articles, news, and guides on TechTrendi.', ENT_QUOTES, 'UTF-8'),
            $DEFAULT_IMAGE, 'image/jpeg', $og_url, '', '', '', 'website'
        );
        exit;
}

// Check cache FIRST (instant, avoids slow Supabase roundtrip)
$item = get_cache($section, $slug);

// Only fetch from Supabase if cache miss
if (!$item) {
    $url = $SUPABASE_URL . '/rest/v1/' . $table . '?slug=eq.' . urlencode($slug) . '&select=' . urlencode($fields) . '&limit=1';

    $ch = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL => $url,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 3,
        CURLOPT_CONNECTTIMEOUT => 2,
        CURLOPT_HTTPHEADER => [
            'apikey: ' . $SUPABASE_ANON_KEY,
            'Authorization: Bearer ' . $SUPABASE_ANON_KEY,
            'Accept: application/json',
            'Accept-Profile: techtrendi'
        ]
    ]);

    $response = curl_exec($ch);
    $http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($http_code === 200 && $response) {
        $data = json_decode($response, true);
        if (!empty($data) && isset($data[0])) {
            $item = $data[0];
            set_cache($section, $slug, $item);
        }
    }
}

if (!$item) {
    serve_default();
    exit;
}

// Build OG data
$og_title = htmlspecialchars($item[$title_field] ?? $SITE_NAME, ENT_QUOTES, 'UTF-8');
$og_description = htmlspecialchars($item[$desc_field] ?? '', ENT_QUOTES, 'UTF-8');
$og_image = $item[$image_field] ?? $DEFAULT_IMAGE;
$og_url = $SITE_URL . '/' . $section . '/' . $slug;
$author = htmlspecialchars($item['author'] ?? 'TechTrendi Team', ENT_QUOTES, 'UTF-8');
$category = htmlspecialchars($item['category'] ?? '', ENT_QUOTES, 'UTF-8');
$published_time = $item['created_at'] ?? '';

// For reviews, enhance description
if ($section === 'reviews' && isset($item['rating'])) {
    $rating = $item['rating'];
    $price = $item['price'] ?? '';
    $og_description = "Rating: {$rating}/5" . ($price ? " | Price: {$price}" : '') . ($og_description ? " — {$og_description}" : '');
}

// Ensure image is absolute URL
if ($og_image && strpos($og_image, 'http') !== 0) {
    $og_image = $SITE_URL . '/' . ltrim($og_image, '/');
}
if (!$og_image) {
    $og_image = $DEFAULT_IMAGE;
}

// Determine image type
$img_ext = strtolower(pathinfo(parse_url($og_image, PHP_URL_PATH) ?: '', PATHINFO_EXTENSION));
$img_type_map = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif'];
$og_image_type = $img_type_map[$img_ext] ?? 'image/jpeg';

serve_og($og_title, $og_description, $og_image, $og_image_type, $og_url, $author, $category, $published_time, $type);

// ---- Functions ----

// Decodes the base64url JSON payload built by src/lib/lifeShareLink.ts on
// the client. Same format the life-card-og Python service (port 5118)
// decodes to render the personalized OG image.
function decode_life_share($payload) {
    $b64 = strtr($payload, '-_', '+/');
    $padded = $b64 . str_repeat('=', (4 - strlen($b64) % 4) % 4);
    $raw = base64_decode($padded, true);
    if ($raw === false) return null;
    $data = json_decode($raw, true);
    if (!is_array($data)) return null;
    return $data;
}

function serve_default() {
    global $SITE_URL, $DEFAULT_IMAGE, $SITE_NAME;

    $title = 'TechTrendi | Tech News, Expert Guides &amp; Free Tools';
    $desc = 'Get the latest in tech - breaking news, expert guides, honest reviews, and free tools to level up your digital life.';
    $url = $SITE_URL . '/' . ($_GET['path'] ?? '');

    serve_og($title, $desc, $DEFAULT_IMAGE, 'image/jpeg', $url, '', '', '', 'website');
}

function serve_og($title, $description, $image, $image_type, $url, $author, $category, $published, $type) {
    global $SITE_NAME, $SITE_URL;

    header('Content-Type: text/html; charset=UTF-8');
    header('Cache-Control: public, max-age=3600');

    echo '<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>' . $title . ' | ' . $SITE_NAME . '</title>
<meta name="description" content="' . $description . '">

<!-- Allow indexing -->
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1">

<!-- Open Graph -->
<meta property="og:title" content="' . $title . '">
<meta property="og:description" content="' . $description . '">
<meta property="og:image" content="' . htmlspecialchars($image, ENT_QUOTES, 'UTF-8') . '">
<meta property="og:image:type" content="' . $image_type . '">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="' . $title . '">
<meta property="og:url" content="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '">
<meta property="og:type" content="' . $type . '">
<meta property="og:site_name" content="' . $SITE_NAME . '">
<meta property="og:locale" content="en_US">';

    if ($published) {
        echo "\n" . '<meta property="article:published_time" content="' . htmlspecialchars($published, ENT_QUOTES, 'UTF-8') . '">';
    }
    if ($author) {
        echo "\n" . '<meta property="article:author" content="' . $author . '">';
    }
    if ($category) {
        echo "\n" . '<meta property="article:section" content="' . $category . '">';
    }

    echo '

<!-- Twitter Card -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@techtrendi">
<meta name="twitter:title" content="' . $title . '">
<meta name="twitter:description" content="' . $description . '">
<meta name="twitter:image" content="' . htmlspecialchars($image, ENT_QUOTES, 'UTF-8') . '">
<meta name="twitter:image:alt" content="' . $title . '">

<link rel="canonical" href="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '">
</head>
<body>
<h1>' . $title . '</h1>
<p>' . $description . '</p>
<p><a href="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '">Visit this page on TechTrendi</a></p>
</body>
</html>';
    exit;
}
