<?php
/**
 * Server-side Open Graph meta injector for Hostinger / Apache.
 * Serves dist/index.html with route-specific og:title, og:description, og:image, and canonical og:url
 * so WhatsApp / Facebook / Twitter crawlers see rich link previews without executing JavaScript.
 */
header('Content-Type: text/html; charset=UTF-8');

$SITE_URL = 'https://sgkbrainova.com';
$SITE_NAME = 'SGK BRAINOVA';

$MARATHI_CLASSES = [
    '1' => '१ ली', '1st' => '१ ली',
    '2' => '२ री', '2nd' => '२ री',
    '3' => '३ री', '3rd' => '३ री',
    '4' => '४ थी', '4th' => '४ थी',
    '5' => '५ वी', '5th' => '५ वी',
    '6' => '६ वी', '6th' => '६ वी',
    '7' => '७ वी', '7th' => '७ वी',
    '8' => '८ वी', '8th' => '८ वी',
];

$MARATHI_MONTHS = [
    'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
    'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर',
];

function toMarathiDigits($str) {
    $digits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
    return preg_replace_callback('/[0-9]/', function ($m) use ($digits) {
        return $digits[(int)$m[0]];
    }, (string)$str);
}

function formatMarathiDateLabel($dateStr, $months) {
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', trim((string)$dateStr), $m)) {
        return '';
    }
    $year = toMarathiDigits($m[1]);
    $monthIdx = (int)$m[2] - 1;
    $day = toMarathiDigits((int)$m[3]);
    if (!isset($months[$monthIdx])) return '';
    return $day . ' ' . $months[$monthIdx] . ' ' . $year;
}

function escapeAttr($str) {
    return htmlspecialchars((string)$str, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

$OG_SECTIONS = [
    'teaching-record' => [
        'title' => '✍️ दैनिक पाठ टाचण – इयत्ता १ ली ते ८ वी | SGK BRAINOVA',
        'description' => 'सखोल अभ्यास करून, तपासून तयार केलेले दैनिक पाठ टाचण. मराठी व सेमी इंग्रजी माध्यम. बघून लिहिण्यासाठी मोफत!',
        'image' => $SITE_URL . '/og/og-path-tachan.jpg',
    ],
    'special-day' => [
        'title' => '🌅 दैनिक परिपाठ – रोज नवीन, रोज अपडेट | SGK BRAINOVA',
        'description' => 'शाळेच्या दिवसाची सुंदर सुरुवात. प्रत्येक परिपाठ तपासूनच. दैनिक परिपाठ मोफत!',
        'image' => $SITE_URL . '/og/og-paripath.jpg',
    ],
    'homework' => [
        'title' => '🏠 घरचा अभ्यास – इयत्तेनुसार, नियोजनबद्ध | SGK BRAINOVA',
        'description' => 'अनेक वेळा तपासून तयार केलेला रोजचा घरचा अभ्यास. शिक्षकांचा वेळ वाचतो, विद्यार्थ्यांचा सराव वाढतो. टॅब पूर्णपणे मोफत!',
        'image' => $SITE_URL . '/og/og-gharcha-abhyas.jpg',
    ],
    'mcq' => [
        'title' => '🧠 MCQ स्वाध्याय चाचणी – इयत्ता १ ली ते ८ वी | SGK BRAINOVA',
        'description' => 'बुद्धिमत्तेला चालना देणारे प्रश्न. मराठी व सेमी इंग्रजी माध्यम. सोडवल्यानंतर गुणवत्ता प्रमाणपत्र. शिक्षकांसाठी मोफत!',
        'image' => $SITE_URL . '/og/og-mcq-swadhyay.jpg',
    ],
    'mdm' => [
        'title' => '🍲 मध्यान्ह भोजन (MDM) – रोजची नोंद व अहवाल | SGK BRAINOVA',
        'description' => 'तांदूळ व धान्यादी मालाची मागणी, मासिक अहवाल, साठा नोंदवही व वार्षिक उपयोगिता अहवाल एकाच ठिकाणी!',
        'image' => $SITE_URL . '/og/og-mdm.jpg',
    ],
    'planning' => [
        'title' => '📚 वार्षिक व मासिक नियोजन, प्रश्नपेढी – इयत्ता १ ली ते ८ वी | SGK BRAINOVA',
        'description' => 'मराठी व सेमी इंग्रजी माध्यमासाठी आदर्श वार्षिक नियोजन, संपूर्ण मासिक नियोजन आणि अध्ययन निष्पत्तीसह प्रश्नपेढी!',
        'image' => $SITE_URL . '/og/og-planning.jpg',
    ],
    'meeting' => [
        'title' => '🤝 मासिक सभा – सर्व समित्यांचे इतिवृत्त तयार | SGK BRAINOVA',
        'description' => 'निमंत्रण पत्रासह अहवाल व इतिवृत्त, शाळा व्यवस्थापन समिती, सखी सावित्री, इको क्लब व इतर सर्व समित्यांचे अहवाल!',
        'image' => $SITE_URL . '/og/og-masik-sabha.jpg',
    ],
    'hpc' => [
        'title' => '🪪 HPC कार्ड – इयत्ता १ ली ते ८ वी तीनही स्तर | SGK BRAINOVA',
        'description' => 'माहिती पुन्हा भरायची गरज नाही! CCE मधील माहिती आपोआप घेऊन तीनही स्तरांचे HPC कार्ड काही मिनिटांत तयार करा.',
        'image' => $SITE_URL . '/og/og-hpc.jpg',
    ],
    'result' => [
        'title' => '📊 CCE निकाल – संपूर्ण निकाल काही मिनिटांत | SGK BRAINOVA',
        'description' => 'मूल्यमापन नोंदवही, गुणपत्रक, प्रगती पत्रक, श्रेणीनुसार निकाल व HPC कार्डमध्ये माहिती आपोआप!',
        'image' => $SITE_URL . '/og/og-cce-result.jpg',
    ],
    'mulyamapan' => [
        'title' => '📝 आकारिक व संकलित मूल्यमापन – इयत्ता १ ली ते ८ वी | SGK BRAINOVA',
        'description' => 'दोन्ही सत्रांचे मूल्यमापन तयार! तोंडी काम, प्रात्यक्षिक, प्रकल्प, चाचणी, स्वाध्याय व सत्र परीक्षा. टॅब पूर्णपणे मोफत!',
        'image' => $SITE_URL . '/og/og-mulyamapan.jpg',
    ],
    'templates' => [
        'title' => '🎨 Templates – विद्यार्थ्यांच्या नाव-फोटोसह शुभेच्छा | SGK BRAINOVA',
        'description' => 'वाढदिवस, प्रवेश स्वागत, निकाल, क्रीडा दिन, स्नेहसंमेलन शुभेच्छा थेट WhatsApp वर पाठवा. Templates मोफत!',
        'image' => $SITE_URL . '/og/og-templates.jpg',
    ],
    'stats-student' => [
        'title' => '🎒 विद्यार्थी संचिका – वर्गाची संपूर्ण संचिका सहज तयार | SGK BRAINOVA',
        'description' => 'विद्यार्थ्यांची सर्व माहिती, हवा तो बदल व शाळा-शिक्षकाच्या नावासह प्रिंट. विद्यार्थी संचिका मोफत!',
        'image' => $SITE_URL . '/og/og-vidyarthi-sanchika.jpg',
    ],
    'sqaaf' => [
        'title' => '🏫 SQAAF मूल्यमापन – पुराव्यांसह अचूक अहवाल | SGK BRAINOVA',
        'description' => 'स्तरानुसार प्रतिसाद व पुरावे, स्वयं व बाह्य मूल्यांकन अहवाल आणि शाळेच्या श्रेणीसह एकत्रित गुण!',
        'image' => $SITE_URL . '/og/og-sqaaf.jpg',
    ],
    'stats-teacher' => [
        'title' => '📁 शिक्षक संचिका – तपासणीसाठी नेहमी तयार | SGK BRAINOVA',
        'description' => 'शिक्षकांची सर्व माहिती एकाच ठिकाणी, एडिट करा व मुख्याध्यापकांच्या नावासह प्रिंट काढा. शिक्षक संचिका मोफत!',
        'image' => $SITE_URL . '/og/og-shikshak-sanchika.jpg',
    ],
    'timetable' => [
        'title' => '📅 वेळापत्रक – इयत्ता १ ली ते ८ वी दैनिक व साप्ताहिक | SGK BRAINOVA',
        'description' => 'वेळापत्रक बनवण्याची डोकेदुखी संपली! दैनिक व साप्ताहिक वेळापत्रक एडिट करून शाळा व मुख्याध्यापकांच्या नावासह प्रिंट करा. मोफत!',
        'image' => $SITE_URL . '/og/og-velapatrak.jpg',
    ],
];

$rawPath = isset($_GET['__ogPath']) ? (string)$_GET['__ogPath'] : parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$cleanPath = rtrim((string)$rawPath, '/');
if ($cleanPath === '') $cleanPath = '/';

$typeParam = strtolower(trim((string)($_GET['type'] ?? '')));
$hasMcqCode = !empty($_GET['c']) || !empty($_GET['paper']) || !empty($_GET['id']);

$sectionKey = 'homework';
if ($cleanPath === '/mcq') {
    $sectionKey = 'mcq';
} elseif (strpos($cleanPath, '/teacher/teaching-record') === 0 || strpos($cleanPath, '/student/teaching-record') === 0) {
    $sectionKey = 'teaching-record';
} elseif ($cleanPath === '/teacher/modules/special-day' || $cleanPath === '/teacher/modules/daily-assembly') {
    $sectionKey = 'special-day';
} elseif (strpos($cleanPath, '/teacher/homework') === 0 || strpos($cleanPath, '/student/homework') === 0) {
    $sectionKey = ($typeParam === 'mcq' || $hasMcqCode) ? 'mcq' : 'homework';
} elseif (strpos($cleanPath, '/teacher/mdm') === 0) {
    $sectionKey = 'mdm';
} elseif ($cleanPath === '/teacher/modules/annual-monthly-planning' || strpos($cleanPath, '/teacher/planning') === 0) {
    $sectionKey = 'planning';
} elseif (strpos($cleanPath, '/teacher/meeting') === 0) {
    $sectionKey = 'meeting';
} elseif (strpos($cleanPath, '/teacher/hpc') === 0) {
    $sectionKey = 'hpc';
} elseif (strpos($cleanPath, '/teacher/result') === 0 || strpos($cleanPath, '/student/result') === 0) {
    $sectionKey = 'result';
} elseif (strpos($cleanPath, '/teacher/question-paper') === 0 || strpos($cleanPath, '/teacher/question-bank') === 0) {
    $sectionKey = 'mulyamapan';
} elseif (strpos($cleanPath, '/teacher/templates') === 0) {
    $sectionKey = 'templates';
} elseif (strpos($cleanPath, '/teacher/stats-student') === 0) {
    $sectionKey = 'stats-student';
} elseif (strpos($cleanPath, '/teacher/sqaaf') === 0 || strpos($cleanPath, '/teacher/sqaf') === 0) {
    $sectionKey = 'sqaaf';
} elseif (strpos($cleanPath, '/teacher/stats-teacher') === 0) {
    $sectionKey = 'stats-teacher';
} elseif (strpos($cleanPath, '/teacher/timetable') === 0 || strpos($cleanPath, '/student/timetable') === 0) {
    $sectionKey = 'timetable';
}

$base = $OG_SECTIONS[$sectionKey] ?? $OG_SECTIONS['homework'];
$title = $base['title'];

$classRaw = strtolower(trim((string)($_GET['class'] ?? '')));
$classLabel = $MARATHI_CLASSES[$classRaw] ?? '';
$dateLabel = formatMarathiDateLabel($_GET['date'] ?? '', $MARATHI_MONTHS);

if ($classLabel !== '' || $dateLabel !== '') {
    $partsTitle = explode('|', $base['title']);
    $baseName = trim($partsTitle[0]);
    $parts = [$baseName];
    if ($classLabel !== '') $parts[] = 'इयत्ता ' . $classLabel;
    if ($dateLabel !== '') $parts[] = $dateLabel;
    $title = implode(' – ', $parts) . ' | ' . $SITE_NAME;
}

$cleanParams = $_GET;
unset($cleanParams['__ogPath']);
$qs = http_build_query($cleanParams);
$canonicalUrl = $SITE_URL . ($cleanPath[0] === '/' ? $cleanPath : '/' . $cleanPath) . ($qs !== '' ? '?' . $qs : '');

$indexFile = __DIR__ . '/index.html';
$html = file_exists($indexFile) ? file_get_contents($indexFile) : '<!DOCTYPE html><html lang="mr"><head></head><body></body></html>';

$html = preg_replace('/<title>[\s\S]*?<\/title>/i', '', $html);
$html = preg_replace('/<meta[^>]+name=["\']description["\'][^>]*>/i', '', $html);
$html = preg_replace('/<meta[^>]+property=["\']og:[^"\']+["\'][^>]*>/i', '', $html);
$html = preg_replace('/<meta[^>]+name=["\']twitter:[^"\']+["\'][^>]*>/i', '', $html);
$html = preg_replace('/<link[^>]+rel=["\']canonical["\'][^>]*>/i', '', $html);

$tags = implode('', [
    '<title>' . escapeAttr($title) . '</title>',
    '<meta name="description" content="' . escapeAttr($base['description']) . '"/>',
    '<link rel="canonical" href="' . escapeAttr($canonicalUrl) . '"/>',
    '<meta property="og:title" content="' . escapeAttr($title) . '"/>',
    '<meta property="og:description" content="' . escapeAttr($base['description']) . '"/>',
    '<meta property="og:image" content="' . escapeAttr($base['image']) . '"/>',
    '<meta property="og:image:secure_url" content="' . escapeAttr($base['image']) . '"/>',
    '<meta property="og:image:width" content="1200"/>',
    '<meta property="og:image:height" content="630"/>',
    '<meta property="og:image:type" content="image/jpeg"/>',
    '<meta property="og:url" content="' . escapeAttr($canonicalUrl) . '"/>',
    '<meta property="og:type" content="website"/>',
    '<meta property="og:site_name" content="' . escapeAttr($SITE_NAME) . '"/>',
    '<meta name="twitter:card" content="summary_large_image"/>',
    '<meta name="twitter:title" content="' . escapeAttr($title) . '"/>',
    '<meta name="twitter:description" content="' . escapeAttr($base['description']) . '"/>',
    '<meta name="twitter:image" content="' . escapeAttr($base['image']) . '"/>',
]);

if (stripos($html, '</head>') !== false) {
    $html = str_ireplace('</head>', $tags . '</head>', $html);
} else {
    $html = $tags . $html;
}

header('Cache-Control: public, max-age=0, must-revalidate');
echo $html;
